import { useGameContext } from "@/context/GameContext";
import { newSpinId } from "@/utils/firstPlayerSpin";
import { SeatLayoutId } from "@/utils/seatLayout";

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
    setSeatLayout: (layout: SeatLayoutId) => dispatch({ type: "SET_SEAT_LAYOUT", layout }),
    swapSeats: (playerId: string, otherPlayerId: string) => dispatch({ type: "SWAP_SEATS", playerId, otherPlayerId }),
  };
}
