import { GameAction } from "@/context/gameReducer";
import { GameState } from "@/types/game";

/** Celular ligado à sala, e o painel (jogador) que ele escolheu. */
export interface SyncPeer {
  clientId: string;
  playerId: string | null;
}

/** Mensagens que chegam na mesa central (host). */
export type HostIncoming =
  | { t: "room"; code: string; token: string }
  | { t: "peers"; peers: SyncPeer[] }
  | { t: "action"; clientId: string; playerId: string | null; seq: number; action: GameAction }
  | { t: "error"; code: string };

/** Estado publicado pela mesa: `acks` diz até qual ação de cada celular já foi aplicada. */
export interface SyncStateMessage {
  t: "state";
  state: GameState;
  acks: Record<string, number>;
  /** relógio da mesa no envio: o celular corrige o cronômetro do turno com a diferença */
  sentAt: number;
}

/** Mensagens que chegam no celular do jogador. */
export type PlayerIncoming =
  | SyncStateMessage
  | { t: "welcome"; code: string; hostOnline: boolean }
  | { t: "host"; online: boolean }
  | { t: "closed" }
  | { t: "error"; code: string };

/** Sala da mesa central guardada pra voltar depois de recarregar a página. */
export interface SavedHostRoom {
  code: string;
  token: string;
  savedAt: number;
}

export type SyncStatus = "off" | "connecting" | "online" | "offline";
