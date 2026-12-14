import type { LifeLocks } from "@/types/sync";

/** Quem está com a vida do jogador agora (null = ninguém, ou a trava já venceu). */
export function lifeLockOwner(locks: LifeLocks, playerId: string, now: number): string | null {
  const lock = locks[playerId];
  return lock && lock.until > now ? lock.owner : null;
}

/** `owner` pode mexer na vida: ninguém está mexendo, ou é ele mesmo. */
export function canEditLife(locks: LifeLocks, playerId: string, owner: string, now: number): boolean {
  const current = lifeLockOwner(locks, playerId, now);
  return current === null || current === owner;
}

/** Tira as travas vencidas (devolve o mesmo objeto se nada venceu). */
export function pruneLifeLocks(locks: LifeLocks, now: number): LifeLocks {
  const entries = Object.entries(locks);
  const alive = entries.filter(([, lock]) => lock.until > now);
  return alive.length === entries.length ? locks : Object.fromEntries(alive);
}

/** Quando vence a próxima trava (null = nenhuma). */
export function nextLifeLockExpiry(locks: LifeLocks): number | null {
  const times = Object.values(locks).map((lock) => lock.until);
  return times.length ? Math.min(...times) : null;
}

/** Converte os horários das travas do relógio do servidor pro relógio deste aparelho (`offset` = servidor − aparelho). */
export function lifeLocksToLocalClock(locks: LifeLocks, offset: number): LifeLocks {
  return Object.fromEntries(Object.entries(locks).map(([playerId, lock]) => [playerId, { ...lock, until: lock.until - offset }]));
}
