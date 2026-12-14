// Testes do painel de administração (/adm): node --test server/
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { ADMIN_LIMITS } from "./admin.mjs";
import { createSyncServer } from "./sync-server.mjs";

const PASSWORD = "senha-de-teste-bem-comprida";
let server;
let httpUrl;
let wsUrl;
let clock = Date.now();
const now = () => clock;

before(async () => {
  ({ server } = createSyncServer({ adminPassword: PASSWORD, now }));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  httpUrl = `http://127.0.0.1:${server.address().port}`;
  wsUrl = httpUrl.replace("http://", "ws://");
});

after(() => new Promise((resolve) => server.close(resolve)));

/** Conexão WebSocket com helpers pra esperar mensagens por tipo. */
function connect(url, options) {
  const ws = new WebSocket(url, options);
  const inbox = [];
  const waiters = [];
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const waiter = waiters.findIndex((w) => w.match(message));
    if (waiter >= 0) waiters.splice(waiter, 1)[0].resolve(message);
    else inbox.push(message);
  });
  const opened = new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });
  const closed = new Promise((resolve) => ws.addEventListener("close", (event) => resolve(event.code)));
  return {
    opened,
    closed,
    send: (message) => ws.send(JSON.stringify(message)),
    next(type, match = () => true, timeoutMs = 3000) {
      const test = (m) => m.t === type && match(m);
      const queued = inbox.findIndex(test);
      if (queued >= 0) return Promise.resolve(inbox.splice(queued, 1)[0]);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`sem mensagem "${type}"`)), timeoutMs);
        waiters.push({ match: test, resolve: (m) => (clearTimeout(timer), resolve(m)) });
      });
    },
    close: () => ws.close(),
  };
}

async function login(password = PASSWORD, ip = "10.0.0.1") {
  return fetch(`${httpUrl}/adm/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": ip },
    body: JSON.stringify({ password }),
  });
}

async function adminCookie() {
  const response = await login();
  assert.equal(response.status, 200);
  return response.headers.get("set-cookie").split(";")[0];
}

async function createRoom(clientId, state) {
  const creator = connect(`${wsUrl}/sync?create=1&client=${clientId}&table=1`);
  const welcome = await creator.next("welcome");
  creator.send({ t: "snapshot", n: 0, state });
  await creator.next("sync");
  return { creator, welcome };
}

test("página e API respondem; sem sessão a API diz que não está logado", async () => {
  const page = await fetch(`${httpUrl}/adm`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type"), /text\/html/);
  assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal((await fetch(`${httpUrl}/adm/admin.js`)).status, 200);
  assert.deepEqual(await (await fetch(`${httpUrl}/adm/api/session`)).json(), { loggedIn: false, expiresAt: null });
});

test("senha certa cria sessão de 2h em cookie seguro", async () => {
  const response = await login();
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, new RegExp(`Max-Age=${ADMIN_LIMITS.sessionMs / 1000}`));
  const session = await (await fetch(`${httpUrl}/adm/api/session`, { headers: { Cookie: cookie.split(";")[0] } })).json();
  assert.equal(session.loggedIn, true);
  assert.equal(session.expiresAt, clock + ADMIN_LIMITS.sessionMs);
});

test("senha errada é recusada e bloqueia o IP depois de 5 tentativas", async () => {
  for (let i = 0; i < ADMIN_LIMITS.attemptsPerIp; i++) assert.equal((await login("errada", "10.9.9.9")).status, 401);
  // bloqueado mesmo com a senha certa
  assert.equal((await login(PASSWORD, "10.9.9.9")).status, 429);
  // outro IP segue entrando
  assert.equal((await login(PASSWORD, "10.9.9.8")).status, 200);
  // passada a janela, libera
  clock += ADMIN_LIMITS.attemptWindowMs + 1000;
  assert.equal((await login(PASSWORD, "10.9.9.9")).status, 200);
});

test("WebSocket do painel sem sessão é recusado", async () => {
  const conn = connect(`${wsUrl}/adm/ws`);
  await assert.rejects(conn.opened);
});

test("painel vê as salas em tempo real e exclui; os aparelhos veem que foi o administrador e a mesa não recria", async () => {
  const cookie = await adminCookie();
  const panel = connect(`${wsUrl}/adm/ws`, { headers: { Cookie: cookie } });
  await panel.next("session");
  await panel.next("rooms");

  const state = {
    players: [
      { id: "p1", name: "Ana", life: 40, poison: 0 },
      { id: "p2", name: "Bia", life: 33, poison: 2 },
    ],
    turnNumber: 3,
    currentTurnPlayerId: "p2",
  };
  const { creator: table, welcome } = await createRoom("adm-table", state);
  const phone = connect(`${wsUrl}/sync?code=${welcome.code}&client=adm-phone`);
  await phone.next("welcome");
  phone.send({ t: "hello", playerId: "p2" });

  const seen = await panel.next("rooms", (m) =>
    m.rooms.some((room) => room.code === welcome.code && room.players.some((p) => p.id === "p2" && p.connected === 1))
  );
  const room = seen.rooms.find((r) => r.code === welcome.code);
  assert.equal(room.tableOnline, true);
  assert.equal(room.devices, 2);
  assert.equal(room.turnNumber, 3);
  assert.deepEqual(
    room.players.map((p) => [p.name, p.life, p.poison]),
    [
      ["Ana", 40, 0],
      ["Bia", 33, 2],
    ]
  );
  assert.equal("token" in room, false);

  panel.send({ t: "delete", code: welcome.code });
  assert.equal((await panel.next("deleted")).ok, true);
  assert.deepEqual(await table.next("closed"), { t: "closed", by: "admin" });
  assert.deepEqual(await phone.next("closed"), { t: "closed", by: "admin" });
  assert.equal(await table.closed, 4000);
  assert.equal(await phone.closed, 4000);

  // a mesa volta com o token (como faria depois de um restart): não recria, recebe "encerrada pelo administrador"
  const again = connect(`${wsUrl}/sync?code=${welcome.code}&client=adm-table&table=1&token=${welcome.token}`);
  assert.deepEqual(await again.next("closed"), { t: "closed", by: "admin" });
  assert.equal(await again.closed, 4000);
  const after = await panel.next("rooms", (m) => !m.rooms.some((r) => r.code === welcome.code));
  assert.ok(after);
  panel.close();
});

test("sessão vencida derruba o painel e o login volta a ser pedido", async () => {
  const cookie = await adminCookie();
  const panel = connect(`${wsUrl}/adm/ws`, { headers: { Cookie: cookie } });
  await panel.next("session");
  clock += ADMIN_LIMITS.sessionMs + 1000;
  panel.send({ t: "refresh" });
  assert.equal(await panel.closed, 4401);
  const session = await (await fetch(`${httpUrl}/adm/api/session`, { headers: { Cookie: cookie } })).json();
  assert.equal(session.loggedIn, false);
});

test("sem ADMIN_TOKEN o painel fica desligado", async () => {
  const { server: off } = createSyncServer({ adminPassword: "" });
  await new Promise((resolve) => off.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${off.address().port}`;
  assert.equal((await fetch(`${url}/adm`)).status, 503);
  assert.equal(
    (await fetch(`${url}/adm/api/login`, { method: "POST", body: JSON.stringify({ password: "" }) })).status,
    503
  );
  await new Promise((resolve) => off.close(resolve));
});
