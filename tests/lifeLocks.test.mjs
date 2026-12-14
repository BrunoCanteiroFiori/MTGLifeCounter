// Testes da trava de vida no aparelho (a trava é decidida no servidor; aqui, como o aparelho lê): node --test tests/
// Importa o .ts direto: o Node 22.18+ tira os tipos sozinho.
import assert from "node:assert/strict";
import { test } from "node:test";

import { canEditLife, lifeLockOwner, lifeLocksToLocalClock, nextLifeLockExpiry, pruneLifeLocks } from "../src/utils/lifeLocks.ts";

const LOCK_MS = 2500;
const TABLE_OWNER = "table-abc123";
const PHONE = "phone-abc123";

/** Trava como o servidor manda: dono e até quando vale. */
const takeLifeLock = (locks, playerId, owner, now, durationMs) => ({ ...locks, [playerId]: { owner, until: now + durationMs } });
const OTHER_PHONE = "phone-xyz789";

test("sem trava qualquer lado pode mexer", () => {
  assert.equal(canEditLife({}, "p1", TABLE_OWNER, 1000), true);
  assert.equal(canEditLife({}, "p1", PHONE, 1000), true);
  assert.equal(lifeLockOwner({}, "p1", 1000), null);
});

test("quem começou segura a vez; o outro lado fica bloqueado até a trava vencer", () => {
  const locks = takeLifeLock({}, "p1", PHONE, 1000, LOCK_MS);
  assert.equal(canEditLife(locks, "p1", PHONE, 2000), true);
  assert.equal(canEditLife(locks, "p1", TABLE_OWNER, 2000), false);
  assert.equal(canEditLife(locks, "p1", OTHER_PHONE, 2000), false);
  // outro jogador não é afetado
  assert.equal(canEditLife(locks, "p2", TABLE_OWNER, 2000), true);
  // venceu: libera
  assert.equal(canEditLife(locks, "p1", TABLE_OWNER, 1000 + LOCK_MS), true);
});

test("pruneLifeLocks tira só as vencidas e nextLifeLockExpiry aponta a próxima", () => {
  const locks = takeLifeLock(takeLifeLock({}, "p1", PHONE, 0, LOCK_MS), "p2", TABLE_OWNER, 1000, LOCK_MS);
  assert.equal(nextLifeLockExpiry(locks), LOCK_MS);
  const pruned = pruneLifeLocks(locks, LOCK_MS);
  assert.deepEqual(Object.keys(pruned), ["p2"]);
  assert.equal(pruneLifeLocks(pruned, LOCK_MS), pruned);
  assert.equal(nextLifeLockExpiry({}), null);
});

test("celular converte o horário da trava pro próprio relógio", () => {
  const locks = takeLifeLock({}, "p1", TABLE_OWNER, 10_000, LOCK_MS);
  // relógio do servidor 3s adiantado em relação ao celular
  const local = lifeLocksToLocalClock(locks, 3000);
  assert.equal(local.p1.until, 10_000 + LOCK_MS - 3000);
  assert.equal(local.p1.owner, TABLE_OWNER);
});
