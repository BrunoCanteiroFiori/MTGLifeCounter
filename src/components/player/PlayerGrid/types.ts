import { ReactNode } from "react";

import { SeatRotation } from "@/constants/layout";
import { Player } from "@/types/game";

export interface PlayerGridProps {
  players: Player[];
  /** Recebe a rotação do assento pra girar o que o card abrir fora da grade (modais). */
  renderCard: (player: Player, rotation: SeatRotation) => ReactNode;
}
