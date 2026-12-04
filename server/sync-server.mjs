// Servidor de sincronização das salas: cada jogador acompanha e mexe no próprio painel pelo celular.
//
// A mesa central (host) é a dona do estado do jogo. Os celulares só mandam ações (as mesmas do gameReducer);
// o servidor repassa pro host, o host aplica, e o estado novo volta pra todos os celulares da sala.
// O servidor não conhece as regras do jogo: só guarda o último estado de cada sala e faz o meio de campo.
//
// WebSocket em GET /sync, sem dependências (só Node 22). Sem banco: as salas vivem em memória.
//   host:    /sync?role=host                         cria sala nova  -> { t: "room", code, token }
//            /sync?role=host&code=ABCD&token=...     volta pra sala (ou recria com o mesmo código se o servidor reiniciou)
//   jogador: /sync?role=player&code=ABCD&client=<id estável do aparelho>
//
// Uso: node server/sync-server.mjs   (porta em PORT, padrão 8787; caminho em SYNC_PATH, padrão /sync)
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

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
  /** sala sem host volta a ficar disponível depois disso */
  hostAwayMs: 2 * 60 * 60 * 1000,
  /** sala some depois disso sem nenhuma mensagem */
  idleRoomMs: 12 * 60 * 60 * 1000,
  heartbeatMs: 25 * 1000,
};

// ---------------------------------------------------------------------------------------------------------------
// WebSocket mínimo (RFC 6455): só texto, com fragmentação, ping/pong e close. Suficiente pra JSON pequeno.

class WsConnection {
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

function sameToken(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function createSyncHub({ now = () => Date.now() } = {}) {
  /** @type {Map<string, {code: string, token: string, host: WsConnection | null, clients: Map<WsConnection, {clientId: string, playerId: string | null}>, state: string | null, hostAwaySince: number | null, lastActivity: number}>} */
  const rooms = new Map();

  const peersOf = (room) => [...room.clients.values()].map(({ clientId, playerId }) => ({ clientId, playerId }));
  const notifyPeers = (room) => room.host?.send({ t: "peers", peers: peersOf(room) });
  const broadcast = (room, text) => {
    for (const conn of room.clients.keys()) conn.sendRaw(text);
  };

  function connectHost(conn, params) {
    const code = params.get("code");
    const token = params.get("token");
    let room = null;

    if (code && token && CODE_PATTERN.test(code) && TOKEN_PATTERN.test(token)) {
      const existing = rooms.get(code);
      if (existing && sameToken(existing.token, token)) {
        room = existing;
      } else if (!existing && rooms.size < LIMITS.maxRooms) {
        // servidor reiniciou: recria a sala com o mesmo código, assim o QR que está na mesa continua valendo
        room = { code, token, host: null, clients: new Map(), state: null, hostAwaySince: null, lastActivity: now() };
        rooms.set(code, room);
      }
    }

    if (!room) {
      const fresh = rooms.size < LIMITS.maxRooms ? newCode(rooms) : null;
      if (!fresh) return conn.send({ t: "error", code: "server-full" }), conn.close(1013), null;
      room = {
        code: fresh,
        token: randomBytes(16).toString("hex"),
        host: null,
        clients: new Map(),
        state: null,
        hostAwaySince: null,
        lastActivity: now(),
      };
      rooms.set(fresh, room);
    }

    // a mesma mesa abriu em outra aba (ou reconectou antes da conexão velha cair): fica a mais nova
    if (room.host && room.host !== conn) {
      const previous = room.host;
      room.host = null;
      previous.close(4001);
    }
    room.host = conn;
    room.hostAwaySince = null;
    room.lastActivity = now();
    conn.send({ t: "room", code: room.code, token: room.token });
    conn.send({ t: "peers", peers: peersOf(room) });
    broadcast(room, JSON.stringify({ t: "host", online: true }));

    return {
      message(message, raw) {
        room.lastActivity = now();
        if (message.t === "state") {
          room.state = raw.toString("utf8");
          broadcast(room, room.state);
        } else if (message.t === "close") {
          broadcast(room, JSON.stringify({ t: "closed" }));
          for (const client of room.clients.keys()) client.close(4000);
          rooms.delete(room.code);
          conn.close(1000);
        }
      },
      close() {
        if (room.host !== conn) return;
        room.host = null;
        room.hostAwaySince = now();
        broadcast(room, JSON.stringify({ t: "host", online: false }));
      },
    };
  }

  function connectPlayer(conn, params) {
    const code = (params.get("code") ?? "").toUpperCase();
    const clientId = params.get("client") ?? "";
    const room = CODE_PATTERN.test(code) ? rooms.get(code) : undefined;
    if (!CLIENT_PATTERN.test(clientId)) return conn.send({ t: "error", code: "bad-request" }), conn.close(4400), null;
    if (!room) return conn.send({ t: "error", code: "room-not-found" }), conn.close(4404), null;
    if (room.clients.size >= LIMITS.maxClientsPerRoom) return conn.send({ t: "error", code: "room-full" }), conn.close(4429), null;

    // o mesmo aparelho reconectando: derruba a conexão antiga
    for (const [other, info] of room.clients) {
      if (info.clientId === clientId) {
        room.clients.delete(other);
        other.close(4001);
      }
    }
    room.clients.set(conn, { clientId, playerId: null });
    room.lastActivity = now();
    conn.send({ t: "welcome", code: room.code, hostOnline: room.host !== null });
    if (room.state) conn.sendRaw(room.state);
    notifyPeers(room);

    return {
      message(message) {
        if (!rooms.has(room.code)) return;
        room.lastActivity = now();
        const info = room.clients.get(conn);
        if (!info) return;
        if (message.t === "hello") {
          const playerId = typeof message.playerId === "string" && message.playerId.length <= 40 ? message.playerId : null;
          info.playerId = playerId;
          notifyPeers(room);
        } else if (message.t === "action") {
          if (!Number.isSafeInteger(message.seq) || !message.action || typeof message.action !== "object") return;
          room.host?.send({ t: "action", clientId: info.clientId, playerId: info.playerId, seq: message.seq, action: message.action });
        }
      },
      close() {
        if (room.clients.delete(conn)) notifyPeers(room);
      },
    };
  }

  /** Liga uma conexão já aceita à sala certa, conforme a query string. */
  function attach(conn, params) {
    const role = params.get("role");
    const handler = role === "host" ? connectHost(conn, params) : role === "player" ? connectPlayer(conn, params) : null;
    if (!handler && role !== "host" && role !== "player") conn.close(4400);
    return handler;
  }

  function sweep() {
    const time = now();
    for (const room of rooms.values()) {
      const hostGone = room.host === null && room.hostAwaySince !== null && time - room.hostAwaySince > LIMITS.hostAwayMs;
      const idle = time - room.lastActivity > LIMITS.idleRoomMs;
      if (hostGone || idle) {
        for (const client of room.clients.keys()) client.close(4000);
        room.host?.close(4000);
        rooms.delete(room.code);
      }
    }
  }

  return { attach, sweep, rooms };
}

// ---------------------------------------------------------------------------------------------------------------
// Servidor HTTP: /health e o upgrade pra WebSocket em SYNC_PATH

export function createSyncServer({ path = "/sync" } = {}) {
  const hub = createSyncHub();
  const connections = new Set();

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname === "/health" || url.pathname === `${path}/health`) {
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      return response.end(JSON.stringify({ ok: true, rooms: hub.rooms.size }));
    }
    response.writeHead(426, { "Content-Type": "text/plain; charset=utf-8" }).end("Use WebSocket");
  });

  server.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const key = request.headers["sec-websocket-key"];
    const isWebSocket = String(request.headers.upgrade ?? "").toLowerCase() === "websocket";
    if (url.pathname !== path || !isWebSocket || typeof key !== "string") {
      socket.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
      return;
    }

    const accept = createHash("sha1").update(key + WS_GUID).digest("base64");
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    );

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
  }, LIMITS.heartbeatMs);
  heartbeat.unref();
  server.on("close", () => clearInterval(heartbeat));

  return { server, hub, connections };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const port = Number(process.env.PORT ?? 8787);
  const path = process.env.SYNC_PATH ?? "/sync";
  const { server, connections } = createSyncServer({ path });
  server.listen(port, () => console.log(`Sincronização das salas em ws://0.0.0.0:${port}${path}`));
  const stop = () => {
    for (const conn of connections) conn.close(1001);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
