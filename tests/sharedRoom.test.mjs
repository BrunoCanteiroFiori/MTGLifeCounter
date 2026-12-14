// Testes da sala (cada aparelho aplica a sequência de ações do servidor): node --test tests/
// Importa o .ts direto: o Node 22.18+ tira os tipos sozinho. O reducer e a checagem de permissão são de mentira aqui:
// o que se testa é a ordem, o horário do servidor e o "todo mundo chega no mesmo estado".
import assert from "node:assert/strict";
import { test } from "node:test";

import { TABLE_SEAT, applySharedOp, nextOpStep, replaySharedOps } from "../src/utils/sharedRoom.ts";

/** Reducer mínimo: soma vida e registra o horário que recebeu (no app real, cronômetro/histórico usam esse horário). */
function reduce(state, action) {
  if (action.type !== "ADJUST_LIFE") return state;
  return {
    ...state,
    players: state.players.map((p) => (p.id === action.playerId ? { ...p, life: p.life + action.delta } : p)),
    log: [...state.log, { at: action.at, fromPhone: action.fromPhone }],
  };
}

/** Só mexe no próprio painel. */
const canApply = (action, seat) => action.playerId === seat;

const start = { n: 0, state: { players: [{ id: "a", life: 40 }, { id: "b", life: 40 }], log: [] } };

function op(n, playerId, delta, extra = {}) {
  return { t: "op", n, clientId: `phone-${playerId}`, playerId, seq: n, at: 1000 + n, action: { type: "ADJUST_LIFE", playerId, delta }, ...extra };
}

test("aplica com o horário do servidor e marca como vinda do celular", () => {
  const next = applySharedOp(start.state, op(1, "a", -3, { action: { type: "ADJUST_LIFE", playerId: "a", delta: -3, at: 1 } }), reduce, canApply);
  assert.equal(next.players[0].life, 37);
  // o horário mandado pelo celular não vale: todo mundo usa o do servidor
  assert.deepEqual(next.log, [{ at: 1001, fromPhone: true }]);
});

test("ação sobre o painel de outro é pulada (por todos os celulares)", () => {
  const forged = { ...op(1, "a", -10), action: { type: "ADJUST_LIFE", playerId: "b", delta: -10 } };
  assert.equal(applySharedOp(start.state, forged, reduce, canApply), start.state);
});

test("dois celulares com a mesma sequência chegam no mesmo estado, mesmo um entrando depois pela foto", () => {
  const ops = [op(1, "a", -1), op(2, "b", -2), op(3, "a", 5), op(4, "b", -4)];
  const phoneOne = replaySharedOps(start, ops, reduce, canApply);

  // o outro celular entrou depois: foto na ação 2 + as ações 3 e 4
  const snapshot = replaySharedOps(start, ops.slice(0, 2), reduce, canApply);
  const phoneTwo = replaySharedOps(snapshot, ops, reduce, canApply);

  assert.equal(phoneOne.n, 4);
  assert.deepEqual(phoneOne, phoneTwo);
  assert.deepEqual(phoneOne.state.players.map((p) => p.life), [44, 34]);
});

test("ordem: próxima aplica, repetida pula, buraco pede tudo de novo", () => {
  const base = { n: 5, state: start.state };
  assert.equal(nextOpStep(base, op(6, "a", 1)), "apply");
  assert.equal(nextOpStep(base, op(5, "a", 1)), "skip");
  assert.equal(nextOpStep(base, op(3, "a", 1)), "skip");
  assert.equal(nextOpStep(base, op(8, "a", 1)), "gap");
});

test("ação da tela de mesa entra sem a marca de celular", () => {
  const tableCanApply = (action, seat) => seat === TABLE_SEAT || action.playerId === seat;
  const next = applySharedOp(start.state, op(1, TABLE_SEAT, -2, { action: { type: "ADJUST_LIFE", playerId: "b", delta: -2 } }), reduce, tableCanApply);
  assert.equal(next.players[1].life, 38);
  assert.deepEqual(next.log, [{ at: 1001, fromPhone: false }]);
});
