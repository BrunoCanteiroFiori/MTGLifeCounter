import { ReactNode } from "react";

import { SeatGrid } from "@/utils/seatLayout";

export interface SeatMapProps {
  /** formato da mesa: onde cada assento (índice do array de jogadores) fica */
  grid: SeatGrid;
  /** conteúdo de cada assento, pelo índice; já recebe o espaço inteiro da célula */
  renderSeat: (seatIndex: number) => ReactNode;
  /** mesa maior: mais espaço entre os assentos e menos achatada */
  large?: boolean;
}
