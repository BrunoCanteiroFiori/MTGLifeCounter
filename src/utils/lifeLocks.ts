import type { LifeLocks } from "@/types/sync";

/** Dono da trava quando quem mexe na vida é a própria mesa (clientId de celular tem no mínimo 6 caracteres). */
export const HOST_LOCK_OWNER = "host";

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

/** Pega (ou renova) a trava da vida do jogador por `durationMs` a partir de agora. */
export function takeLifeLock(locks: LifeLocks, playerId: string, owner: string, now: number, durationMs: number): LifeLocks {
  return { ...locks, [playerId]: { owner, until: now + durationMs } };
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

/** Converte os horários das travas do relógio da mesa pro relógio deste aparelho (`offset` = mesa − aparelho). */
export function lifeLocksToLocalClock(locks: LifeLocks, offset: number): LifeLocks {
  return Object.fromEntries(Object.entries(locks).map(([playerId, lock]) => [playerId, { ...lock, until: lock.until - offset }]));
}
