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
