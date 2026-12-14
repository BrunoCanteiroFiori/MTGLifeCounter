import { GameState } from "@/types/game";

/** Aparelho ligado à sala: o painel (jogador) que ele escolheu, ou a tela de mesa (`table`, lugar "table"). */
export interface SyncPeer {
  clientId: string;
  playerId: string | null;
  table?: boolean;
}

/** Trava de edição da vida de um jogador: `owner` é o clientId do aparelho que está mexendo; vale até `until`. */
export interface LifeLock {
  owner: string;
  until: number;
}

/** Travas de vida por id de jogador. */
export type LifeLocks = Record<string, LifeLock>;

/**
 * Ação já na ordem do servidor: `n` é a posição na sequência da sala, `at` o relógio do servidor (todo aparelho
 * aplica com o mesmo horário), `playerId` o lugar de quem mandou quando ela chegou ("table" = tela de mesa) e `seq`
 * a numeração do aparelho que mandou (pra ele tirar da fila).
 */
export interface SharedOp {
  t: "op";
  n: number;
  clientId: string;
  playerId: string | null;
  seq: number;
  at: number;
  action: unknown;
  /** vai junto quando a ação mexeu na trava da vida (relógio do servidor) */
  lifeLocks?: LifeLocks;
}

/** Foto do estado na ação `n` e as ações depois dela, pra quem entra ou volta. */
export interface SharedSyncMessage {
  t: "sync";
  n: number;
  state: GameState;
  ops: SharedOp[];
  lifeLocks: LifeLocks;
  now: number;
}

/** Mensagens que chegam num aparelho da sala (celular ou tela de mesa). */
export type RoomIncoming =
  | { t: "welcome"; code: string; token: string; hasState: boolean; ack: number; now: number }
  /** by "admin": excluída no painel de administração */
  | { t: "closed"; by?: "admin" }
  | { t: "peers"; peers: SyncPeer[] }
  | SharedSyncMessage
  | SharedOp
  | { t: "ack"; seq: number; lifeLocks?: LifeLocks; now?: number }
  | { t: "need-snapshot" }
  | { t: "error"; code: string };

export type SyncStatus = "off" | "connecting" | "online" | "offline";
