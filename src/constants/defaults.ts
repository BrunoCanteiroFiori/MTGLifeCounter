import { GameConfig, ManaPool } from "@/types/game";

export const DEFAULT_CONFIG: GameConfig = {
  playerCount: 4,
  initialLife: 40,
};

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

/** Dano de comandante de um único oponente a partir do qual o jogador é eliminado. */
export const LETHAL_COMMANDER_DAMAGE = 21;

export const EMPTY_MANA_POOL: ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
