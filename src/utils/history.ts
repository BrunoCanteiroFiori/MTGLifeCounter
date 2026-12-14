import type { GameAction } from "@/context/gameReducer";
import type { GameState, Player } from "@/types/game";
import type { HistoryEntry, HistoryKind, HistoryTurnGroup } from "@/types/history";

// Só imports de tipo: o arquivo roda direto no Node nos testes (tests/history.test.mjs).

/** O que uma ação mudou num jogador, antes de virar linha do histórico. */
export interface HistoryChange {
  playerId: string;
  kind: HistoryKind;
  target?: string;
  label?: string;
  delta: number;
  value: number;
}

export interface HistoryOptions {
  /** mudanças iguais seguidas dentro deste tempo (desde a última) viram uma linha só */
  mergeWindowMs: number;
  /** linhas guardadas; as mais antigas saem primeiro (o estado inteiro vai pros celulares a cada mudança) */
  maxEntries: number;
}

/** Tipos que somam numa linha só quando repetidos em sequência (segurar o botão, vários toques). */
const MERGEABLE_KINDS = new Set<HistoryKind>(["life", "commanderDamage", "poison", "mana", "counter"]);

function findPlayer(state: GameState, playerId: string): Player | undefined {
  return state.players.find((player) => player.id === playerId);
}

function numericChange(playerId: string, kind: HistoryKind, before: number, after: number, extra?: Partial<HistoryChange>): HistoryChange | null {
  return before === after ? null : { playerId, kind, delta: after - before, value: after, ...extra };
}

/**
 * O que a ação realmente mudou, comparando o estado de antes e o de depois (o reducer pode ter limitado o valor,
 * ex.: veneno não fica negativo). null = nada que vá pro histórico (ação recusada, sem efeito, ou de config/visual).
 */
export function describeChange(before: GameState, after: GameState, action: GameAction): HistoryChange | null {
  if (action.type === "MARK_LAND_PLAYED") {
    return !before.landPlayed && after.landPlayed && after.currentTurnPlayerId
      ? { playerId: after.currentTurnPlayerId, kind: "landPlayed", delta: 0, value: 0 }
      : null;
  }
  if (!("playerId" in action) || !action.playerId) return null;

  const playerId = action.playerId;
  const old = findPlayer(before, playerId);
  const current = findPlayer(after, playerId);
  if (!old || !current) return null;

  switch (action.type) {
    case "ADJUST_LIFE":
      return numericChange(playerId, "life", old.life, current.life);
    case "ADJUST_COMMANDER_DAMAGE":
      return numericChange(
        playerId,
        "commanderDamage",
        old.commanderDamage[action.sourceId] ?? 0,
        current.commanderDamage[action.sourceId] ?? 0,
        { target: action.sourceId }
      );
    case "ADJUST_POISON":
      return numericChange(playerId, "poison", old.poison, current.poison);
    case "ADJUST_MANA":
      return numericChange(playerId, "mana", old.mana[action.color], current.mana[action.color], { target: action.color });
    case "RESET_MANA": {
      const total = Object.values(old.mana).reduce((sum, amount) => sum + amount, 0);
      return total > 0 ? { playerId, kind: "manaReset", delta: -total, value: 0 } : null;
    }
    case "ADD_CUSTOM_COUNTER": {
      const added = current.customCounters.find((counter) => !old.customCounters.some((existing) => existing.id === counter.id));
      return added ? { playerId, kind: "counterAdded", target: added.id, label: added.label, delta: 0, value: added.value } : null;
    }
    case "ADJUST_CUSTOM_COUNTER": {
      const was = old.customCounters.find((counter) => counter.id === action.counterId);
      const now = current.customCounters.find((counter) => counter.id === action.counterId);
      return was && now
        ? numericChange(playerId, "counter", was.value, now.value, { target: now.id, label: now.label })
        : null;
    }
    case "REMOVE_CUSTOM_COUNTER": {
      const removed = old.customCounters.find((counter) => counter.id === action.counterId);
      return removed ? { playerId, kind: "counterRemoved", target: removed.id, label: removed.label, delta: 0, value: removed.value } : null;
    }
    default:
      return null;
  }
}

function sameLine(entry: HistoryEntry, change: HistoryChange, draft: Omit<HistoryEntry, "id" | "delta" | "value">): boolean {
  return (
    entry.kind === change.kind &&
    entry.playerId === change.playerId &&
    entry.target === change.target &&
    entry.origin === draft.origin &&
    entry.turnStartedAt === draft.turnStartedAt &&
    entry.turnNumber === draft.turnNumber
  );
}

/**
 * Põe a mudança no histórico. Se o mesmo tipo de mudança no mesmo jogador (e mesmo alvo, mesma origem, mesmo turno)
 * foi registrado há menos de `mergeWindowMs`, soma na linha existente; se a soma zerar (ex.: +1 e −1 sem querer),
 * a linha some. Senão cria uma linha nova no fim. Guarda no máximo `maxEntries`.
 */
export function appendHistoryEntry(
  history: HistoryEntry[],
  change: HistoryChange,
  draft: Omit<HistoryEntry, "id" | "delta" | "value" | "playerId" | "kind" | "target" | "label">,
  options: HistoryOptions
): HistoryEntry[] {
  const now = draft.updatedAt;
  const full = { ...draft, playerId: change.playerId, kind: change.kind, target: change.target, label: change.label };

  if (MERGEABLE_KINDS.has(change.kind)) {
    for (let index = history.length - 1; index >= 0; index--) {
      const entry = history[index];
      if (now - entry.updatedAt > options.mergeWindowMs) break;
      if (!sameLine(entry, change, full)) continue;
      const delta = entry.delta + change.delta;
      if (delta === 0) return history.filter((_, i) => i !== index);
      const merged: HistoryEntry = { ...entry, delta, value: change.value, label: change.label ?? entry.label, updatedAt: now };
      return history.map((item, i) => (i === index ? merged : item));
    }
  }

  const lastId = history.length ? history[history.length - 1].id : 0;
  const entry: HistoryEntry = { ...full, id: lastId + 1, delta: change.delta, value: change.value };
  const next = [...history, entry];
  return next.length > options.maxEntries ? next.slice(next.length - options.maxEntries) : next;
}

/** Registra no histórico de `after` o que a ação mudou desde `before` (devolve `after` igual se não mudou nada). */
export function recordHistory(before: GameState, after: GameState, action: GameAction, now: number, options: HistoryOptions): GameState {
  if (after === before) return after;
  const change = describeChange(before, after, action);
  if (!change) return after;
  const history = appendHistoryEntry(
    after.history ?? [],
    change,
    {
      createdAt: now,
      updatedAt: now,
      // turno de quando a ação foi feita (o de antes, se a própria ação mexer no turno)
      turnNumber: before.turnNumber,
      turnPlayerId: before.currentTurnPlayerId,
      turnStartedAt: before.turnStartedAt,
      origin: action.fromPhone ? "phone" : "table",
    },
    options
  );
  return { ...after, history };
}

/** Chave do turno: cada vez que alguém recebe a vez começa um turno novo (turnStartedAt muda a cada passada). */
function turnKey(entry: HistoryEntry): string {
  return entry.turnStartedAt === null ? "before-first-turn" : `${entry.turnNumber}:${entry.turnStartedAt}`;
}

/** Agrupa por turno pra desenhar os separadores: turno mais recente primeiro, e dentro dele a ação mais recente primeiro. */
export function groupHistoryByTurn(history: HistoryEntry[]): HistoryTurnGroup[] {
  const groups: HistoryTurnGroup[] = [];
  for (let index = history.length - 1; index >= 0; index--) {
    const entry = history[index];
    const key = turnKey(entry);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.entries.push(entry);
    } else {
      groups.push({
        key: groups.some((group) => group.key === key) ? `${key}#${index}` : key,
        turnNumber: entry.turnNumber,
        turnPlayerId: entry.turnPlayerId,
        turnStartedAt: entry.turnStartedAt,
        entries: [entry],
      });
    }
  }
  return groups;
}
