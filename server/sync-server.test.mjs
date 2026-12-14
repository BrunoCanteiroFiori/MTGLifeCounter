// Testes do servidor de sincronização: node --test server/
// Usa o WebSocket nativo do Node 22 como cliente, igual ao navegador.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { createSyncServer } from "./sync-server.mjs";

let server;
let baseUrl;

before(async () => {
  ({ server } = createSyncServer());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `ws://127.0.0.1:${server.address().port}/sync`;
});

after(() => new Promise((resolve) => server.close(resolve)));

/** Abre uma conexão e devolve helpers pra esperar mensagens por tipo. */
function connect(query) {
  const ws = new WebSocket(`${baseUrl}?${query}`);
  const inbox = [];
  const waiters = [];
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const waiter = waiters.findIndex((w) => w.type === message.t);
    if (waiter >= 0) waiters.splice(waiter, 1)[0].resolve(message);
    else inbox.push(message);
  });
  const closed = new Promise((resolve) => ws.addEventListener("close", (event) => resolve(event.code)));
  return {
    ws,
    closed,
    send: (message) => ws.send(JSON.stringify(message)),
    next(type, timeoutMs = 2000) {
      const queued = inbox.findIndex((m) => m.t === type);
      if (queued >= 0) return Promise.resolve(inbox.splice(queued, 1)[0]);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`sem mensagem "${type}"`)), timeoutMs);
        waiters.push({ type, resolve: (m) => (clearTimeout(timer), resolve(m)) });
      });
    },
    close: () => ws.close(),
  };
}

test("host cria sala, jogador entra, ação vai pro host e o estado volta pro jogador", async () => {
  const host = connect("role=host");
  const room = await host.next("room");
  assert.match(room.code, /^[A-HJ-NP-Z2-9]{4}$/);
  assert.match(room.token, /^[a-f0-9]{32}$/);

  host.send({ t: "state", state: { players: [{ id: "player-1", life: 40 }] }, acks: {}, sentAt: 1 });

  const phone = connect(`role=player&code=${room.code}&client=phone-abc`);
  const welcome = await phone.next("welcome");
  assert.equal(welcome.hostOnline, true);
  // quem entra depois recebe o último estado na hora
  const first = await phone.next("state");
  assert.equal(first.state.players[0].life, 40);

  phone.send({ t: "hello", playerId: "player-1" });
  let peers = await host.next("peers");
  while (!peers.peers.some((p) => p.playerId === "player-1")) peers = await host.next("peers");
  assert.deepEqual(peers.peers, [{ clientId: "phone-abc", playerId: "player-1" }]);

  phone.send({ t: "action", seq: 1, action: { type: "ADJUST_LIFE", playerId: "player-1", delta: -3 } });
  const action = await host.next("action");
  assert.deepEqual(action, {
    t: "action",
    clientId: "phone-abc",
    playerId: "player-1",
    seq: 1,
    action: { type: "ADJUST_LIFE", playerId: "player-1", delta: -3 },
  });

  host.send({ t: "state", state: { players: [{ id: "player-1", life: 37 }] }, acks: { "phone-abc": 1 }, sentAt: 2 });
  const updated = await phone.next("state");
  assert.equal(updated.state.players[0].life, 37);
  assert.equal(updated.acks["phone-abc"], 1);

  phone.close();
  host.close();
});

test("jogador recebe aviso quando o host cai e volta (mesmo código e token)", async () => {
  const host = connect("role=host");
  const room = await host.next("room");
  const phone = connect(`role=player&code=${room.code}&client=phone-xyz`);
  await phone.next("welcome");

  host.close();
  assert.deepEqual(await phone.next("host"), { t: "host", online: false });

  const back = connect(`role=host&code=${room.code}&token=${room.token}`);
  const again = await back.next("room");
  assert.equal(again.code, room.code);
  assert.deepEqual(await phone.next("host"), { t: "host", online: true });

  phone.close();
  back.close();
});

test("token errado não assume a sala de outra mesa", async () => {
  const host = connect("role=host");
  const room = await host.next("room");
  const intruder = connect(`role=host&code=${room.code}&token=${"0".repeat(32)}`);
  const other = await intruder.next("room");
  assert.notEqual(other.code, room.code);
  host.close();
  intruder.close();
});

test("servidor reiniciado: host recria a sala com o mesmo código", async () => {
  const code = "ZZ22";
  const token = "a".repeat(32);
  const host = connect(`role=host&code=${code}&token=${token}`);
  const room = await host.next("room");
  assert.deepEqual(room, { t: "room", code, token });
  host.close();
});

test("sala inexistente devolve erro e fecha", async () => {
  const phone = connect("role=player&code=QQQQ&client=phone-404");
  const error = await phone.next("error");
  assert.equal(error.code, "room-not-found");
  assert.equal(await phone.closed, 4404);
});

test("host encerra a sala: jogadores são avisados", async () => {
  const host = connect("role=host");
  const room = await host.next("room");
  const phone = connect(`role=player&code=${room.code}&client=phone-end`);
  await phone.next("welcome");
  host.send({ t: "close" });
  await phone.next("closed");
  assert.equal(await phone.closed, 4000);
});

test("mensagem grande (fragmentada pelo tamanho) passa inteira", async () => {
  const host = connect("role=host");
  const room = await host.next("room");
  const phone = connect(`role=player&code=${room.code}&client=phone-big`);
  await phone.next("welcome");
  const big = "x".repeat(100_000);
  host.send({ t: "state", state: { big }, acks: {}, sentAt: 3 });
  const received = await phone.next("state");
  assert.equal(received.state.big.length, big.length);
  phone.close();
  host.close();
});

test("health responde", async () => {
  const response = await fetch(baseUrl.replace("ws://", "http://") + "/health");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
});

// ---------------------------------------------------------------------------------------------------------------
// Sala sem mesa

/** Cria uma sala sem mesa já com a foto inicial e devolve o celular que criou. */
async function createSharedRoom(clientId, state = { players: [{ id: "p1", life: 40 }, { id: "p2", life: 40 }] }) {
  const creator = connect(`role=player&create=1&client=${clientId}`);
  const welcome = await creator.next("welcome");
  assert.equal(welcome.kind, "shared");
  assert.equal(welcome.hasState, false);
  creator.send({ t: "snapshot", n: 0, state });
  const sync = await creator.next("sync");
  assert.equal(sync.n, 0);
  return { creator, welcome };
}

test("sala sem mesa: celular cria, outro entra e todos recebem as ações na mesma ordem, numeradas e com horário", async () => {
  const { creator, welcome } = await createSharedRoom("phone-one");
  assert.match(welcome.code, /^[A-HJ-NP-Z2-9]{4}$/);
  assert.match(welcome.token, /^[a-f0-9]{32}$/);

  const other = connect(`role=player&code=${welcome.code}&client=phone-two`);
  const otherWelcome = await other.next("welcome");
  assert.equal(otherWelcome.kind, "shared");
  assert.equal(otherWelcome.hasState, true);
  // o token vai pra todo mundo: qualquer celular consegue recriar a sala se o servidor reiniciar
  assert.equal(otherWelcome.token, welcome.token);
  const sync = await other.next("sync");
  assert.deepEqual(sync.state.players[0], { id: "p1", life: 40 });
  assert.deepEqual(sync.ops, []);

  creator.send({ t: "hello", playerId: "p1" });
  other.send({ t: "hello", playerId: "p2" });
  let peers = await other.next("peers");
  while (peers.peers.filter((p) => p.playerId).length < 2) peers = await other.next("peers");

  creator.send({ t: "action", seq: 1, action: { type: "ADJUST_POISON", playerId: "p1", delta: 1 } });
  other.send({ t: "action", seq: 1, action: { type: "ADJUST_POISON", playerId: "p2", delta: 2 } });

  const seen = [];
  for (const phone of [creator, other]) {
    const first = await phone.next("op");
    const second = await phone.next("op");
    seen.push([first, second]);
  }
  // os dois celulares veem exatamente a mesma sequência
  assert.deepEqual(seen[0], seen[1]);
  const [first, second] = seen[0];
  assert.equal(first.n, 1);
  assert.equal(second.n, 2);
  assert.equal(typeof first.at, "number");
  const mine = [first, second].find((op) => op.clientId === "phone-one");
  assert.equal(mine.playerId, "p1");
  assert.equal(mine.seq, 1);

  // reenvio (reconectou sem saber se chegou): não entra de novo, só confirma
  creator.send({ t: "action", seq: 1, action: { type: "ADJUST_POISON", playerId: "p1", delta: 1 } });
  assert.deepEqual(await creator.next("ack"), { t: "ack", seq: 1 });

  // quem entra depois recebe a foto + as ações depois dela
  const late = connect(`role=player&code=${welcome.code}&client=phone-late`);
  await late.next("welcome");
  const lateSync = await late.next("sync");
  assert.equal(lateSync.ops.length, 2);

  creator.close();
  other.close();
  late.close();
});

test("sala sem mesa: trava da vida decidida no servidor (o segundo celular é recusado)", async () => {
  const { creator, welcome } = await createSharedRoom("phone-lock-a");
  const other = connect(`role=player&code=${welcome.code}&client=phone-lock-b`);
  await other.next("welcome");
  await other.next("sync");

  creator.send({ t: "action", seq: 1, action: { type: "ADJUST_LIFE", playerId: "p1", delta: -1 } });
  const op = await other.next("op");
  assert.equal(op.lifeLocks.p1.owner, "phone-lock-a");

  other.send({ t: "action", seq: 1, action: { type: "ADJUST_LIFE", playerId: "p1", delta: -5 } });
  const refused = await other.next("ack");
  assert.equal(refused.seq, 1);
  assert.equal(refused.lifeLocks.p1.owner, "phone-lock-a");

  // vida de outro jogador está livre
  other.send({ t: "action", seq: 2, action: { type: "ADJUST_LIFE", playerId: "p2", delta: -5 } });
  const allowed = await other.next("op");
  assert.equal(allowed.n, 2);
  assert.equal(allowed.lifeLocks.p2.owner, "phone-lock-b");

  creator.close();
  other.close();
});

test("sala sem mesa: servidor reiniciado, celular com o token recria a sala e manda o estado que tinha", async () => {
  const code = "YY33";
  const token = "b".repeat(32);
  const phone = connect(`role=player&code=${code}&client=phone-back&token=${token}`);
  const welcome = await phone.next("welcome");
  assert.equal(welcome.kind, "shared");
  assert.equal(welcome.code, code);
  assert.equal(welcome.hasState, false);
  phone.send({ t: "snapshot", n: 17, state: { players: [] } });
  const sync = await phone.next("sync");
  assert.equal(sync.n, 17);

  // sem token não cria nada
  const stranger = connect("role=player&code=XX44&client=phone-nope");
  assert.equal((await stranger.next("error")).code, "room-not-found");
  phone.close();
});

test("sala sem mesa: pede foto do estado de tempos em tempos e passa a mandar só as ações depois dela", async () => {
  const { creator, welcome } = await createSharedRoom("phone-snap");
  // em duas levas: o servidor descarta o que passar de 40 mensagens por segundo por conexão
  for (let seq = 1; seq <= 50; seq++) {
    if (seq === 31) await new Promise((resolve) => setTimeout(resolve, 1100));
    creator.send({ t: "action", seq, action: { type: "ADJUST_POISON", playerId: "p1", delta: 1 } });
  }
  await creator.next("need-snapshot", 4000);
  creator.send({ t: "snapshot", n: 50, state: { players: [{ id: "p1", poison: 50 }] } });

  const late = connect(`role=player&code=${welcome.code}&client=phone-snap2`);
  await late.next("welcome");
  const sync = await late.next("sync");
  assert.equal(sync.n, 50);
  assert.equal(sync.ops.length, 0);
  assert.equal(sync.state.players[0].poison, 50);
  creator.close();
  late.close();
});

test("mesa passa a sala pros celulares: vira sala sem mesa com o estado da mesa", async () => {
  const host = connect("role=host");
  const room = await host.next("room");
  const phone = connect(`role=player&code=${room.code}&client=phone-hand`);
  const first = await phone.next("welcome");
  assert.equal(first.kind, "host");

  host.send({ t: "handoff", state: { players: [{ id: "p1", life: 33 }] }, acks: { "phone-hand": 4 } });
  assert.equal(await host.closed, 4002);
  const welcome = await phone.next("welcome");
  assert.equal(welcome.kind, "shared");
  assert.equal(welcome.ack, 4);
  const sync = await phone.next("sync");
  assert.equal(sync.state.players[0].life, 33);

  phone.send({ t: "action", seq: 5, action: { type: "ADJUST_LIFE", playerId: "p1", delta: -1 } });
  const op = await phone.next("op");
  assert.equal(op.n, 1);

  // a mesa não retoma a sala com o token antigo: ganha outra
  const back = connect(`role=host&code=${room.code}&token=${room.token}`);
  assert.notEqual((await back.next("room")).code, room.code);
  back.close();
  phone.close();
});
