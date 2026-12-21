import { Player } from "@/types/game";
import { SyncPeer } from "@/types/sync";

export interface SharedRoomModalProps {
  code: string;
  players: Player[];
  /** aparelhos na sala e o lugar de cada um (telas de mesa com `table`) */
  peers: SyncPeer[];
  /** este aparelho (marcado como "você" no lugar dele) */
  clientId: string | null;
  onNewGame: () => void;
  /** abre os assentos da mesa (formato e troca de lugar) */
  onSeats: () => void;
  onLeave: () => void;
  /** encerrar pra todos só com a conexão de pé */
  canCloseForAll: boolean;
  onCloseForAll: () => void;
  onClose: () => void;
}
