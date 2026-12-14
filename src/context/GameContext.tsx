import React, { createContext, useCallback, useContext, useReducer } from "react";

import { GameAction, gameReducer, initialGameState } from "./gameReducer";
import { useCommanderArtPersistence } from "@/hooks/useCommanderArtPersistence";
import { useGameOptionsPersistence } from "@/hooks/useGameOptionsPersistence";
import { TableRoom, useTableRoom } from "@/hooks/useTableRoom";
import { GameState } from "@/types/game";

interface GameContextValue {
  /** estado que a tela mostra: o da sala (quando a mesa está numa) ou o local */
  state: GameState;
  /** manda a ação pra sala (quando a mesa está numa) ou aplica aqui */
  dispatch: (action: GameAction) => void;
  room: TableRoom;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [localState, localDispatch] = useReducer(gameReducer, initialGameState);
  const room = useTableRoom(localState, localDispatch);
  // na sala, até o estado chegar do servidor a tela segue mostrando o que tinha
  const state = room.active && room.state ? room.state : localState;
  const roomActive = room.active;
  const roomDispatch = room.dispatch;
  const dispatch = useCallback(
    (action: GameAction) => {
      if (roomActive) roomDispatch(action);
      else localDispatch(action);
    },
    [roomActive, roomDispatch]
  );
  // artes e opções salvas entram no jogo local (na sala, cada um escolhe as suas); o que a sala mudar também é guardado
  useCommanderArtPersistence(state.players, localDispatch);
  useGameOptionsPersistence(state.config.landReminderEnabled, localDispatch);

  return <GameContext.Provider value={{ state, dispatch, room }}>{children}</GameContext.Provider>;
}

export function useGameContext(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGameContext deve ser usado dentro de GameProvider");
  return ctx;
}
