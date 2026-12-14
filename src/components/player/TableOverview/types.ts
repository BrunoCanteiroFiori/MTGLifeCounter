import { GameState } from "@/types/game";

export interface TableOverviewProps {
  state: GameState;
  /** Painel deste celular: fica de fora da faixa (já está em tela cheia embaixo). */
  ownPlayerId: string;
  /** sorteio do 1º jogador rodando: o destacado ganha borda e 🎲, e a coroa/vez só aparecem no fim */
  isSpinning?: boolean;
  spinHighlightId?: string | null;
}
