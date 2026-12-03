import { useGameContext } from "@/context/GameContext";

/** Ações de configuração global do jogo (novo jogo, primeiro jogador e opções). */
export function useGameConfig() {
  const { state, dispatch } = useGameContext();

  return {
    config: state.config,
    firstPlayerId: state.firstPlayerId,
    startNewGame: (playerCount: number, initialLife: number, initials: string[]) =>
      dispatch({ type: "START_NEW_GAME", playerCount, initialLife, initials }),
    setFirstPlayer: (playerId: string | null) => dispatch({ type: "SET_FIRST_PLAYER", playerId }),
    setLandReminderEnabled: (enabled: boolean) => dispatch({ type: "SET_LAND_REMINDER", enabled }),
  };
}
