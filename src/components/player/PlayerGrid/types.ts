import { ReactNode } from "react";

import { Player } from "@/types/game";

export interface PlayerGridProps {
  players: Player[];
  renderCard: (player: Player) => ReactNode;
}
