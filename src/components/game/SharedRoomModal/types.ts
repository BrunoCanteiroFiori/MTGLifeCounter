import { Player } from "@/types/game";
import { SyncPeer } from "@/types/sync";

export interface SharedRoomModalProps {
  code: string;
  players: Player[];
  /** celulares na sala e o lugar de cada um */
  peers: SyncPeer[];
  /** este aparelho (marcado como "você" no lugar dele) */
  clientId: string | null;
  /** partida já começou: o sorteio do 1º jogador fica travado (igual à mesa) */
  gameInProgress: boolean;
  onNewGame: () => void;
  onSpinFirstPlayer: () => void;
  onLeave: () => void;
  onClose: () => void;
}
