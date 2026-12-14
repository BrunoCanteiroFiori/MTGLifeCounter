// Testes do servidor de sincronização: node --test server/
// Usa o WebSocket nativo do Node 22 como cliente, igual ao navegador.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { createSyncHub, createSyncServer, LIMITS } from "./sync-server.mjs";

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

/** Cria uma sala já com a foto inicial e devolve o aparelho que criou. */
async function createRoom(clientId, { table = false, state = { players: [{ id: "p1", life: 40 }, { id: "p2", life: 40 }] } } = {}) {
  const creator = connect(`create=1&client=${clientId}${table ? "&table=1" : ""}`);
  const welcome = await creator.next("welcome");
  assert.equal(welcome.hasState, false);
  creator.send({ t: "snapshot", n: 0, state });
  const sync = await creator.next("sync");
  assert.equal(sync.n, 0);
  return { creator, welcome };
}

test("sala inexistente devolve erro e fecha", async () => {
  const phone = connect("code=QQQQ&client=phone-404");
  const error = await phone.next("error");
  assert.equal(error.code, "room-not-found");
  assert.equal(await phone.closed, 4404);
});

test("sem id do aparelho a conexão é recusada", async () => {
  const phone = connect("create=1");
  assert.equal((await phone.next("error")).code, "bad-request");
  assert.equal(await phone.closed, 4400);
});

test("health responde", async () => {
  const response = await fetch(baseUrl.replace("ws://", "http://") + "/health");
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);
});

test("celular cria, outro entra e todos recebem as ações na mesma ordem, numeradas e com horário", async () => {
  const { creator, welcome } = await createRoom("phone-one");
  assert.match(welcome.code, /^[A-HJ-NP-Z2-9]{4}$/);
  assert.match(welcome.token, /^[a-f0-9]{32}$/);

  const other = connect(`code=${welcome.code}&client=phone-two`);
  const otherWelcome = await other.next("welcome");
  assert.equal(otherWelcome.hasState, true);
  // o token vai pra todo mundo: qualquer aparelho consegue recriar a sala se o servidor reiniciar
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
  // os dois aparelhos veem exatamente a mesma sequência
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
  const late = connect(`code=${welcome.code}&client=phone-late`);
  await late.next("welcome");
  const lateSync = await late.next("sync");
  assert.equal(lateSync.ops.length, 2);

  creator.close();
  other.close();
  late.close();
});

test("tela de mesa é só mais um aparelho: aparece como mesa e as ações dela vêm do lugar da mesa", async () => {
  const { creator: table, welcome } = await createRoom("table-one", { table: true });
  const phone = connect(`code=${welcome.code}&client=phone-t1`);
  await phone.next("welcome");
  await phone.next("sync");
  let peers = await phone.next("peers");
  while (peers.peers.length < 2) peers = await phone.next("peers");
  assert.deepEqual(
    peers.peers.find((peer) => peer.clientId === "table-one"),
    { clientId: "table-one", playerId: "table", table: true }
  );

  // a mesa não escolhe lugar
  table.send({ t: "hello", playerId: "p1" });
  table.send({ t: "action", seq: 1, action: { type: "ADJUST_POISON", playerId: "p2", delta: 1 } });
  const op = await phone.next("op");
  assert.equal(op.playerId, "table");
  assert.equal(op.clientId, "table-one");
  table.close();
  phone.close();
});

test("a mesa sai e os celulares seguem; ao voltar ela recebe a foto + tudo o que mudou", async () => {
  const { creator: table, welcome } = await createRoom("table-away", { table: true });
  const phone = connect(`code=${welcome.code}&client=phone-away`);
  await phone.next("welcome");
  await phone.next("sync");
  table.close();

  phone.send({ t: "action", seq: 1, action: { type: "ADJUST_LIFE", playerId: "p1", delta: -2 } });
  assert.equal((await phone.next("op")).n, 1);

  const back = connect(`code=${welcome.code}&client=table-away&table=1&token=${welcome.token}`);
  const again = await back.next("welcome");
  assert.equal(again.hasState, true);
  const restored = await back.next("sync");
  assert.equal(restored.ops.length, 1);
  assert.deepEqual(restored.ops[0].action, { type: "ADJUST_LIFE", playerId: "p1", delta: -2 });
  back.close();
  phone.close();
});

test("trava da vida decidida no servidor (o segundo aparelho é recusado)", async () => {
  const { creator, welcome } = await createRoom("phone-lock-a");
  const other = connect(`code=${welcome.code}&client=phone-lock-b&table=1`);
  await other.next("welcome");
  await other.next("sync");

  creator.send({ t: "action", seq: 1, action: { type: "ADJUST_LIFE", playerId: "p1", delta: -1 } });
  const op = await other.next("op");
  assert.equal(op.lifeLocks.p1.owner, "phone-lock-a");

  // nem a mesa passa por cima da trava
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

test("servidor reiniciado: aparelho com o token recria a sala e manda o estado que tinha", async () => {
  const code = "YY33";
  const token = "b".repeat(32);
  const phone = connect(`code=${code}&client=phone-back&token=${token}`);
  const welcome = await phone.next("welcome");
  assert.equal(welcome.code, code);
  assert.equal(welcome.hasState, false);
  phone.send({ t: "snapshot", n: 17, state: { players: [] } });
  const sync = await phone.next("sync");
  assert.equal(sync.n, 17);

  // sem token não cria nada
  const stranger = connect("code=XX44&client=phone-nope");
  assert.equal((await stranger.next("error")).code, "room-not-found");
  phone.close();
});

test("pede foto do estado de tempos em tempos e passa a mandar só as ações depois dela", async () => {
  const { creator, welcome } = await createRoom("phone-snap");
  // em duas levas: o servidor descarta o que passar de 40 mensagens por segundo por conexão
  for (let seq = 1; seq <= 50; seq++) {
    if (seq === 31) await new Promise((resolve) => setTimeout(resolve, 1100));
    creator.send({ t: "action", seq, action: { type: "ADJUST_POISON", playerId: "p1", delta: 1 } });
  }
  await creator.next("need-snapshot", 4000);
  creator.send({ t: "snapshot", n: 50, state: { players: [{ id: "p1", poison: 50 }] } });

  const late = connect(`code=${welcome.code}&client=phone-snap2`);
  await late.next("welcome");
  const sync = await late.next("sync");
  assert.equal(sync.n, 50);
  assert.equal(sync.ops.length, 0);
  assert.equal(sync.state.players[0].poison, 50);
  creator.close();
  late.close();
});

test("foto grande (fragmentada pelo tamanho) passa inteira", async () => {
  const big = "x".repeat(100_000);
  const { creator, welcome } = await createRoom("phone-big", { state: { big } });
  const other = connect(`code=${welcome.code}&client=phone-big2`);
  await other.next("welcome");
  const sync = await other.next("sync");
  assert.equal(sync.state.big.length, big.length);
  creator.close();
  other.close();
});

test("qualquer aparelho encerra a sala pra todos", async () => {
  const { creator: table, welcome } = await createRoom("table-end", { table: true });
  const phone = connect(`code=${welcome.code}&client=phone-end`);
  await phone.next("welcome");
  phone.send({ t: "close" });
  await table.next("closed");
  assert.equal(await table.closed, 4000);
  assert.equal(await phone.closed, 4000);
  const late = connect(`code=${welcome.code}&client=phone-end2`);
  assert.equal((await late.next("error")).code, "room-not-found");
});

test("sala some depois de 2h vazia ou 2h sem uso", () => {
  let time = 0;
  const hub = createSyncHub({ now: () => time });
  const fakeConn = () => ({ sent: [], closedWith: null, send(m) { this.sent.push(m); }, sendRaw(t) { this.sent.push(t); }, close(code) { this.closedWith = code; } });

  const emptyConn = fakeConn();
  const emptyHandler = hub.attach(emptyConn, new URLSearchParams("create=1&client=phone-empty"));
  const emptyCode = emptyConn.sent[0].code;
  emptyHandler.close();

  const busyConn = fakeConn();
  hub.attach(busyConn, new URLSearchParams("create=1&client=phone-busy"));
  const busyCode = busyConn.sent[0].code;

  time = LIMITS.emptyRoomMs - 1;
  hub.sweep();
  assert.ok(hub.rooms.has(emptyCode));
  assert.ok(hub.rooms.has(busyCode));

  time = LIMITS.emptyRoomMs + 1;
  hub.sweep();
  // vazia há mais de 2h some; a outra tem gente mas ninguém mexe há mais de 2h: some também
  assert.equal(hub.rooms.has(emptyCode), false);
  assert.equal(hub.rooms.has(busyCode), false);
  assert.equal(busyConn.closedWith, 4000);
  assert.equal(LIMITS.emptyRoomMs, 2 * 60 * 60 * 1000);
  assert.equal(LIMITS.idleRoomMs, 2 * 60 * 60 * 1000);
});
