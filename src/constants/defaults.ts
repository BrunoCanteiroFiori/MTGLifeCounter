import { GameConfig, ManaPool } from "@/types/game";

export const DEFAULT_CONFIG: GameConfig = {
  playerCount: 4,
  initialLife: 40,
  landReminderEnabled: false,
};

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

/** Passo do ajuste de vida inicial na tela de novo jogo. */
export const INITIAL_LIFE_STEP = 5;
/** Máximo de letras nas iniciais do jogador. */
export const INITIALS_MAX_LENGTH = 3;

/** Dano de comandante de um único oponente a partir do qual o jogador é eliminado. */
export const LETHAL_COMMANDER_DAMAGE = 21;

/** Marcadores de veneno a partir dos quais o jogador é eliminado. */
export const LETHAL_POISON = 10;

export const EMPTY_MANA_POOL: ManaPool = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

export const LIFE_TAP_STEP = 1;
export const LIFE_HOLD_STEP = 10;
export const HOLD_START_DELAY_MS = 350;
/** Segurando +/−, repete o passo de 10 a cada 1s (ganhar e perder vida). */
export const HOLD_REPEAT_INTERVAL_MS = 1000;

/** Quanto tempo o indicador de variação de vida fica na tela depois de soltar o botão, e a frequência de atualização do contador. */
export const LIFE_CHANGE_DISPLAY_MS = 10000;
export const LIFE_CHANGE_TICK_MS = 100;

/**
 * Trava de edição da vida com o contador no celular: quem começou a mexer na vida de um jogador (a mesa ou um celular)
 * segura a vez por este tempo depois da última mudança; maior que HOLD_REPEAT_INTERVAL_MS pra não soltar no meio do segurar.
 */
export const LIFE_EDIT_LOCK_MS = 2500;

/** Histórico: mudanças iguais seguidas (mesmo jogador, mesmo contador, mesmo turno) dentro deste tempo viram uma linha só. */
export const HISTORY_MERGE_WINDOW_MS = 4000;
/** Histórico: linhas guardadas por partida (as mais antigas saem); o estado inteiro vai pros celulares a cada mudança. */
export const HISTORY_MAX_ENTRIES = 300;
