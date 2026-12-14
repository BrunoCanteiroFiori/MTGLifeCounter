// Sorteio do 1º jogador: todo aparelho da sala roda a mesma animação a partir do mesmo sorteio.
// Importa o .ts direto (o Node 22.18+ tira os tipos sozinho): node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import { newSpinId, spinFrames, spinWinnerIndex } from "../src/utils/firstPlayerSpin.ts";

const DELAYS = [80, 90, 100, 110, 120, 140];
const spin = { id: "abc-123", candidateIds: ["a", "b", "c", "d"] };

test("mesma sequência em todo aparelho (semente = id do sorteio)", () => {
  assert.deepEqual(spinFrames(spin, "c", DELAYS), spinFrames({ ...spin }, "c", DELAYS));
});

test("sorteios diferentes dão sequências diferentes", () => {
  const ids = (frames) => frames.map((frame) => frame.playerId).join();
  assert.notEqual(ids(spinFrames(spin, "c", DELAYS)), ids(spinFrames({ ...spin, id: "outro" }, "c", DELAYS)));
});

test("termina no sorteado, com os intervalos na ordem e só candidatos no caminho", () => {
  const frames = spinFrames(spin, "b", DELAYS);
  assert.equal(frames.length, DELAYS.length + 1);
  assert.equal(frames.at(-1).playerId, "b");
  assert.deepEqual(frames.slice(0, -1).map((frame) => frame.delayMs), DELAYS);
  for (const frame of frames) assert.ok(spin.candidateIds.includes(frame.playerId));
});

test("não destaca o mesmo jogador duas vezes seguidas durante o giro", () => {
  const frames = spinFrames(spin, "a", DELAYS).slice(0, -1);
  for (let i = 1; i < frames.length; i++) assert.notEqual(frames[i].playerId, frames[i - 1].playerId);
});

test("um candidato só: a animação fica nele", () => {
  const frames = spinFrames({ id: "x", candidateIds: ["a"] }, "a", DELAYS);
  assert.ok(frames.every((frame) => frame.playerId === "a"));
});

test("sorteado sai do id do sorteio: o mesmo em todo aparelho, sempre um assento válido", () => {
  assert.equal(spinWinnerIndex("abc-123", 4), spinWinnerIndex("abc-123", 4));
  for (let count = 1; count <= 8; count++) {
    for (let i = 0; i < 50; i++) {
      const index = spinWinnerIndex(`id-${i}`, count);
      assert.ok(index >= 0 && index < count);
    }
  }
  assert.equal(spinWinnerIndex("x", 0), -1);
});

test("ids diferentes sorteiam assentos diferentes (não sai sempre o mesmo)", () => {
  const winners = new Set(Array.from({ length: 40 }, (_, i) => spinWinnerIndex(`sorteio-${i}`, 4)));
  assert.equal(winners.size, 4);
});

test("id novo do sorteio: curto e diferente a cada vez", () => {
  const first = newSpinId();
  assert.ok(first.length > 0 && first.length <= 40);
  assert.notEqual(first, newSpinId());
});
