import { GameState } from "@/types/game";

export interface HistoryModalProps {
  state: GameState;
  /** Jogador já filtrado ao abrir (ex.: o do celular); null = todos. */
  initialPlayerId?: string | null;
  onClose: () => void;
}
