import { useGameContext } from "@/context/GameContext";

/** Controle de turno: jogador da vez e início do turno (pra cronômetro). */
export function useTurn() {
  const { state, dispatch } = useGameContext();

  return {
    currentTurnPlayerId: state.currentTurnPlayerId,
    turnStartedAt: state.turnStartedAt,
    turnNumber: state.turnNumber,
    advanceTurn: () => dispatch({ type: "ADVANCE_TURN" }),
  };
}
