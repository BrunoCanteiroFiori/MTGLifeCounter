// Painel de administração das salas (página servida pelo servidor das salas em /adm).
// Nomes de jogadores vêm dos aparelhos: tudo entra na página como texto (textContent), nunca como HTML.
"use strict";

const $ = (id) => document.getElementById(id);
const loginSection = $("login");
const panelSection = $("panel");

let socket = null;
let expiresAt = null;
let clockOffset = 0;
let rooms = [];
let reconnectTimer = null;

function show(section) {
  loginSection.classList.toggle("hidden", section !== "login");
  panelSection.classList.toggle("hidden", section !== "panel");
  if (section === "login") setTimeout(() => $("password").focus(), 0);
}

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) if (child) node.append(child);
  return node;
}

function ago(time) {
  if (!time) return "—";
  const seconds = Math.max(0, Math.round((Date.now() + clockOffset - time) / 1000));
  if (seconds < 60) return `há ${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `há ${minutes} min`;
  return `há ${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
}

function clock(time) {
  return new Date(time - clockOffset).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function setStatus(state, text) {
  $("status-dot").className = `dot ${state}`;
  $("status").textContent = text;
}

function renderSession() {
  if (!expiresAt) return ($("session").textContent = "");
  const minutes = Math.max(0, Math.round((expiresAt - (Date.now() + clockOffset)) / 60000));
  $("session").textContent = `Sessão: ${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")} restantes`;
}

function renderRooms() {
  $("count").textContent = `(${rooms.length})`;
  $("no-rooms").classList.toggle("hidden", rooms.length > 0);
  const list = $("rooms");
  list.replaceChildren(
    ...rooms.map((room) => {
      const remove = el("button", { class: "danger", type: "button", text: "Excluir" });
      remove.addEventListener("click", () => deleteRoom(room.code, remove));

      const badges = el("div", { class: "meta" }, [
        el("span", { class: `badge ${room.tableOnline ? "on" : ""}`, text: room.tableOnline ? "Mesa online" : "Mesa offline" }),
        el("span", { class: "badge", text: `${room.devices} aparelho${room.devices === 1 ? "" : "s"}` }),
        room.unseated ? el("span", { class: "badge", text: `${room.unseated} sem lugar` }) : null,
      ]);

      const meta = el("div", { class: "meta" }, [
        el("span", { text: `Criada às ${clock(room.createdAt)} (${ago(room.createdAt)})` }),
        el("span", { text: `Última atividade ${ago(room.lastActivity)}` }),
        room.turnNumber ? el("span", { text: `Turno ${room.turnNumber}` }) : null,
        el("span", { text: `${room.actions} ações` }),
        room.devices === 0 && room.emptySince ? el("span", { text: `Vazia ${ago(room.emptySince)}` }) : null,
      ]);

      const rows = room.players.map((player) =>
        el("tr", { class: player.id === room.currentTurnPlayerId ? "turn" : "" }, [
          el("td", { text: player.name || "(sem nome)" }),
          el("td", { class: "num", text: player.life === null ? "—" : String(player.life) }),
          el("td", { class: "num", text: player.poison ? String(player.poison) : "" }),
          el("td", { text: player.connected ? "📱 conectado" : "" }),
        ])
      );
      const players = room.players.length
        ? el("table", {}, [
            el("thead", {}, [
              el("tr", {}, [
                el("th", { text: "Jogador" }),
                el("th", { class: "num", text: "Vida" }),
                el("th", { class: "num", text: "Veneno" }),
                el("th", { text: "Celular" }),
              ]),
            ]),
            el("tbody", {}, rows),
          ])
        : el("p", { class: "muted", text: "Sala ainda sem partida (aguardando o estado do jogo)." });

      return el("article", { class: "room" }, [
        el("div", { class: "room-head" }, [el("span", { class: "code", text: room.code }), remove]),
        badges,
        meta,
        players,
      ]);
    })
  );
}

function deleteRoom(code, button) {
  const ok = window.confirm(
    `Excluir a sala ${code}?\n\nTodos os aparelhos saem da sala e veem "Sala encerrada pelo administrador". Não dá pra desfazer.`
  );
  if (!ok || !socket || socket.readyState !== WebSocket.OPEN) return;
  button.disabled = true;
  socket.send(JSON.stringify({ t: "delete", code }));
}

function connect() {
  clearTimeout(reconnectTimer);
  setStatus("", "Conectando…");
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  socket = new WebSocket(`${protocol}//${location.host}/adm/ws`);
  socket.addEventListener("open", () => setStatus("on", "Ao vivo"));
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.t === "session") expiresAt = message.expiresAt;
    else if (message.t === "rooms") {
      clockOffset = message.now - Date.now();
      rooms = message.rooms;
      renderRooms();
    } else if (message.t === "deleted" && !message.ok) {
      window.alert(`A sala ${message.code} já não existia.`);
    }
    renderSession();
  });
  socket.addEventListener("close", async (event) => {
    socket = null;
    // sessão vencida ou recusada: volta pro login
    if (event.code === 4401 || !(await checkSession())) return;
    setStatus("off", "Sem conexão, tentando de novo…");
    reconnectTimer = setTimeout(connect, 3000);
  });
}

async function checkSession() {
  try {
    const response = await fetch("/adm/api/session", { cache: "no-store" });
    const body = await response.json();
    if (body.loggedIn) return true;
  } catch {
    return true; // sem rede: tenta reconectar sem jogar pro login
  }
  expiresAt = null;
  show("login");
  return false;
}

$("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = $("login-error");
  error.textContent = "";
  const button = event.submitter;
  if (button) button.disabled = true;
  try {
    const response = await fetch("/adm/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: $("password").value }),
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok) {
      $("password").value = "";
      expiresAt = body.expiresAt;
      show("panel");
      connect();
    } else if (response.status === 429) {
      error.textContent = `Muitas tentativas erradas. Tente de novo em ${Math.ceil((body.retryAfter ?? 900) / 60)} min.`;
    } else if (response.status === 401) {
      error.textContent = `Senha errada. ${body.attemptsLeft ?? 0} tentativa(s) antes do bloqueio.`;
    } else {
      error.textContent = "Não deu pra entrar agora. Tente de novo.";
    }
  } catch {
    error.textContent = "Sem conexão com o servidor.";
  } finally {
    if (button) button.disabled = false;
  }
});

$("logout").addEventListener("click", async () => {
  await fetch("/adm/api/logout", { method: "POST" }).catch(() => {});
  socket?.close();
  expiresAt = null;
  show("login");
});

// os "há X min" andam sozinhos entre uma atualização e outra
setInterval(() => {
  if (panelSection.classList.contains("hidden")) return;
  renderRooms();
  renderSession();
}, 15000);

checkSession().then((loggedIn) => {
  if (!loggedIn) return;
  show("panel");
  connect();
});
