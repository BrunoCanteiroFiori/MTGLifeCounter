import { useGameContext } from "@/context/GameContext";

/** Controle de turno: jogador da vez, início do turno (pra cronômetro) e lembrete de land. */
export function useTurn() {
  const { state, dispatch } = useGameContext();

  return {
    currentTurnPlayerId: state.currentTurnPlayerId,
    turnStartedAt: state.turnStartedAt,
    turnNumber: state.turnNumber,
    landPlayed: state.landPlayed,
    advanceTurn: () => dispatch({ type: "ADVANCE_TURN" }),
    markLandPlayed: () => dispatch({ type: "MARK_LAND_PLAYED" }),
  };
}
