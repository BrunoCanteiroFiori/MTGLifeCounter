// Formatos da mesa: ordem horária, rotação de cada assento e posição do botão de busca.
// Importa o .ts direto (o Node 22.18+ tira os tipos sozinho): node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  SEAT_LAYOUTS,
  clockwiseSeatIndexes,
  keepClockwiseOrder,
  resolveSeatGrid,
  searchFabLeft,
  seatRotations,
} from "../src/utils/seatLayout.ts";

test("sem escolha vale o formato de sempre de cada nº de jogadores", () => {
  assert.deepEqual(resolveSeatGrid(4), { kind: "rows", rows: [2, 2] });
  assert.deepEqual(resolveSeatGrid(3), { kind: "columns", columns: [[0], [1, 2]] });
  assert.deepEqual(resolveSeatGrid(6, null), { kind: "columns", columns: [[0], [1, 5], [2, 4], [3]] });
});

test("formato que não existe pro nº de jogadores cai no padrão", () => {
  assert.deepEqual(resolveSeatGrid(1, "head"), { kind: "rows", rows: [1] });
  assert.deepEqual(resolveSeatGrid(4, "nope"), resolveSeatGrid(4));
});

test("ordem horária do formato padrão continua a mesma de antes", () => {
  assert.deepEqual(clockwiseSeatIndexes(resolveSeatGrid(4)), [0, 1, 3, 2]);
  assert.deepEqual(clockwiseSeatIndexes(resolveSeatGrid(8)), [0, 1, 2, 3, 7, 6, 5, 4]);
  assert.deepEqual(clockwiseSeatIndexes(resolveSeatGrid(5)), [0, 1, 2, 3, 4]);
  assert.deepEqual(clockwiseSeatIndexes(resolveSeatGrid(6)), [0, 1, 2, 3, 4, 5]);
});

test("ordem horária dos formatos novos anda pelo perímetro da mesa", () => {
  assert.deepEqual(clockwiseSeatIndexes(resolveSeatGrid(4, "head")), [0, 1, 2, 3]);
  assert.deepEqual(clockwiseSeatIndexes(resolveSeatGrid(3, "sides")), [0, 2, 1]);
  assert.deepEqual(clockwiseSeatIndexes(resolveSeatGrid(6, "sides")), [0, 1, 2, 5, 4, 3]);
  assert.deepEqual(clockwiseSeatIndexes(resolveSeatGrid(8, "head")), [0, 1, 2, 3, 4, 5, 6, 7]);
});

test("todo formato tem cada assento uma vez só e os dois formatos existem de 2 a 8", () => {
  for (const [count, layouts] of Object.entries(SEAT_LAYOUTS)) {
    assert.deepEqual(layouts.map((layout) => layout.id).sort(), ["head", "sides"]);
    for (const layout of layouts) {
      const order = clockwiseSeatIndexes(layout.grid);
      assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: Number(count) }, (_, i) => i), `${count} ${layout.id}`);
    }
  }
});

test("cabeceiras giram de lado, linha de cima de cabeça pra baixo", () => {
  assert.deepEqual(seatRotations(4, resolveSeatGrid(4, "head")), [90, 180, 270, 0]);
  assert.deepEqual(seatRotations(4, resolveSeatGrid(4, "sides")), [180, 180, 0, 0]);
  assert.deepEqual(seatRotations(2, resolveSeatGrid(2, "head")), [90, 270]);
});

test("botão de busca fica no encontro de colunas", () => {
  assert.equal(searchFabLeft(resolveSeatGrid(4)), 0.5);
  assert.equal(searchFabLeft(resolveSeatGrid(4, "head")), 2 / 3);
  assert.equal(searchFabLeft(resolveSeatGrid(5)), 2 / 3);
});

test("trocar o formato mantém a ordem horária de quem está sentado", () => {
  const sides = resolveSeatGrid(4, "sides");
  const head = resolveSeatGrid(4, "head");
  // dois lados: A, B em cima; C, D embaixo -> volta horária A, B, D, C
  const moved = keepClockwiseOrder(["A", "B", "C", "D"], sides, head);
  assert.deepEqual(clockwiseSeatIndexes(head).map((index) => moved[index]), ["A", "B", "D", "C"]);
  assert.deepEqual(keepClockwiseOrder(moved, head, sides), ["A", "B", "C", "D"]);
});

test("formato com outro nº de assentos não mexe na lista", () => {
  const list = ["A", "B", "C"];
  assert.equal(keepClockwiseOrder(list, resolveSeatGrid(4), resolveSeatGrid(4, "head")), list);
});
