import { ReactNode } from "react";

import { SeatRotation } from "@/constants/layout";
import { Player } from "@/types/game";
import { SeatLayoutId } from "@/utils/seatLayout";

export interface PlayerGridProps {
  players: Player[];
  /** formato da mesa escolhido na tela de assentos; ausente = padrão do nº de jogadores */
  layoutId?: SeatLayoutId;
  /** Recebe a rotação do assento pra girar o que o card abrir fora da grade (modais). */
  renderCard: (player: Player, rotation: SeatRotation) => ReactNode;
}
