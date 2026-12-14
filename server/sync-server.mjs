// Servidor de sincronização das salas: o servidor é a fonte da verdade da partida.
//
// Toda sala funciona do mesmo jeito, com ou sem tela de mesa, com ou sem celulares: o servidor é o juiz da ordem.
// Ele numera as ações de todos os aparelhos (n = 1, 2, 3...), carimba o horário dele (`at`) e repassa a mesma
// sequência pra todo mundo; cada aparelho aplica a sequência com o mesmo gameReducer e chega no mesmo estado. A tela
// de mesa é só mais um aparelho da sala (pode mexer em todos os painéis); se ela sair ou travar, os celulares seguem.
// O servidor guarda uma foto do estado (`snapshot`, mandada por um aparelho) e as ações depois dela, pra quem entra
// ou volta depois. A trava da vida também é decidida aqui, porque é o servidor que vê a ordem em que os pedidos chegam.
//
// O servidor não conhece as regras do jogo (só o mínimo da trava da vida: tipo ADJUST_LIFE e playerId).
//
// WebSocket em GET /sync, sem dependências (só Node 22). Sem banco: as salas vivem em memória.
//   /sync?create=1&client=<id estável do aparelho>[&table=1]       cria sala (o aparelho manda a foto inicial logo depois)
//   /sync?code=ABCD&client=...[&table=1]                           entra na sala
//   /sync?code=ABCD&client=...&token=...                           se o servidor reiniciou, recria com o mesmo código
//   table=1: a conexão é uma tela de mesa (aparece assim pros outros e as ações dela valem pra qualquer painel)
//
// Painel de administração em /adm (server/admin.mjs): lista as salas em tempo real e exclui salas. Só liga com a senha
// em ADMIN_TOKEN (secret do GitHub, levado ao servidor pelo deploy).
//
// Uso: node server/sync-server.mjs   (porta em PORT, padrão 8787; caminho em SYNC_PATH, padrão /sync)
import { createHash, randomBytes, randomInt } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

import { createAdmin } from "./admin.mjs";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
/** Sem letras/números que se confundem (O/0, I/1): o código é digitado ou falado na mesa. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 4;
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{4}$/;
const TOKEN_PATTERN = /^[a-f0-9]{32}$/;
const CLIENT_PATTERN = /^[A-Za-z0-9_-]{6,40}$/;

export const LIMITS = {
  /** maior mensagem aceita (estado do jogo com artes de commander fica bem abaixo disso) */
  maxMessageBytes: 256 * 1024,
  maxRooms: 2000,
  maxClientsPerRoom: 24,
  /** mensagens por segundo por conexão (com folga pra segurar o botão de vida) */
  messagesPerSecond: 40,
  /** sala some depois de ficar esse tempo sem nenhum aparelho conectado */
  emptyRoomMs: 2 * 60 * 60 * 1000,
  /** sala some depois disso sem nenhuma mensagem */
  idleRoomMs: 2 * 60 * 60 * 1000,
  heartbeatMs: 25 * 1000,
  /** pede uma foto nova do estado a cada tantas ações (quem entra depois não precisa de todas) */
  snapshotEvery: 50,
  /**
   * trava da vida: quem começou a mexer na vida de um jogador segura a vez por este tempo depois da última mudança;
   * maior que HOLD_REPEAT_INTERVAL_MS (src/constants/defaults.ts) pra não soltar no meio do segurar
   */
  lifeLockMs: 2500,
  /** sala excluída no painel: o código + token dela ficam bloqueados por este tempo (a mesa não recria a sala) */
  deletedRoomMs: 24 * 60 * 60 * 1000,
  /** com o painel aberto, pede foto nova a uma sala com ações pendentes no máximo a cada tanto (vida atualizada no painel) */
  adminSnapshotMs: 2000,
};

/** Lugar das ações da tela de mesa (ela não ocupa o lugar de nenhum jogador). Igual a TABLE_SEAT em src/utils/sharedRoom.ts. */
const TABLE_SEAT = "table";

// ---------------------------------------------------------------------------------------------------------------
// WebSocket mínimo (RFC 6455): só texto, com fragmentação, ping/pong e close. Suficiente pra JSON pequeno.

export class WsConnection {
  constructor(socket, onMessage, onClose) {
    this.socket = socket;
    this.onMessage = onMessage;
    this.onClose = onClose;
    this.buffer = Buffer.alloc(0);
    this.fragments = null;
    this.closed = false;
    this.alive = true;
    this.allowance = LIMITS.messagesPerSecond;
    this.lastCheck = Date.now();

    socket.setNoDelay(true);
    socket.on("data", (chunk) => this.receive(chunk));
    socket.on("close", () => this.finish());
    socket.on("error", () => this.finish());
  }

  receive(chunk) {
    this.alive = true;
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk;
    while (!this.closed) {
      const frame = this.readFrame();
      if (!frame) return;
      this.handleFrame(frame);
    }
  }

  readFrame() {
    const buf = this.buffer;
    if (buf.length < 2) return null;
    const fin = (buf[0] & 0x80) !== 0;
    const opcode = buf[0] & 0x0f;
    const masked = (buf[1] & 0x80) !== 0;
    let length = buf[1] & 0x7f;
    let offset = 2;
    if (length === 126) {
      if (buf.length < 4) return null;
      length = buf.readUInt16BE(2);
      offset = 4;
    } else if (length === 127) {
      if (buf.length < 10) return null;
      const big = buf.readBigUInt64BE(2);
      if (big > BigInt(LIMITS.maxMessageBytes)) return this.fail(1009), null;
      length = Number(big);
      offset = 10;
    }
    if (length > LIMITS.maxMessageBytes) return this.fail(1009), null;
    // cliente sempre mascara (RFC 6455 5.1)
    if (!masked) return this.fail(1002), null;
    if (buf.length < offset + 4 + length) return null;
    const mask = buf.subarray(offset, offset + 4);
    const payload = Buffer.from(buf.subarray(offset + 4, offset + 4 + length));
    for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
    this.buffer = buf.subarray(offset + 4 + length);
    return { fin, opcode, payload };
  }

  handleFrame({ fin, opcode, payload }) {
    switch (opcode) {
      case 0x1: // texto
        if (this.fragments) return this.fail(1002);
        if (fin) return this.deliver(payload);
        this.fragments = [payload];
        return;
      case 0x0: {
        // continuação
        if (!this.fragments) return this.fail(1002);
        this.fragments.push(payload);
        const size = this.fragments.reduce((total, part) => total + part.length, 0);
        if (size > LIMITS.maxMessageBytes) return this.fail(1009);
        if (fin) {
          const whole = Buffer.concat(this.fragments);
          this.fragments = null;
          this.deliver(whole);
        }
        return;
      }
      case 0x8: // close
        return this.close(1000);
      case 0x9: // ping
        return this.writeFrame(0xa, payload);
      case 0xa: // pong
        return;
      default: // binário e afins: não usamos
        return this.fail(1003);
    }
  }

  deliver(payload) {
    // limite simples de taxa (token bucket): o excesso é descartado, a conexão continua
    const now = Date.now();
    this.allowance = Math.min(
      LIMITS.messagesPerSecond,
      this.allowance + ((now - this.lastCheck) / 1000) * LIMITS.messagesPerSecond
    );
    this.lastCheck = now;
    if (this.allowance < 1) return;
    this.allowance -= 1;

    let message;
    try {
      message = JSON.parse(payload.toString("utf8"));
    } catch {
      return;
    }
    if (message && typeof message === "object" && typeof message.t === "string") this.onMessage(message, payload);
  }

  writeFrame(opcode, payload) {
    if (this.closed || this.socket.destroyed) return;
    const length = payload.length;
    let header;
    if (length < 126) {
      header = Buffer.from([0x80 | opcode, length]);
    } else if (length < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(length, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(length), 2);
    }
    this.socket.write(Buffer.concat([header, payload]));
  }

  send(message) {
    this.sendRaw(typeof message === "string" ? message : JSON.stringify(message));
  }

  sendRaw(text) {
    this.writeFrame(0x1, Buffer.from(text, "utf8"));
  }

  ping() {
    if (!this.alive) return this.socket.destroy();
    this.alive = false;
    this.writeFrame(0x9, Buffer.alloc(0));
  }

  close(code = 1000) {
    if (this.closed) return;
    const payload = Buffer.alloc(2);
    payload.writeUInt16BE(code, 0);
    this.writeFrame(0x8, payload);
    this.closed = true;
    this.socket.end();
    this.finish();
  }

  fail(code) {
    this.close(code);
  }

  finish() {
    if (this.finished) return;
    this.finished = true;
    this.closed = true;
    this.socket.destroy();
    this.onClose();
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Salas

function newCode(rooms) {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = "";
    for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    if (!rooms.has(code)) return code;
  }
  return null;
}

function newRoom(code, token, time) {
  return {
    code,
    token,
    clients: new Map(),
    snapshot: null,
    ops: [],
    lastN: 0,
    acks: new Map(),
    lifeLocks: {},
    createdAt: time,
    snapshotAskedAt: 0,
    emptySince: time,
    lastActivity: time,
  };
}

export function createSyncHub({ now = () => Date.now() } = {}) {
  /** @type {Map<string, ReturnType<typeof newRoom>>} */
  const rooms = new Map();
  /** Salas excluídas pelo painel: código -> { token, until }. Quem volta com esse token recebe "encerrada" e não recria. */
  const deleted = new Map();
  /** Avisados a cada mudança nas salas (o painel de administração). */
  const listeners = new Set();
  const changed = () => {
    for (const listener of listeners) listener();
  };

  const peersOf = (room) =>
    [...room.clients.values()].map(({ clientId, playerId, table }) => ({ clientId, playerId, table }));
  const broadcast = (room, text) => {
    for (const conn of room.clients.keys()) conn.sendRaw(text);
  };
  const notifyPeers = (room) => broadcast(room, JSON.stringify({ t: "peers", peers: peersOf(room) }));

  const welcome = (room, conn, clientId) => {
    conn.send({
      t: "welcome",
      code: room.code,
      token: room.token,
      hasState: room.snapshot !== null,
      ack: room.acks.get(clientId) ?? 0,
      now: now(),
    });
  };

  const syncMessage = (room) =>
    JSON.stringify({
      t: "sync",
      n: room.snapshot.n,
      state: room.snapshot.state,
      ops: room.ops,
      lifeLocks: liveLocks(room),
      now: now(),
    });

  /** Travas que ainda valem (as vencidas saem). */
  const liveLocks = (room) => {
    const time = now();
    for (const [playerId, lock] of Object.entries(room.lifeLocks)) if (lock.until <= time) delete room.lifeLocks[playerId];
    return room.lifeLocks;
  };

  function action(room, conn, info, message) {
    if (!Number.isSafeInteger(message.seq) || !message.action || typeof message.action !== "object") return;
    const gameAction = message.action;
    const last = room.acks.get(info.clientId) ?? 0;
    // reenvio depois de reconectar: já entrou na sequência
    if (message.seq <= last) return conn.send({ t: "ack", seq: last });
    room.acks.set(info.clientId, message.seq);
    // sala ainda sem estado (servidor reiniciou e ninguém mandou a foto): não há onde aplicar
    if (!room.snapshot) return conn.send({ t: "ack", seq: message.seq });

    const time = now();
    let lifeLocks;
    if (gameAction.type === "ADJUST_LIFE" && typeof gameAction.playerId === "string") {
      const lock = liveLocks(room)[gameAction.playerId];
      // vida na mão de outro aparelho: recusa (quem mandou desfaz a mudança ao receber o ack)
      if (lock && lock.owner !== info.clientId) {
        return conn.send({ t: "ack", seq: message.seq, lifeLocks: room.lifeLocks, now: time });
      }
      room.lifeLocks[gameAction.playerId] = { owner: info.clientId, until: time + LIMITS.lifeLockMs };
      lifeLocks = room.lifeLocks;
    }

    room.lastN += 1;
    const playerId = info.table ? TABLE_SEAT : info.playerId;
    const op = { t: "op", n: room.lastN, clientId: info.clientId, playerId, seq: message.seq, at: time, action: gameAction };
    room.ops.push(op);
    broadcast(room, JSON.stringify(lifeLocks ? { ...op, lifeLocks } : op));
    // de tempos em tempos pede a quem mandou (está online) uma foto do estado, pra lista de ações não crescer sem fim
    if (room.ops.length % LIMITS.snapshotEvery === 0) conn.send({ t: "need-snapshot" });
  }

  function snapshot(room, message) {
    if (!Number.isSafeInteger(message.n) || message.n < 0 || !message.state || typeof message.state !== "object") return;
    if (!room.snapshot) {
      // primeira foto (sala nova, ou o servidor reiniciou e um aparelho trouxe o estado que tinha)
      room.snapshot = { n: message.n, state: message.state };
      room.ops = [];
      room.lastN = message.n;
      const sync = syncMessage(room);
      for (const client of room.clients.keys()) client.sendRaw(sync);
      return;
    }
    if (message.n <= room.snapshot.n || message.n > room.lastN) return;
    room.snapshot = { n: message.n, state: message.state };
    room.ops = room.ops.filter((op) => op.n > message.n);
    changed();
  }

  /**
   * Encerra a sala pra todos (qualquer aparelho pode, o aparelho pede confirmação antes; ou o painel de administração,
   * e aí a mensagem leva `by: "admin"` pros aparelhos mostrarem que foi o administrador).
   */
  function closeRoom(room, by) {
    broadcast(room, JSON.stringify(by ? { t: "closed", by } : { t: "closed" }));
    rooms.delete(room.code);
    for (const client of [...room.clients.keys()]) client.close(4000);
    room.clients.clear();
    changed();
  }

  /** Exclusão pelo painel: encerra pra todos e bloqueia o código + token, pra mesa não recriar a sala ao reconectar. */
  function deleteRoom(code) {
    const room = rooms.get(code);
    if (!room) return false;
    deleted.set(code, { token: room.token, until: now() + LIMITS.deletedRoomMs });
    closeRoom(room, "admin");
    return true;
  }

  /** Liga uma conexão já aceita à sala certa, conforme a query string. */
  function attach(conn, params) {
    const clientId = params.get("client") ?? "";
    if (!CLIENT_PATTERN.test(clientId)) return conn.send({ t: "error", code: "bad-request" }), conn.close(4400), null;
    const table = params.get("table") === "1";

    let room;
    if (params.get("create") === "1") {
      const fresh = rooms.size < LIMITS.maxRooms ? newCode(rooms) : null;
      if (!fresh) return conn.send({ t: "error", code: "server-full" }), conn.close(1013), null;
      room = newRoom(fresh, randomBytes(16).toString("hex"), now());
      rooms.set(fresh, room);
    } else {
      const code = (params.get("code") ?? "").toUpperCase();
      const token = params.get("token");
      room = CODE_PATTERN.test(code) ? rooms.get(code) : undefined;
      // sala excluída no painel: quem tinha o token fica sabendo (e não recria a sala)
      const removed = deleted.get(code);
      if (!room && removed && token === removed.token && removed.until > now()) {
        return conn.send({ t: "closed", by: "admin" }), conn.close(4000), null;
      }
      // a sala sumiu (servidor reiniciou): quem tem o token recria com o mesmo código e manda o estado que tinha
      if (!room && CODE_PATTERN.test(code) && token && TOKEN_PATTERN.test(token) && rooms.size < LIMITS.maxRooms) {
        room = newRoom(code, token, now());
        rooms.set(code, room);
      }
    }
    if (!room) return conn.send({ t: "error", code: "room-not-found" }), conn.close(4404), null;
    if (room.clients.size >= LIMITS.maxClientsPerRoom) return conn.send({ t: "error", code: "room-full" }), conn.close(4429), null;

    // o mesmo aparelho reconectando (ou aberto em outra aba): fica a conexão mais nova
    for (const [other, info] of room.clients) {
      if (info.clientId === clientId) {
        room.clients.delete(other);
        other.close(4001);
      }
    }
    room.clients.set(conn, { clientId, playerId: table ? TABLE_SEAT : null, table });
    room.lastActivity = now();
    room.emptySince = null;
    welcome(room, conn, clientId);
    if (room.snapshot) conn.sendRaw(syncMessage(room));
    notifyPeers(room);
    changed();

    return {
      message(message) {
        if (rooms.get(room.code) !== room) return;
        room.lastActivity = now();
        const info = room.clients.get(conn);
        if (!info) return;
        if (message.t === "hello") {
          if (info.table) return;
          const playerId = typeof message.playerId === "string" && message.playerId.length <= 40 ? message.playerId : null;
          info.playerId = playerId;
          notifyPeers(room);
          changed();
        } else if (message.t === "action") action(room, conn, info, message);
        else if (message.t === "snapshot") snapshot(room, message);
        else if (message.t === "resync" && room.snapshot) conn.sendRaw(syncMessage(room));
        else if (message.t === "close") closeRoom(room);
      },
      close() {
        if (!room.clients.delete(conn)) return;
        if (room.clients.size === 0) room.emptySince = now();
        notifyPeers(room);
        changed();
      },
    };
  }

  function sweep() {
    const time = now();
    for (const room of rooms.values()) {
      const empty = room.emptySince !== null && time - room.emptySince > LIMITS.emptyRoomMs;
      const idle = time - room.lastActivity > LIMITS.idleRoomMs;
      if (empty || idle) closeRoom(room);
    }
    for (const [code, removed] of deleted) if (removed.until <= time) deleted.delete(code);
  }

  /**
   * Com o painel aberto: pede uma foto do estado às salas com ações depois da última foto, pra vida mostrada no painel
   * estar em dia (o servidor não aplica as ações, quem sabe as regras são os aparelhos). Prefere a tela de mesa.
   */
  function refreshSnapshots() {
    const time = now();
    for (const room of rooms.values()) {
      if (!room.snapshot || room.ops.length === 0 || time - room.snapshotAskedAt < LIMITS.adminSnapshotMs) continue;
      const entries = [...room.clients.entries()];
      const target = (entries.find(([, info]) => info.table) ?? entries[0])?.[0];
      if (!target) continue;
      room.snapshotAskedAt = time;
      target.send({ t: "need-snapshot" });
    }
  }

  /** Resumo das salas pro painel (sem token nem estado inteiro). */
  function summary() {
    return [...rooms.values()]
      .map((room) => {
        const clients = [...room.clients.values()];
        const state = room.snapshot?.state;
        const players = Array.isArray(state?.players) ? state.players : [];
        return {
          code: room.code,
          createdAt: room.createdAt,
          lastActivity: room.lastActivity,
          emptySince: room.emptySince,
          tableOnline: clients.some((info) => info.table),
          devices: clients.length,
          actions: room.lastN,
          pendingActions: room.ops.length,
          turnNumber: Number.isFinite(state?.turnNumber) ? state.turnNumber : null,
          currentTurnPlayerId: typeof state?.currentTurnPlayerId === "string" ? state.currentTurnPlayerId : null,
          players: players.slice(0, 16).map((player) => ({
            id: String(player?.id ?? ""),
            name: String(player?.name ?? "").slice(0, 60),
            life: Number.isFinite(player?.life) ? player.life : null,
            poison: Number.isFinite(player?.poison) ? player.poison : 0,
            connected: clients.filter((info) => !info.table && info.playerId === player?.id).length,
          })),
          // celulares que ainda não escolheram lugar (ou escolheram um lugar que não está na partida)
          unseated: clients.filter((info) => !info.table && !players.some((player) => player?.id === info.playerId)).length,
        };
      })
      .sort((a, b) => b.lastActivity - a.lastActivity);
  }

  return {
    attach,
    sweep,
    rooms,
    deleteRoom,
    summary,
    refreshSnapshots,
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Servidor HTTP: /health e o upgrade pra WebSocket em SYNC_PATH

/** Responde o aperto de mão do WebSocket (o pedido já foi validado). */
export function acceptWebSocket(request, socket) {
  const accept = createHash("sha1").update(request.headers["sec-websocket-key"] + WS_GUID).digest("base64");
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
  );
}

export function createSyncServer({ path = "/sync", adminPassword = process.env.ADMIN_TOKEN, now } = {}) {
  const hub = createSyncHub(now ? { now } : undefined);
  const connections = new Set();
  const admin = createAdmin({ hub, password: adminPassword, connections, now });

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname === "/health" || url.pathname === `${path}/health`) {
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      return response.end(JSON.stringify({ ok: true, rooms: hub.rooms.size }));
    }
    if (admin.handles(url.pathname)) return admin.request(request, response, url);
    response.writeHead(426, { "Content-Type": "text/plain; charset=utf-8" }).end("Use WebSocket");
  });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const key = request.headers["sec-websocket-key"];
    const isWebSocket = String(request.headers.upgrade ?? "").toLowerCase() === "websocket";
    if (isWebSocket && typeof key === "string" && admin.handles(url.pathname)) return admin.upgrade(request, socket, head, url);
    if (url.pathname !== path || !isWebSocket || typeof key !== "string") {
      socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
      return;
    }

    acceptWebSocket(request, socket);

    let handler = null;
    const conn = new WsConnection(
      socket,
      (message, raw) => handler?.message(message, raw),
      () => {
        connections.delete(conn);
        handler?.close();
      }
    );
    connections.add(conn);
    handler = hub.attach(conn, url.searchParams);
    if (head?.length) conn.receive(head);
  });

  const heartbeat = setInterval(() => {
    for (const conn of connections) conn.ping();
    hub.sweep();
    admin.sweep();
  }, LIMITS.heartbeatMs);
  heartbeat.unref();
  server.on("close", () => {
    clearInterval(heartbeat);
    admin.stop();
  });

  return { server, hub, connections, admin };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const port = Number(process.env.PORT ?? 8787);
  const path = process.env.SYNC_PATH ?? "/sync";
  const { server, connections } = createSyncServer({ path });
  server.listen(port, () => {
    console.log(`Sincronização das salas em ws://0.0.0.0:${port}${path}`);
    console.log(
      process.env.ADMIN_TOKEN
        ? `Painel de administração em /adm${process.env.ADMIN_TOKEN.length < 16 ? " (ATENÇÃO: senha curta, use 16+ caracteres)" : ""}`
        : "Painel de administração desligado (sem ADMIN_TOKEN)"
    );
  });
  const stop = () => {
    for (const conn of connections) conn.close(1001);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
