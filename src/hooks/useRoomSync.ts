import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { GameAction, gameReducer } from "@/context/gameReducer";
import { GameState } from "@/types/game";
import { LifeLocks, RoomIncoming, SharedOp, SyncPeer, SyncStatus } from "@/types/sync";
import { canEditLife, lifeLockOwner, lifeLocksToLocalClock, nextLifeLockExpiry, pruneLifeLocks } from "@/utils/lifeLocks";
import { isAllowedSharedAction } from "@/utils/remoteActions";
import { SharedBase, TABLE_SEAT, applySharedOp, nextOpStep, replaySharedOps } from "@/utils/sharedRoom";
import { getSyncUrl } from "@/utils/syncConfig";
import { SyncSocket, openSyncSocket } from "@/utils/syncSocket";
import { SavedSeat, loadClientId, loadRoomToken, loadSeat, saveRoomToken, saveSeat } from "@/utils/syncStorage";

/**
 * Por que o aparelho não está acompanhando a sala (null = tudo certo). "lost": o servidor perdeu a sala (reiniciou) e
 * este aparelho não tem estado pra mandar; espera outro aparelho trazer o dele.
 */
export type RoomProblem = "room-not-found" | "closed" | "closed-by-admin" | "replaced" | "lost" | null;

/** Quem está mexendo na vida de um jogador agora, bloqueando este aparelho (null = livre). */
export type LifeLockHolder = "table" | "other-phone" | null;

export interface RoomSyncOptions {
  /** Este aparelho é a tela de mesa: mexe em qualquer painel e não escolhe lugar. */
  asTable?: boolean;
  /** Último estado confirmado que este aparelho já tinha (a mesa guarda ao recarregar a página). */
  seed?: SharedBase | null;
}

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
  // jogo novo com outros lugares (ids novos): fica no mesmo lugar da mesa
  return state.players[seat.seatIndex]?.id ?? null;
}

/**
 * Aparelho numa sala (celular de um jogador ou tela de mesa). O servidor é a fonte da verdade: ele põe as ações de
 * todos os aparelhos numa sequência única (n = 1, 2, 3...) com o horário dele, e cada aparelho aplica a sequência com
 * o mesmo gameReducer, chegando no mesmo estado. Quem entra ou volta recebe a foto mais recente + as ações depois
 * dela. De tempos em tempos o servidor pede uma foto nova. A trava da vida é decidida pelo servidor.
 *
 * As ações aparecem na hora (aplicadas por cima do último estado confirmado) e saem da fila quando voltam na
 * sequência. Sem conexão, o aparelho segue mexendo e as ações vão quando ela voltar; repetidas são ignoradas. Ação
 * que este lugar não pode fazer, ou mudança de vida com a trava na mão de outro aparelho, nem sai daqui: dispatch
 * devolve false.
 */
export function useRoomSync(code: string | null, options: RoomSyncOptions = {}) {
  const asTable = options.asTable ?? false;
  const syncUrl = getSyncUrl();
  const [clientId, setClientId] = useState<string | null>(null);
  const [status, setStatus] = useState<SyncStatus>("off");
  // o problema vale só pra sala em que aconteceu (trocar de sala não pode herdar o "encerrada" da anterior)
  const [problemOf, setProblemOf] = useState<{ code: string; problem: RoomProblem } | null>(null);
  const problem = problemOf && problemOf.code === code ? problemOf.problem : null;
  // estado confirmado: a sequência do servidor aplicada até a ação `n`
  const [base, setBase] = useState<SharedBase | null>(null);
  // diferença de relógio: servidor − este aparelho
  const [clockOffset, setClockOffset] = useState(0);
  const [pending, setPending] = useState<PendingAction[]>([]);
  const [savedSeat, setSavedSeat] = useState<SavedSeat | null>(null);
  const [seatLoaded, setSeatLoaded] = useState(false);
  const [peers, setPeers] = useState<SyncPeer[]>([]);
  // travas de vida já no relógio deste aparelho
  const [lifeLocks, setLifeLocks] = useState<LifeLocks>({});

  const socketRef = useRef<SyncSocket | null>(null);
  const pendingRef = useRef<PendingAction[]>([]);
  const seqRef = useRef(0);
  const offsetRef = useRef(0);
  const sharedRef = useRef<SharedBase | null>(null);
  const tokenRef = useRef<string | null>(null);
  const seedRef = useRef(options.seed ?? null);
  seedRef.current = options.seed ?? null;
  const baseState = base?.state ?? null;
  const seatPlayerId = asTable ? TABLE_SEAT : resolveSeat(savedSeat, baseState);
  const seatRef = useRef<string | null>(null);
  seatRef.current = seatPlayerId;

  const updatePending = (next: PendingAction[]) => {
    pendingRef.current = next;
    setPending(next);
  };

  const dropConfirmed = (ack: number) => {
    if (pendingRef.current.some((item) => item.seq <= ack)) updatePending(pendingRef.current.filter((item) => item.seq > ack));
  };

  const resendPending = () => {
    for (const item of pendingRef.current) socketRef.current?.send({ t: "action", seq: item.seq, action: item.action });
  };

  const setOffset = (serverNow: number) => {
    const offset = serverNow - Date.now();
    offsetRef.current = offset;
    setClockOffset(offset);
  };

  const setShared = (next: SharedBase | null) => {
    sharedRef.current = next;
    setBase(next);
  };

  useEffect(() => {
    loadClientId(asTable ? "table" : "player").then(setClientId);
  }, [asTable]);

  useEffect(() => {
    setSeatLoaded(false);
    setSavedSeat(null);
    if (!code || asTable) return;
    let cancelled = false;
    loadSeat(code).then((seat) => {
      if (cancelled) return;
      setSavedSeat(seat);
      setSeatLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [code, asTable]);

  // saiu da sala: esquece o problema (voltar pro mesmo código depois começa limpo)
  useEffect(() => {
    if (!code) setProblemOf(null);
  }, [code]);

  useEffect(() => {
    if (!code || !clientId || !syncUrl) return;
    const setProblem = (next: RoomProblem) => setProblemOf({ code, problem: next });
    setProblem(null);
    setLifeLocks({});
    setPeers([]);
    setShared(seedRef.current);
    tokenRef.current = null;
    seqRef.current = 0;
    updatePending([]);
    let cancelled = false;
    let socket: SyncSocket | null = null;

    const sendSnapshot = () => {
      const current = sharedRef.current;
      if (current) socketRef.current?.send({ t: "snapshot", n: current.n, state: current.state });
    };

    const applyOp = (op: SharedOp) => {
      const current = sharedRef.current;
      if (!current) return;
      const step = nextOpStep(current, op);
      if (step === "gap") {
        socketRef.current?.send({ t: "resync" });
        return;
      }
      if (step === "apply") {
        setShared({ n: op.n, state: applySharedOp(current.state, op, gameReducer, isAllowedSharedAction) });
      }
      if (op.clientId === clientId) dropConfirmed(op.seq);
      if (op.lifeLocks) {
        setOffset(op.at);
        setLifeLocks(lifeLocksToLocalClock(op.lifeLocks, offsetRef.current));
      }
    };

    const onMessage = (message: RoomIncoming) => {
      switch (message.t) {
        case "welcome": {
          setOffset(message.now);
          if (tokenRef.current !== message.token) {
            tokenRef.current = message.token;
            saveRoomToken(code, message.token);
          }
          // depois de recarregar a página a fila começa vazia: continua a numeração de onde o servidor parou
          seqRef.current = Math.max(seqRef.current, message.ack);
          dropConfirmed(message.ack);
          if (!message.hasState) {
            // o servidor reiniciou e perdeu a sala: este aparelho manda o estado que tinha (ou espera quem tenha)
            if (sharedRef.current) sendSnapshot();
            else setProblem("lost");
          }
          socketRef.current?.send({ t: "hello", playerId: seatRef.current });
          resendPending();
          break;
        }
        case "sync":
          setOffset(message.now);
          setShared(replaySharedOps({ n: message.n, state: message.state }, message.ops, gameReducer, isAllowedSharedAction));
          for (const op of message.ops) if (op.clientId === clientId) dropConfirmed(op.seq);
          setLifeLocks(lifeLocksToLocalClock(message.lifeLocks ?? {}, offsetRef.current));
          setProblem(null);
          break;
        case "op":
          applyOp(message);
          break;
        case "ack":
          // recusada (vida na mão de outro aparelho) ou repetida: sai da fila e o número volta
          dropConfirmed(message.seq);
          if (message.lifeLocks && typeof message.now === "number") {
            setOffset(message.now);
            setLifeLocks(lifeLocksToLocalClock(message.lifeLocks, offsetRef.current));
          }
          break;
        case "need-snapshot":
          sendSnapshot();
          break;
        case "peers":
          setPeers(message.peers);
          break;
        case "closed":
          setProblem(message.by === "admin" ? "closed-by-admin" : "closed");
          break;
        case "error":
          if (message.code === "room-not-found") setProblem("room-not-found");
          break;
      }
    };

    // o token (se este aparelho já esteve na sala) vai no endereço: se o servidor perdeu a sala, recria com o mesmo código
    loadRoomToken(code).then((token) => {
      if (cancelled) return;
      tokenRef.current = token;
      socket = openSyncSocket<RoomIncoming>({
        url: () => {
          const current = tokenRef.current;
          return `${syncUrl}?code=${code}&client=${clientId}${asTable ? "&table=1" : ""}${current ? `&token=${current}` : ""}`;
        },
        onStatus: setStatus,
        shouldRetry: (closeCode) => {
          if (closeCode === REPLACED_CLOSE_CODE) setProblem("replaced");
          return !FINAL_CLOSE_CODES.has(closeCode);
        },
        onMessage,
      });
      socketRef.current = socket;
    });
    return () => {
      cancelled = true;
      socket?.close();
      socketRef.current = null;
      setStatus("off");
    };
  }, [code, clientId, syncUrl, asTable]);

  // trocou de lugar: avisa a sala (só valem ações deste celular sobre este painel)
  useEffect(() => {
    socketRef.current?.send({ t: "hello", playerId: seatPlayerId });
  }, [seatPlayerId]);

  // jogo novo mudou o id do lugar: guarda o id novo
  useEffect(() => {
    if (asTable || !code || !seatPlayerId || !baseState || !savedSeat || savedSeat.playerId === seatPlayerId) return;
    const seatIndex = baseState.players.findIndex((player) => player.id === seatPlayerId);
    const remapped = { playerId: seatPlayerId, seatIndex };
    setSavedSeat(remapped);
    saveSeat(code, remapped);
  }, [asTable, seatPlayerId, code, baseState, savedSeat]);

  const chooseSeat = useCallback(
    (playerId: string | null) => {
      if (!code || asTable) return;
      const seatIndex = baseState?.players.findIndex((player) => player.id === playerId) ?? -1;
      const seat = playerId && seatIndex >= 0 ? { playerId, seatIndex } : null;
      setSavedSeat(seat);
      saveSeat(code, seat);
    },
    [code, asTable, baseState]
  );

  // trava venceu: libera os botões sem esperar aviso
  useEffect(() => {
    const expiry = nextLifeLockExpiry(lifeLocks);
    if (expiry === null) return;
    const timer = setTimeout(
      () => setLifeLocks((current) => pruneLifeLocks(current, Date.now())),
      Math.max(0, expiry - Date.now()) + 20
    );
    return () => clearTimeout(timer);
  }, [lifeLocks]);

  // o que aparece na tela, sem o ajuste do cronômetro: último estado confirmado + ações ainda não confirmadas
  const projected = useMemo(
    () => (baseState ? pending.reduce((current, item) => gameReducer(current, item.action), baseState) : null),
    [baseState, pending]
  );

  const lifeLocksRef = useRef(lifeLocks);
  lifeLocksRef.current = lifeLocks;
  const projectedRef = useRef(projected);
  projectedRef.current = projected;

  /** Devolve false quando a ação não foi enviada (sem estado ainda, lugar sem permissão, ou vida travada por outro). */
  const dispatch = useCallback(
    (action: GameAction): boolean => {
      const current = projectedRef.current;
      if (!current || !clientId) return false;
      if (!isAllowedSharedAction(action, seatRef.current, current)) return false;
      if (action.type === "ADJUST_LIFE" && !canEditLife(lifeLocksRef.current, action.playerId, clientId, Date.now())) return false;
      seqRef.current += 1;
      // 📱 e o horário estimado do servidor só valem pra mostrar na hora: o servidor carimba de novo
      const item = { seq: seqRef.current, action: { ...action, fromPhone: !asTable, at: Date.now() + offsetRef.current } };
      updatePending([...pendingRef.current, item]);
      socketRef.current?.send({ t: "action", seq: item.seq, action: item.action });
      return true;
    },
    [clientId, asTable]
  );

  /** Encerra a sala pra todos os aparelhos (só com a conexão de pé). */
  const closeRoom = useCallback((): boolean => socketRef.current?.send({ t: "close" }) ?? false, []);

  /** Quem está com a vida do jogador agora, se não for este aparelho. */
  const lifeLockHolder = useCallback(
    (playerId: string): LifeLockHolder => {
      const owner = lifeLockOwner(lifeLocks, playerId, Date.now());
      if (owner === null || owner === clientId) return null;
      return peers.some((peer) => peer.clientId === owner && peer.table) ? "table" : "other-phone";
    },
    [lifeLocks, clientId, peers]
  );

  // cronômetro do turno no relógio deste aparelho
  const state = useMemo(
    () =>
      !projected || projected.turnStartedAt === null
        ? projected
        : { ...projected, turnStartedAt: projected.turnStartedAt - clockOffset },
    [projected, clockOffset]
  );

  return {
    available: syncUrl !== null,
    status,
    problem,
    state,
    /** último estado confirmado pelo servidor (a mesa guarda pra voltar depois de recarregar) */
    base,
    seatPlayerId,
    seatLoaded,
    /** aparelhos na sala e o lugar de cada um */
    peers,
    clientId,
    pendingCount: pending.length,
    lifeLockHolder,
    chooseSeat,
    dispatch,
    closeRoom,
  };
}

export type RoomSync = ReturnType<typeof useRoomSync>;
