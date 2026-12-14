import { useGameContext } from "@/context/GameContext";
import { newSpinId } from "@/utils/firstPlayerSpin";

/** Ações de configuração global do jogo (novo jogo, primeiro jogador e opções). */
export function useGameConfig() {
  const { state, dispatch } = useGameContext();

  return {
    config: state.config,
    firstPlayerId: state.firstPlayerId,
    /** `spinFirstPlayer`: já sorteia o 1º jogador (com a animação em todo aparelho da sala) */
    startNewGame: (playerCount: number, initialLife: number, initials: string[], spinFirstPlayer: boolean) =>
      dispatch({
        type: "START_NEW_GAME",
        playerCount,
        initialLife,
        initials,
        ...(spinFirstPlayer ? { firstPlayerSpinId: newSpinId() } : {}),
      }),
    setLandReminderEnabled: (enabled: boolean) => dispatch({ type: "SET_LAND_REMINDER", enabled }),
  };
}
