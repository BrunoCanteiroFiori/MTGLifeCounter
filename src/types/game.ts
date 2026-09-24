export type ManaColor = "W" | "U" | "B" | "R" | "G" | "C";

export const MANA_COLORS: ManaColor[] = ["W", "U", "B", "R", "G", "C"];

export type ManaPool = Record<ManaColor, number>;

export interface CustomCounter {
  id: string;
  label: string;
  value: number;
}

export interface Player {
  id: string;
  name: string;
  life: number;
  color: string;
  /** dano de commander recebido, chaveado pelo id do jogador adversário */
  commanderDamage: Record<string, number>;
  poison: number;
  mana: ManaPool;
  customCounters: CustomCounter[];
}

export interface GameConfig {
  playerCount: number;
  initialLife: number;
}

export interface GameState {
  config: GameConfig;
  players: Player[];
  firstPlayerId: string | null;
  currentTurnPlayerId: string | null;
  turnStartedAt: number | null;
  turnNumber: number;
}
