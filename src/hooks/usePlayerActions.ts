import { useGameContext } from "@/context/GameContext";
import { CommanderArt, ManaColor } from "@/types/game";

/** Ações de mutação de estado de um jogador, isoladas do shape do reducer. */
export function usePlayerActions() {
  const { dispatch } = useGameContext();

  return {
    adjustLife: (playerId: string, delta: number) =>
      dispatch({ type: "ADJUST_LIFE", playerId, delta }),

    setPlayerColor: (playerId: string, color: string) =>
      dispatch({ type: "SET_PLAYER_COLOR", playerId, color }),

    setCommanderArts: (playerId: string, arts: CommanderArt[]) =>
      dispatch({ type: "SET_COMMANDER_ARTS", playerId, arts }),

    adjustCommanderDamage: (playerId: string, sourceId: string, delta: number) =>
      dispatch({ type: "ADJUST_COMMANDER_DAMAGE", playerId, sourceId, delta }),

    adjustPoison: (playerId: string, delta: number) =>
      dispatch({ type: "ADJUST_POISON", playerId, delta }),

    adjustMana: (playerId: string, color: ManaColor, delta: number) =>
      dispatch({ type: "ADJUST_MANA", playerId, color, delta }),

    resetMana: (playerId: string) => dispatch({ type: "RESET_MANA", playerId }),

    addCustomCounter: (playerId: string, label: string) =>
      dispatch({ type: "ADD_CUSTOM_COUNTER", playerId, label }),

    adjustCustomCounter: (playerId: string, counterId: string, delta: number) =>
      dispatch({ type: "ADJUST_CUSTOM_COUNTER", playerId, counterId, delta }),

    removeCustomCounter: (playerId: string, counterId: string) =>
      dispatch({ type: "REMOVE_CUSTOM_COUNTER", playerId, counterId }),
  };
}
