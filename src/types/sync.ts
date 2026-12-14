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

/** Trava de edição da vida de um jogador: `owner` é "host" (a mesa) ou o clientId do celular; vale até `until` (relógio da mesa). */
export interface LifeLock {
  owner: string;
  until: number;
}

/** Travas de vida por id de jogador. */
export type LifeLocks = Record<string, LifeLock>;

/** Estado publicado pela mesa: `acks` diz até qual ação de cada celular já foi aplicada. */
export interface SyncStateMessage {
  t: "state";
  state: GameState;
  acks: Record<string, number>;
  /** quem está mexendo na vida de cada jogador agora (opcional: mesa de versão antiga não manda) */
  lifeLocks?: LifeLocks;
  /** relógio da mesa no envio: o celular corrige o cronômetro do turno com a diferença */
  sentAt: number;
}

/** Tipo da sala: da mesa central ("host") ou sem mesa ("shared", o servidor ordena as ações e cada celular aplica). */
export type RoomKind = "host" | "shared";

/**
 * Ação numa sala sem mesa, já na ordem do servidor: `n` é a posição na sequência da sala, `at` o relógio do servidor
 * (todo celular aplica com o mesmo horário), `playerId` o lugar de quem mandou quando ela chegou e `seq` a numeração
 * do aparelho que mandou (pra ele tirar da fila).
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

/** Sala sem mesa: foto do estado na ação `n` e as ações depois dela, pra quem entra ou volta. */
export interface SharedSyncMessage {
  t: "sync";
  n: number;
  state: GameState;
  ops: SharedOp[];
  lifeLocks: LifeLocks;
  now: number;
}

/** Mensagens que chegam no celular do jogador. */
export type PlayerIncoming =
  | SyncStateMessage
  | { t: "welcome"; code: string; kind?: "host"; hostOnline: boolean }
  | { t: "welcome"; code: string; kind: "shared"; token: string; hasState: boolean; ack: number; now: number }
  | { t: "host"; online: boolean }
  | { t: "closed" }
  | { t: "peers"; peers: SyncPeer[] }
  | SharedSyncMessage
  | SharedOp
  | { t: "ack"; seq: number; lifeLocks?: LifeLocks; now?: number }
  | { t: "need-snapshot" }
  | { t: "error"; code: string };

/** Sala da mesa central guardada pra voltar depois de recarregar a página. */
export interface SavedHostRoom {
  code: string;
  token: string;
  savedAt: number;
}

export type SyncStatus = "off" | "connecting" | "online" | "offline";
