import React, { useCallback, useEffect, useRef, useState } from "react";

import { GameAction } from "@/context/gameReducer";
import { LifeLockHolder, RoomProblem, useRoomSync } from "@/hooks/useRoomSync";
import { GameState } from "@/types/game";
import { SharedBase } from "@/utils/sharedRoom";
import { getSyncUrl } from "@/utils/syncConfig";
import { createRoom } from "@/utils/syncSocket";
import { loadClientId, loadTableRoom, saveRoomToken, saveTableRoom } from "@/utils/syncStorage";

/** Espera entre mudanças antes de guardar o último estado da sala (não grava a cada toque). */
const SAVE_DELAY_MS = 1000;

/** Por que a mesa saiu da sala sozinha (mostrado na janela da sala). */
export type TableRoomNotice = "closed" | "closed-by-admin" | "room-not-found" | "replaced" | "lost" | null;

const NOTICE_BY_PROBLEM: Partial<Record<Exclude<RoomProblem, null>, TableRoomNotice>> = {
  closed: "closed",
  "closed-by-admin": "closed-by-admin",
  "room-not-found": "room-not-found",
  replaced: "replaced",
  lost: "lost",
};

/**
 * Tela de mesa numa sala. Fora de sala a mesa é um contador comum (estado local). Na sala o estado é o do servidor e
 * a mesa é só mais um aparelho: mostra o estado da sala e manda as ações dela (pode mexer em qualquer painel). Se a
 * conexão cair, segue mexendo e as ações vão quando voltar; os celulares seguem sem ela.
 *
 * Ao recarregar a página volta sozinha pra sala, já com o último estado que viu (guardado aqui), e busca no servidor
 * o que mudou. Se não tiver como recuperar a partida, sai da sala e começa um jogo novo. Ao sair (ou se alguém
 * encerrar a sala), fica com o último estado da sala como contador local.
 */
export function useTableRoom(localState: GameState, localDispatch: React.Dispatch<GameAction>) {
  const syncUrl = getSyncUrl();
  const [code, setCode] = useState<string | null>(null);
  const [seed, setSeed] = useState<SharedBase | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [notice, setNotice] = useState<TableRoomNotice>(null);
  // a mesa voltou pra sala sozinha depois de recarregar a página (a tela fecha o "novo jogo" que abre sozinho)
  const [resumedAt, setResumedAt] = useState<number | null>(null);
  const room = useRoomSync(code, { asTable: true, seed });

  const localStateRef = useRef(localState);
  localStateRef.current = localState;
  const roomStateRef = useRef(room.state);
  roomStateRef.current = room.state;

  const enter = useCallback((nextCode: string, nextSeed: SharedBase | null) => {
    setSeed(nextSeed);
    setCode(nextCode);
    setNotice(null);
    saveTableRoom({ code: nextCode, n: nextSeed?.n ?? 0, state: nextSeed?.state ?? null, savedAt: Date.now() });
  }, []);

  // sala de antes de recarregar a página: volta sozinha, já com o último estado
  useEffect(() => {
    if (!syncUrl) return;
    let cancelled = false;
    loadTableRoom().then((saved) => {
      if (cancelled || !saved) return;
      setSeed(saved.state ? { n: saved.n, state: saved.state } : null);
      setCode(saved.code);
      setResumedAt(Date.now());
    });
    return () => {
      cancelled = true;
    };
  }, [syncUrl]);

  // guarda o último estado confirmado (pra voltar ao recarregar e pra recriar a sala se o servidor a perder)
  useEffect(() => {
    if (!code || !room.base) return;
    const base = room.base;
    const timer = setTimeout(
      () => saveTableRoom({ code, n: base.n, state: base.state, savedAt: Date.now() }),
      SAVE_DELAY_MS
    );
    return () => clearTimeout(timer);
  }, [code, room.base]);

  /** Sai da sala (só esta tela): fica com o último estado da sala como contador local. */
  const leave = useCallback(() => {
    const last = roomStateRef.current;
    if (last) localDispatch({ type: "RESTORE_GAME", state: last });
    setCode(null);
    setSeed(null);
    saveTableRoom(null);
  }, [localDispatch]);

  // sala encerrada, sumiu, ou aberta em outra aba: sai e avisa
  useEffect(() => {
    const reason = room.problem ? NOTICE_BY_PROBLEM[room.problem] : null;
    if (!code || !reason) return;
    leave();
    setNotice(reason);
  }, [code, room.problem, leave]);

  /** Cria uma sala com o jogo que está na mesa e entra nela como tela de mesa. */
  const create = useCallback(async () => {
    if (!syncUrl) return;
    setCreating(true);
    setCreateError(null);
    try {
      const clientId = await loadClientId("table");
      const initial = localStateRef.current;
      const created = await createRoom(syncUrl, clientId, initial);
      await saveRoomToken(created.code, created.token);
      enter(created.code, { n: 0, state: initial });
    } catch (error) {
      setCreateError(`Não deu pra criar a sala: ${(error as Error).message}.`);
    } finally {
      setCreating(false);
    }
  }, [syncUrl, enter]);

  /** Abre uma sala que já existe (pelo código) nesta tela de mesa. */
  const open = useCallback((roomCode: string) => enter(roomCode, null), [enter]);

  /** Encerra a sala pra todos os aparelhos; esta tela fica com o último estado. Só com a conexão de pé. */
  const closeForAll = useCallback((): boolean => {
    if (!room.closeRoom()) return false;
    leave();
    return true;
  }, [room, leave]);

  const lifeLockedBy = useCallback(
    (playerId: string): LifeLockHolder => (code ? room.lifeLockHolder(playerId) : null),
    [code, room]
  );

  return {
    /** Sincronização disponível nesta instalação (web publicado, ou EXPO_PUBLIC_SYNC_URL configurado). */
    available: room.available,
    /** esta tela está numa sala (o estado do jogo é o da sala) */
    active: code !== null,
    code,
    status: room.status,
    /** estado da sala (null enquanto não chegou) */
    state: room.state,
    dispatch: room.dispatch,
    peers: room.peers,
    clientId: room.clientId,
    pendingCount: room.pendingCount,
    lifeLockedBy,
    create,
    creating,
    createError,
    open,
    leave,
    closeForAll,
    notice,
    clearNotice: useCallback(() => setNotice(null), []),
    resumedAt,
  };
}

export type TableRoom = ReturnType<typeof useTableRoom>;
