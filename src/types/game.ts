import type { HistoryEntry } from "@/types/history";

export type ManaColor = "W" | "U" | "B" | "R" | "G" | "C";

export const MANA_COLORS: ManaColor[] = ["W", "U", "B", "R", "G", "C"];

export type ManaPool = Record<ManaColor, number>;

export interface CustomCounter {
  id: string;
  label: string;
  value: number;
}

/** Arte do commander usada de fundo no painel do jogador. */
export interface CommanderArt {
  cardName: string;
  /** recorte só da ilustração (art_crop do Scryfall) */
  artUrl: string;
  artist: string | null;
}

/** Máximo de commanders por jogador (commander + partner). */
export const MAX_COMMANDERS = 2;

export interface Player {
  id: string;
  name: string;
  life: number;
  color: string;
  /** dano de commander recebido, por commander de origem: id do adversário, ou `<id>:partner` (ver commanderSourceId) */
  commanderDamage: Record<string, number>;
  poison: number;
  mana: ManaPool;
  customCounters: CustomCounter[];
  /**
   * Artes do commander de fundo: uma, ou duas com partner (Partner, Friends Forever, Background...).
   * undefined = nunca escolhidas neste assento (podem ser restauradas do armazenamento); [] = removidas pelo jogador.
   */
  commanderArts?: CommanderArt[];
}

export interface GameConfig {
  playerCount: number;
  initialLife: number;
  /** Opcional: botão de lembrete "já joguei a land do turno" no painel do jogador da vez. */
  landReminderEnabled: boolean;
}

export interface GameState {
  config: GameConfig;
  players: Player[];
  firstPlayerId: string | null;
  currentTurnPlayerId: string | null;
  turnStartedAt: number | null;
  turnNumber: number;
  /** O jogador da vez já marcou a land deste turno (volta a false quando o turno passa). */
  landPlayed: boolean;
  /**
   * Histórico de ações da partida (vida, dano de commander, veneno, mana, contadores, land), da mais antiga pra mais nova.
   * Zera no novo jogo. Opcional só pra aceitar estado de mesa de versão antiga no celular.
   */
  history?: HistoryEntry[];
}
