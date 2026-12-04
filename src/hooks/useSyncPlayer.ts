import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { GameAction, gameReducer } from "@/context/gameReducer";
import { GameState } from "@/types/game";
import { PlayerIncoming, SyncStatus } from "@/types/sync";
import { getSyncUrl } from "@/utils/syncConfig";
import { SyncSocket, openSyncSocket } from "@/utils/syncSocket";
import { SavedSeat, loadClientId, loadSeat, saveSeat } from "@/utils/syncStorage";

/** Por que o celular não está acompanhando a mesa (null = tudo certo). */
export type SyncPlayerProblem = "room-not-found" | "closed" | "replaced" | "host-away" | null;

interface PendingAction {
  seq: number;
  action: GameAction;
}

/** Fechamentos do servidor que não adianta tentar de novo: sala encerrada, aparelho aberto em outra aba, pedido inválido. */
const FINAL_CLOSE_CODES = new Set([4000, 4001, 4400]);
/** Este aparelho abriu a mesma sala em outra aba: a conexão nova derruba a velha. */
const REPLACED_CLOSE_CODE = 4001;

function resolveSeat(seat: SavedSeat | null, state: GameState | null): string | null {
  if (!seat || !state) return null;
  if (state.players.some((player) => player.id === seat.playerId)) return seat.playerId;
  // a mesa recarregou (ids novos): fica no mesmo lugar da mesa
  return state.players[seat.seatIndex]?.id ?? null;
}

/**
 * Celular do jogador numa sala: recebe o estado da mesa e manda as ações do próprio painel.
 * As ações aparecem na hora (aplicadas por cima do último estado da mesa) e somem da fila quando a
 * mesa confirma (acks). Se a conexão cair, as que faltam são reenviadas; a mesa ignora repetidas.
 */
export function useSyncPlayer(code: string | null) {
  const syncUrl = getSyncUrl();
  const [clientId, setClientId] = useState<string | null>(null);
  const [status, setStatus] = useState<SyncStatus>("off");
  const [problem, setProblem] = useState<SyncPlayerProblem>(null);
  const [hostState, setHostState] = useState<GameState | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [pending, setPending] = useState<PendingAction[]>([]);
  const [savedSeat, setSavedSeat] = useState<SavedSeat | null>(null);
  const [seatLoaded, setSeatLoaded] = useState(false);

  const socketRef = useRef<SyncSocket | null>(null);
  const pendingRef = useRef<PendingAction[]>([]);
  const seqRef = useRef(0);
  const seatPlayerId = resolveSeat(savedSeat, hostState);
  const seatRef = useRef<string | null>(null);
  seatRef.current = seatPlayerId;

  const updatePending = (next: PendingAction[]) => {
    pendingRef.current = next;
    setPending(next);
  };

  const resendPending = () => {
    for (const item of pendingRef.current) socketRef.current?.send({ t: "action", seq: item.seq, action: item.action });
  };

  useEffect(() => {
    loadClientId().then(setClientId);
  }, []);

  useEffect(() => {
    setSeatLoaded(false);
    setSavedSeat(null);
    if (!code) return;
    let cancelled = false;
    loadSeat(code).then((seat) => {
      if (cancelled) return;
      setSavedSeat(seat);
      setSeatLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [code]);

  useEffect(() => {
    if (!code || !clientId || !syncUrl) return;
    setProblem(null);
    setHostState(null);
    updatePending([]);

    const socket = openSyncSocket<PlayerIncoming>({
      url: () => `${syncUrl}?role=player&code=${code}&client=${clientId}`,
      onStatus: setStatus,
      shouldRetry: (closeCode) => {
        if (closeCode === REPLACED_CLOSE_CODE) setProblem("replaced");
        return !FINAL_CLOSE_CODES.has(closeCode);
      },
      onMessage: (message) => {
        switch (message.t) {
          case "welcome":
            setProblem(message.hostOnline ? null : "host-away");
            socketRef.current?.send({ t: "hello", playerId: seatRef.current });
            resendPending();
            break;
          case "state": {
            const ack = message.acks?.[clientId] ?? 0;
            // depois de recarregar a página a fila começa vazia: continua a numeração de onde a mesa parou
            seqRef.current = Math.max(seqRef.current, ack);
            updatePending(pendingRef.current.filter((item) => item.seq > ack));
            setClockOffset(message.sentAt - Date.now());
            setHostState(message.state);
            setProblem(null);
            break;
          }
          case "host":
            setProblem(message.online ? null : "host-away");
            if (message.online) resendPending();
            break;
          case "closed":
            setProblem("closed");
            break;
          case "error":
            if (message.code === "room-not-found") setProblem("room-not-found");
            break;
        }
      },
    });
    socketRef.current = socket;
    return () => {
      socket.close();
      socketRef.current = null;
      setStatus("off");
    };
  }, [code, clientId, syncUrl]);

  // trocou de lugar: avisa a mesa (que só aceita ações deste celular sobre este painel)
  useEffect(() => {
    socketRef.current?.send({ t: "hello", playerId: seatPlayerId });
  }, [seatPlayerId]);

  // a mesa recarregou e o id do lugar mudou: guarda o id novo
  useEffect(() => {
    if (code && seatPlayerId && hostState && savedSeat && savedSeat.playerId !== seatPlayerId) {
      const seatIndex = hostState.players.findIndex((player) => player.id === seatPlayerId);
      const remapped = { playerId: seatPlayerId, seatIndex };
      setSavedSeat(remapped);
      saveSeat(code, remapped);
    }
  }, [seatPlayerId, code, hostState, savedSeat]);

  const chooseSeat = useCallback(
    (playerId: string | null) => {
      if (!code) return;
      const seatIndex = hostState?.players.findIndex((player) => player.id === playerId) ?? -1;
      const seat = playerId && seatIndex >= 0 ? { playerId, seatIndex } : null;
      setSavedSeat(seat);
      saveSeat(code, seat);
    },
    [code, hostState]
  );

  const dispatch = useCallback((action: GameAction) => {
    if (!hostState) return;
    seqRef.current += 1;
    const item = { seq: seqRef.current, action };
    updatePending([...pendingRef.current, item]);
    socketRef.current?.send({ t: "action", seq: item.seq, action });
  }, [hostState]);

  // o que aparece na tela: último estado da mesa + ações ainda não confirmadas (resposta imediata ao toque)
  const state = useMemo(() => {
    if (!hostState) return null;
    const withPending = pending.reduce((current, item) => gameReducer(current, item.action), hostState);
    // cronômetro do turno no relógio deste aparelho
    return withPending.turnStartedAt === null
      ? withPending
      : { ...withPending, turnStartedAt: withPending.turnStartedAt - clockOffset };
  }, [hostState, pending, clockOffset]);

  return {
    available: syncUrl !== null,
    status,
    problem,
    state,
    seatPlayerId,
    seatLoaded,
    pendingCount: pending.length,
    chooseSeat,
    dispatch,
  };
}
