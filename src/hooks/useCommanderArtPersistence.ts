import React, { useEffect, useRef } from "react";

import { GameAction } from "@/context/gameReducer";
import { CommanderArt, Player } from "@/types/game";
import { loadCommanderArts, saveCommanderArts } from "@/utils/commanderArtStorage";

const artsKey = (arts: CommanderArt[] | undefined) => (arts ?? []).map((art) => art.artUrl).join("|");

/**
 * Guarda as artes do commander (e partner) de cada assento entre partidas e aberturas do app.
 * Assentos que somem ao reduzir o nº de jogadores mantêm as artes salvas e as recuperam ao voltar.
 */
export function useCommanderArtPersistence(players: Player[], dispatch: React.Dispatch<GameAction>) {
  const savedRef = useRef<CommanderArt[][] | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadCommanderArts().then((artsBySeat) => {
      if (cancelled) return;
      savedRef.current = artsBySeat;
      dispatch({ type: "RESTORE_COMMANDER_ARTS", artsBySeat });
    });
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  useEffect(() => {
    const saved = savedRef.current;
    if (!saved) return; // ainda carregando: não sobrescreve o que está salvo

    // assento novo (sem escolha nesta sessão) recebe as artes salvas dele
    if (players.some((player, index) => player.commanderArts === undefined && (saved[index]?.length ?? 0) > 0)) {
      dispatch({ type: "RESTORE_COMMANDER_ARTS", artsBySeat: saved });
      return;
    }

    const next = [...saved];
    let changed = false;
    players.forEach((player, index) => {
      if (player.commanderArts === undefined) return;
      if (artsKey(next[index]) === artsKey(player.commanderArts)) return;
      next[index] = player.commanderArts;
      changed = true;
    });
    // assentos sem nada salvo no meio da lista viram [] (JSON não guarda buracos de array)
    for (let index = 0; index < next.length; index++) next[index] = next[index] ?? [];
    if (!changed) return;
    savedRef.current = next;
    saveCommanderArts(next);
  }, [players, dispatch]);
}
