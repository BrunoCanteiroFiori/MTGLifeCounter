import { useGameContext } from "@/context/GameContext";

/** Ações de configuração global do jogo (jogadores, vida inicial, primeiro jogador). */
export function useGameConfig() {
  const { state, dispatch } = useGameContext();

  return {
    config: state.config,
    firstPlayerId: state.firstPlayerId,
    setPlayerCount: (count: number) => dispatch({ type: "SET_PLAYER_COUNT", count }),
    setInitialLife: (life: number) => dispatch({ type: "SET_INITIAL_LIFE", life }),
    setFirstPlayer: (playerId: string | null) => dispatch({ type: "SET_FIRST_PLAYER", playerId }),
    resetGame: () => dispatch({ type: "RESET_GAME" }),
  };
}
