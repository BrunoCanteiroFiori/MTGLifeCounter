// Testes do histórico de ações por turno: node --test tests/
// Importa o .ts direto: o Node 22.18+ tira os tipos sozinho.
import assert from "node:assert/strict";
import { test } from "node:test";

import { appendHistoryEntry, describeChange, groupHistoryByTurn, recordHistory } from "../src/utils/history.ts";

const OPTIONS = { mergeWindowMs: 4000, maxEntries: 300 };
const EMPTY_MANA = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

function player(id, overrides = {}) {
  return { id, name: id.toUpperCase(), life: 40, color: "#fff", commanderDamage: {}, poison: 0, mana: { ...EMPTY_MANA }, customCounters: [], ...overrides };
}

function game(overrides = {}) {
  return {
    config: { playerCount: 2, initialLife: 40, landReminderEnabled: false },
    players: [player("a"), player("b")],
    firstPlayerId: "a",
    currentTurnPlayerId: "a",
    turnStartedAt: 1000,
    turnNumber: 1,
    landPlayed: false,
    history: [],
    ...overrides,
  };
}

function withPlayer(state, id, changes) {
  return { ...state, players: state.players.map((p) => (p.id === id ? { ...p, ...changes } : p)) };
}

test("mudança de vida vira linha com o turno de quando aconteceu", () => {
  const before = game();
  const after = recordHistory(before, withPlayer(before, "b", { life: 37 }), { type: "ADJUST_LIFE", playerId: "b", delta: -3 }, 5000, OPTIONS);
  assert.equal(after.history.length, 1);
  const [entry] = after.history;
  assert.equal(entry.kind, "life");
  assert.equal(entry.playerId, "b");
  assert.equal(entry.delta, -3);
  assert.equal(entry.value, 37);
  assert.equal(entry.turnNumber, 1);
  assert.equal(entry.turnPlayerId, "a");
  assert.equal(entry.turnStartedAt, 1000);
  assert.equal(entry.origin, "table");
});

test("toques seguidos somam numa linha só; +1 e −1 se anulam e a linha some", () => {
  let state = game();
  for (let i = 1; i <= 5; i++) {
    const next = withPlayer(state, "a", { life: 40 - i });
    state = recordHistory(state, next, { type: "ADJUST_LIFE", playerId: "a", delta: -1 }, 2000 + i * 500, OPTIONS);
  }
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].delta, -5);
  assert.equal(state.history[0].value, 35);

  const back = recordHistory(state, withPlayer(state, "a", { life: 40 }), { type: "ADJUST_LIFE", playerId: "a", delta: 5 }, 5000, OPTIONS);
  assert.equal(back.history.length, 0);
});

test("passado o tempo de junção, a mesma mudança vira linha nova", () => {
  let state = game();
  state = recordHistory(state, withPlayer(state, "a", { life: 39 }), { type: "ADJUST_LIFE", playerId: "a", delta: -1 }, 2000, OPTIONS);
  state = recordHistory(state, withPlayer(state, "a", { life: 38 }), { type: "ADJUST_LIFE", playerId: "a", delta: -1 }, 2000 + 4001, OPTIONS);
  assert.deepEqual(state.history.map((entry) => entry.delta), [-1, -1]);
  assert.deepEqual(state.history.map((entry) => entry.id), [1, 2]);
});

test("mesa e celular não se misturam na mesma linha", () => {
  let state = game();
  state = recordHistory(state, withPlayer(state, "a", { poison: 1 }), { type: "ADJUST_POISON", playerId: "a", delta: 1 }, 2000, OPTIONS);
  state = recordHistory(state, withPlayer(state, "a", { poison: 2 }), { type: "ADJUST_POISON", playerId: "a", delta: 1, fromPhone: true }, 2100, OPTIONS);
  assert.deepEqual(state.history.map((entry) => entry.origin), ["table", "phone"]);
});

test("registra o que mudou de verdade: veneno já em 0 não gera linha", () => {
  const before = game();
  const after = recordHistory(before, { ...before }, { type: "ADJUST_POISON", playerId: "a", delta: -1 }, 2000, OPTIONS);
  assert.equal(after.history.length, 0);
});

test("dano de commander guarda o commander de origem e o total recebido dele", () => {
  const before = withPlayer(game(), "a", { commanderDamage: { b: 4 } });
  const after = withPlayer(before, "a", { life: 37, commanderDamage: { b: 7 } });
  const change = describeChange(before, after, { type: "ADJUST_COMMANDER_DAMAGE", playerId: "a", sourceId: "b", delta: 3 });
  assert.deepEqual(change, { playerId: "a", kind: "commanderDamage", delta: 3, value: 7, target: "b" });
});

test("contadores: criar, mexer e remover guardam o nome do contador", () => {
  const counter = { id: "c1", label: "Experiência", value: 0 };
  const created = describeChange(game(), withPlayer(game(), "a", { customCounters: [counter] }), { type: "ADD_CUSTOM_COUNTER", playerId: "a", label: "Experiência" });
  assert.equal(created.kind, "counterAdded");
  assert.equal(created.label, "Experiência");

  const before = withPlayer(game(), "a", { customCounters: [{ ...counter, value: 2 }] });
  const removed = describeChange(before, withPlayer(before, "a", { customCounters: [] }), { type: "REMOVE_CUSTOM_COUNTER", playerId: "a", counterId: "c1" });
  assert.equal(removed.kind, "counterRemoved");
  assert.equal(removed.label, "Experiência");
  assert.equal(removed.value, 2);
});

test("land do turno entra no nome de quem está com a vez", () => {
  const before = game({ currentTurnPlayerId: "b" });
  const change = describeChange(before, { ...before, landPlayed: true }, { type: "MARK_LAND_PLAYED" });
  assert.equal(change.kind, "landPlayed");
  assert.equal(change.playerId, "b");
});

test("ações de config (cor, novo jogo, passar turno) não entram no histórico", () => {
  const before = game();
  assert.equal(describeChange(before, withPlayer(before, "a", { color: "#000" }), { type: "SET_PLAYER_COLOR", playerId: "a", color: "#000" }), null);
  assert.equal(describeChange(before, { ...before, currentTurnPlayerId: "b" }, { type: "ADVANCE_TURN" }), null);
});

test("guarda no máximo maxEntries linhas, tirando as mais antigas", () => {
  let history = [];
  for (let i = 0; i < 5; i++) {
    history = appendHistoryEntry(
      history,
      { playerId: i % 2 ? "a" : "b", kind: "life", delta: -1, value: 39 },
      { createdAt: i * 10_000, updatedAt: i * 10_000, turnNumber: 1, turnPlayerId: "a", turnStartedAt: 0, origin: "table" },
      { mergeWindowMs: 4000, maxEntries: 3 }
    );
  }
  assert.deepEqual(history.map((entry) => entry.id), [3, 4, 5]);
});

test("agrupa por turno (cada vez de um jogador), do mais recente pro mais antigo", () => {
  const entry = (id, turnNumber, turnPlayerId, turnStartedAt) => ({
    id, createdAt: id, updatedAt: id, turnNumber, turnPlayerId, turnStartedAt, playerId: "a", kind: "life", delta: -1, value: 39, origin: "table",
  });
  const groups = groupHistoryByTurn([
    entry(1, 0, null, null),
    entry(2, 1, "a", 100),
    entry(3, 1, "a", 100),
    entry(4, 1, "b", 200),
    entry(5, 2, "a", 300),
  ]);
  assert.deepEqual(groups.map((group) => [group.turnNumber, group.turnPlayerId]), [[2, "a"], [1, "b"], [1, "a"], [0, null]]);
  assert.deepEqual(groups[2].entries.map((item) => item.id), [3, 2]);
});
