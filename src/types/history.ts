/** O que aconteceu numa linha do histórico. */
export type HistoryKind =
  | "life"
  | "commanderDamage"
  | "poison"
  | "mana"
  | "manaReset"
  | "counterAdded"
  | "counter"
  | "counterRemoved"
  | "landPlayed";

/** De onde veio a ação: a própria mesa ou o celular de um jogador (sala). */
export type HistoryOrigin = "table" | "phone";

/**
 * Uma linha do histórico da partida. Mudanças seguidas do mesmo tipo, no mesmo jogador e no mesmo turno
 * viram uma linha só (ver appendHistoryEntry), então `delta` é o total somado e `value` o valor final.
 */
export interface HistoryEntry {
  /** sequencial na partida (recomeça no novo jogo) */
  id: number;
  /** quando a linha foi criada e quando foi somada pela última vez (relógio da mesa) */
  createdAt: number;
  updatedAt: number;
  /** turno em que aconteceu: nº da rodada, de quem era a vez e quando a vez começou (null = antes do 1º turno) */
  turnNumber: number;
  turnPlayerId: string | null;
  turnStartedAt: number | null;
  /** jogador afetado */
  playerId: string;
  kind: HistoryKind;
  /** commander de origem (sourceId de commanderDamage), cor da mana ou id do contador */
  target?: string;
  /** nome do contador na hora (o contador pode ser removido depois) */
  label?: string;
  /** variação total (0 nas ações sem número: criar/remover contador, zerar mana, land) */
  delta: number;
  /** valor depois da mudança: vida, dano total daquele commander, veneno, mana da cor ou valor do contador */
  value: number;
  origin: HistoryOrigin;
}

/** Linhas de um mesmo turno (uma vez de um jogador), pra desenhar o separador. */
export interface HistoryTurnGroup {
  key: string;
  turnNumber: number;
  turnPlayerId: string | null;
  turnStartedAt: number | null;
  /** da mais nova pra mais antiga */
  entries: HistoryEntry[];
}
