import { GameState } from "@/types/game";

export interface TableOverviewProps {
  state: GameState;
  /** Painel deste celular: fica de fora da faixa (já está em tela cheia embaixo). */
  ownPlayerId: string;
}
