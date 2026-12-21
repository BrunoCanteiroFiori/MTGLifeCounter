import { Player } from "@/types/game";
import { SeatLayoutId } from "@/utils/seatLayout";

export interface SeatLayoutModalProps {
  players: Player[];
  /** formato atual (ausente = padrão do nº de jogadores) */
  layoutId?: SeatLayoutId;
  onSetLayout: (layout: SeatLayoutId) => void;
  /** troca os dois jogadores de lugar */
  onSwapSeats: (playerId: string, otherPlayerId: string) => void;
  onClose: () => void;
}
