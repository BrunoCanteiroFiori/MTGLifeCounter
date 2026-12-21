import type { HistoryEntry } from "@/types/history";
import type { SeatLayoutId } from "@/utils/seatLayout";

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
  /**
   * Formato da mesa (com cabeceira ou só nos dois lados); vale pra sala inteira e continua no jogo novo.
   * Ausente = o padrão do nº de jogadores (ver seatLayout.ts).
   */
  seatLayout?: SeatLayoutId;
}

/**
 * Último sorteio do 1º jogador: todo aparelho que vê um sorteio novo chegar roda a mesma animação
 * (mesma sequência, gerada a partir de `id`) e termina em `firstPlayerId`.
 */
export interface FirstPlayerSpin {
  /** gerado por quem sorteou; é a semente da sequência da animação e não muda quando o servidor carimba o horário */
  id: string;
  /** quem participou do sorteio (os não eliminados), na ordem dos assentos */
  candidateIds: string[];
}

export interface GameState {
  config: GameConfig;
  players: Player[];
  firstPlayerId: string | null;
  /** Opcional só pra aceitar estado de versão antiga; null/ausente = sem sorteio animado. */
  firstPlayerSpin?: FirstPlayerSpin | null;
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
