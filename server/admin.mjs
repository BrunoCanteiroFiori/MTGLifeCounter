// Painel de administração das salas, em /adm (mesmo servidor das salas, que é quem as tem em memória).
//
// Login só com a senha guardada em ADMIN_TOKEN (secret do GitHub; o deploy grava no .env do servidor e o compose passa
// só pra este container). Sem ADMIN_TOKEN o painel fica desligado (/adm responde 503).
//
//   GET  /adm                 página do painel (server/admin/index.html)
//   GET  /adm/admin.js        script da página
//   GET  /adm/api/session     { loggedIn, expiresAt }
//   POST /adm/api/login       { password } -> cookie de sessão (2h, HttpOnly, Secure, SameSite=Strict)
//   POST /adm/api/logout
//   WS   /adm/ws              salas em tempo real ({ t: "rooms" }) e exclusão ({ t: "delete", code })
//
// Sessão de 2h contadas do login (não renova sozinha); deploy ou restart do servidor desloga (sessões em memória).
// Força bruta: 5 senhas erradas por IP em 15 min bloqueiam esse IP; 20 no total bloqueiam o login por 15 min.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";

import { acceptWebSocket, WsConnection } from "./sync-server.mjs";

export const ADMIN_LIMITS = {
  sessionMs: 2 * 60 * 60 * 1000,
  attemptWindowMs: 15 * 60 * 1000,
  attemptsPerIp: 5,
  attemptsTotal: 20,
  /** junta várias mudanças seguidas num envio só pro painel */
  pushDelayMs: 250,
  /** envio periódico mesmo sem mudança (e pede fotos novas às salas com ações pendentes) */
  tickMs: 2000,
  maxBodyBytes: 4096,
};

const COOKIE = "mtg_adm";
const PREFIX = "/adm";
const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; " +
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

const digest = (text) => createHash("sha256").update(String(text), "utf8").digest();

function readAsset(name) {
  try {
    return readFileSync(new URL(`./admin/${name}`, import.meta.url));
  } catch {
    return null;
  }
}

function parseCookies(header) {
  const cookies = {};
  for (const part of String(header ?? "").split(";")) {
    const index = part.indexOf("=");
    if (index > 0) cookies[part.slice(0, index).trim()] = part.slice(index + 1).trim();
  }
  return cookies;
}

/** IP de quem pediu: o primeiro do X-Forwarded-For (o nginx do app repassa), senão o da conexão. */
function clientIp(request) {
  const forwarded = String(request.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
  return forwarded || request.socket.remoteAddress || "?";
}

/** Pedido do próprio site (o navegador sempre manda Origin em POST e WebSocket; sem Origin não é navegador). */
function sameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}

export function createAdmin({ hub, password, connections, now = () => Date.now() }) {
  const enabled = typeof password === "string" && password.length > 0;
  const passwordDigest = enabled ? digest(password) : null;
  const assets = { html: readAsset("index.html"), js: readAsset("admin.js") };
  /** sessão -> expira em */
  const sessions = new Map();
  /** tentativas erradas: por IP e no total (horários) */
  const failures = new Map();
  let failuresTotal = [];
  /** painéis abertos: conexão -> sessão */
  const viewers = new Map();
  let pushTimer = null;

  const recent = (times) => times.filter((time) => now() - time < ADMIN_LIMITS.attemptWindowMs);

  function sessionOf(request) {
    const id = parseCookies(request.headers.cookie)[COOKIE];
    if (!id) return null;
    const expiresAt = sessions.get(id);
    if (!expiresAt) return null;
    if (expiresAt <= now()) {
      sessions.delete(id);
      return null;
    }
    return { id, expiresAt };
  }

  function send(response, status, body, headers = {}) {
    const isJson = typeof body === "object" && !Buffer.isBuffer(body);
    response.writeHead(status, {
      ...SECURITY_HEADERS,
      "Content-Type": isJson ? "application/json; charset=utf-8" : "text/plain; charset=utf-8",
      ...headers,
    });
    response.end(isJson ? JSON.stringify(body) : body);
  }

  function readBody(request) {
    return new Promise((resolve) => {
      let size = 0;
      const chunks = [];
      request.on("data", (chunk) => {
        size += chunk.length;
        if (size > ADMIN_LIMITS.maxBodyBytes) {
          request.destroy();
          resolve(null);
        } else chunks.push(chunk);
      });
      request.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        } catch {
          resolve(null);
        }
      });
      request.on("error", () => resolve(null));
    });
  }

  async function login(request, response) {
    if (!sameOrigin(request)) return send(response, 403, { error: "origin" });
    const ip = clientIp(request);
    const byIp = recent(failures.get(ip) ?? []);
    failuresTotal = recent(failuresTotal);
    if (byIp.length >= ADMIN_LIMITS.attemptsPerIp || failuresTotal.length >= ADMIN_LIMITS.attemptsTotal) {
      const oldest = Math.min(...(byIp.length >= ADMIN_LIMITS.attemptsPerIp ? byIp : failuresTotal));
      const retryAfter = Math.max(1, Math.ceil((oldest + ADMIN_LIMITS.attemptWindowMs - now()) / 1000));
      return send(response, 429, { error: "too-many-attempts", retryAfter }, { "Retry-After": String(retryAfter) });
    }
    const body = await readBody(request);
    const given = typeof body?.password === "string" ? body.password : "";
    if (!given || !timingSafeEqual(digest(given), passwordDigest)) {
      failures.set(ip, [...byIp, now()]);
      failuresTotal.push(now());
      const left = ADMIN_LIMITS.attemptsPerIp - byIp.length - 1;
      return send(response, 401, { error: "wrong-password", attemptsLeft: Math.max(0, left) });
    }
    failures.delete(ip);
    const id = randomBytes(32).toString("base64url");
    const expiresAt = now() + ADMIN_LIMITS.sessionMs;
    sessions.set(id, expiresAt);
    const maxAge = Math.floor(ADMIN_LIMITS.sessionMs / 1000);
    send(response, 200, { loggedIn: true, expiresAt }, {
      "Set-Cookie": `${COOKIE}=${id}; Path=${PREFIX}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`,
    });
  }

  function logout(request, response) {
    if (!sameOrigin(request)) return send(response, 403, { error: "origin" });
    const session = sessionOf(request);
    if (session) endSession(session.id);
    send(response, 200, { loggedIn: false }, {
      "Set-Cookie": `${COOKIE}=; Path=${PREFIX}; Max-Age=0; HttpOnly; Secure; SameSite=Strict`,
    });
  }

  function endSession(id) {
    sessions.delete(id);
    for (const [conn, session] of viewers) if (session === id) conn.close(4401);
  }

  function roomsMessage() {
    return JSON.stringify({ t: "rooms", now: now(), rooms: hub.summary() });
  }

  function pushNow() {
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = null;
    if (viewers.size === 0) return;
    const text = roomsMessage();
    for (const conn of viewers.keys()) conn.sendRaw(text);
  }

  function schedulePush() {
    if (viewers.size === 0 || pushTimer) return;
    pushTimer = setTimeout(pushNow, ADMIN_LIMITS.pushDelayMs);
    pushTimer.unref?.();
  }

  const unsubscribe = hub.onChange(schedulePush);
  const ticker = setInterval(() => {
    if (viewers.size === 0) return;
    // sessão vencida: o painel volta pro login
    for (const [conn, session] of viewers) if (!sessions.has(session) || sessions.get(session) <= now()) conn.close(4401);
    hub.refreshSnapshots();
    pushNow();
  }, ADMIN_LIMITS.tickMs);
  ticker.unref();

  return {
    handles: (pathname) => pathname === PREFIX || pathname.startsWith(`${PREFIX}/`),

    async request(request, response, url) {
      const path = url.pathname;
      if (!enabled) return send(response, 503, "Painel de administração desligado: configure ADMIN_TOKEN no servidor.");
      if (request.method === "GET" && (path === PREFIX || path === `${PREFIX}/`)) {
        if (!assets.html) return send(response, 500, "Página do painel não encontrada no servidor.");
        return send(response, 200, assets.html, { "Content-Type": "text/html; charset=utf-8" });
      }
      if (request.method === "GET" && path === `${PREFIX}/admin.js`) {
        if (!assets.js) return send(response, 404, "Não encontrado.");
        return send(response, 200, assets.js, { "Content-Type": "text/javascript; charset=utf-8" });
      }
      if (request.method === "GET" && path === `${PREFIX}/api/session`) {
        const session = sessionOf(request);
        return send(response, 200, { loggedIn: Boolean(session), expiresAt: session?.expiresAt ?? null });
      }
      if (request.method === "POST" && path === `${PREFIX}/api/login`) return login(request, response);
      if (request.method === "POST" && path === `${PREFIX}/api/logout`) return logout(request, response);
      send(response, 404, "Não encontrado.");
    },

    upgrade(request, socket, head, url) {
      const session = enabled && url.pathname === `${PREFIX}/ws` && sameOrigin(request) ? sessionOf(request) : null;
      if (!session) {
        socket.end("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
        return;
      }
      acceptWebSocket(request, socket);
      const conn = new WsConnection(
        socket,
        (message) => {
          if (!sessions.has(session.id) || sessions.get(session.id) <= now()) return conn.close(4401);
          if (message.t === "delete" && typeof message.code === "string") {
            const ok = hub.deleteRoom(message.code.toUpperCase());
            conn.send({ t: "deleted", code: message.code, ok });
            pushNow();
          } else if (message.t === "refresh") conn.sendRaw(roomsMessage());
        },
        () => {
          connections.delete(conn);
          viewers.delete(conn);
        }
      );
      connections.add(conn);
      viewers.set(conn, session.id);
      conn.send({ t: "session", expiresAt: session.expiresAt });
      conn.sendRaw(roomsMessage());
      if (head?.length) conn.receive(head);
    },

    /** Limpa sessões e contagens de tentativas vencidas. */
    sweep() {
      const time = now();
      for (const [id, expiresAt] of sessions) if (expiresAt <= time) endSession(id);
      for (const [ip, times] of failures) {
        const kept = recent(times);
        if (kept.length) failures.set(ip, kept);
        else failures.delete(ip);
      }
    },

    stop() {
      clearInterval(ticker);
      if (pushTimer) clearTimeout(pushTimer);
      unsubscribe();
    },
  };
}
