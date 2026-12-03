import React, { createContext, useContext, useReducer } from "react";

import { GameAction, gameReducer, initialGameState } from "./gameReducer";
import { useCommanderArtPersistence } from "@/hooks/useCommanderArtPersistence";
import { useGameOptionsPersistence } from "@/hooks/useGameOptionsPersistence";
import { GameState } from "@/types/game";

interface GameContextValue {
  state: GameState;
  dispatch: React.Dispatch<GameAction>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  useCommanderArtPersistence(state.players, dispatch);
  useGameOptionsPersistence(state.config.landReminderEnabled, dispatch);

  return <GameContext.Provider value={{ state, dispatch }}>{children}</GameContext.Provider>;
}

export function useGameContext(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGameContext deve ser usado dentro de GameProvider");
  return ctx;
}
