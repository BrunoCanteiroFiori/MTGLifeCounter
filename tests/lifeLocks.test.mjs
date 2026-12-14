// Testes da trava de vida (mesa x celular): node --test tests/
// Importa o .ts direto: o Node 22.18+ tira os tipos sozinho.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  HOST_LOCK_OWNER,
  canEditLife,
  lifeLockOwner,
  lifeLocksToLocalClock,
  nextLifeLockExpiry,
  pruneLifeLocks,
  takeLifeLock,
} from "../src/utils/lifeLocks.ts";

const LOCK_MS = 2500;
const PHONE = "phone-abc123";
const OTHER_PHONE = "phone-xyz789";

test("sem trava qualquer lado pode mexer", () => {
  assert.equal(canEditLife({}, "p1", HOST_LOCK_OWNER, 1000), true);
  assert.equal(canEditLife({}, "p1", PHONE, 1000), true);
  assert.equal(lifeLockOwner({}, "p1", 1000), null);
});

test("quem começou segura a vez; o outro lado fica bloqueado até a trava vencer", () => {
  const locks = takeLifeLock({}, "p1", PHONE, 1000, LOCK_MS);
  assert.equal(canEditLife(locks, "p1", PHONE, 2000), true);
  assert.equal(canEditLife(locks, "p1", HOST_LOCK_OWNER, 2000), false);
  assert.equal(canEditLife(locks, "p1", OTHER_PHONE, 2000), false);
  // outro jogador não é afetado
  assert.equal(canEditLife(locks, "p2", HOST_LOCK_OWNER, 2000), true);
  // venceu: libera
  assert.equal(canEditLife(locks, "p1", HOST_LOCK_OWNER, 1000 + LOCK_MS), true);
});

test("cada mudança renova a trava (segurar o botão não solta no meio)", () => {
  let locks = takeLifeLock({}, "p1", HOST_LOCK_OWNER, 0, LOCK_MS);
  for (let t = 1000; t <= 5000; t += 1000) {
    assert.equal(canEditLife(locks, "p1", PHONE, t), false);
    locks = takeLifeLock(locks, "p1", HOST_LOCK_OWNER, t, LOCK_MS);
  }
  assert.equal(lifeLockOwner(locks, "p1", 5000 + LOCK_MS - 1), HOST_LOCK_OWNER);
  assert.equal(lifeLockOwner(locks, "p1", 5000 + LOCK_MS), null);
});

test("pruneLifeLocks tira só as vencidas e nextLifeLockExpiry aponta a próxima", () => {
  const locks = takeLifeLock(takeLifeLock({}, "p1", PHONE, 0, LOCK_MS), "p2", HOST_LOCK_OWNER, 1000, LOCK_MS);
  assert.equal(nextLifeLockExpiry(locks), LOCK_MS);
  const pruned = pruneLifeLocks(locks, LOCK_MS);
  assert.deepEqual(Object.keys(pruned), ["p2"]);
  assert.equal(pruneLifeLocks(pruned, LOCK_MS), pruned);
  assert.equal(nextLifeLockExpiry({}), null);
});

test("celular converte o horário da trava pro próprio relógio", () => {
  const locks = takeLifeLock({}, "p1", HOST_LOCK_OWNER, 10_000, LOCK_MS);
  // relógio da mesa 3s adiantado em relação ao celular
  const local = lifeLocksToLocalClock(locks, 3000);
  assert.equal(local.p1.until, 10_000 + LOCK_MS - 3000);
  assert.equal(local.p1.owner, HOST_LOCK_OWNER);
});
