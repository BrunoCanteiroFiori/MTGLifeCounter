import React, { useEffect, useRef } from "react";

import { GameAction } from "@/context/gameReducer";
import { loadGameOptions, saveGameOptions } from "@/utils/gameOptionsStorage";

/** Guarda as opções do jogo (lembrete de land) entre aberturas do app. */
export function useGameOptionsPersistence(landReminderEnabled: boolean, dispatch: React.Dispatch<GameAction>) {
  const loadedRef = useRef(false);
  // se o jogador mexer na opção antes do carregamento terminar, a escolha dele prevalece
  const changedBeforeLoadRef = useRef(false);
  const initialRef = useRef(landReminderEnabled);

  useEffect(() => {
    let cancelled = false;
    loadGameOptions().then((saved) => {
      if (cancelled) return;
      loadedRef.current = true;
      if (saved && !changedBeforeLoadRef.current) {
        dispatch({ type: "SET_LAND_REMINDER", enabled: saved.landReminderEnabled });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  useEffect(() => {
    if (!loadedRef.current) {
      if (landReminderEnabled !== initialRef.current) changedBeforeLoadRef.current = true;
      else return;
    }
    saveGameOptions({ landReminderEnabled });
  }, [landReminderEnabled]);
}
