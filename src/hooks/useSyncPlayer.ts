import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { GameAction, gameReducer } from "@/context/gameReducer";
import { GameState } from "@/types/game";
import { LifeLocks, PlayerIncoming, RoomKind, SharedOp, SyncPeer, SyncStatus } from "@/types/sync";
import { HOST_LOCK_OWNER, canEditLife, lifeLockOwner, lifeLocksToLocalClock, nextLifeLockExpiry, pruneLifeLocks } from "@/utils/lifeLocks";
import { isAllowedSharedAction } from "@/utils/remoteActions";
import { SharedBase, applySharedOp, nextOpStep, replaySharedOps } from "@/utils/sharedRoom";
import { getSyncUrl } from "@/utils/syncConfig";
import { SyncSocket, openSyncSocket } from "@/utils/syncSocket";
import { SavedSeat, loadClientId, loadRoomToken, loadSeat, saveRoomToken, saveSeat } from "@/utils/syncStorage";

/** Por que o celular não está acompanhando a sala (null = tudo certo). */
export type SyncPlayerProblem = "room-not-found" | "closed" | "replaced" | "host-away" | null;

/** Quem está mexendo na vida do jogador deste celular agora, bloqueando este aparelho (null = livre). */
export type LifeLockHolder = "host" | "other-phone" | null;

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
  // a mesa recarregou ou começou jogo com mais lugares (ids novos): fica no mesmo lugar da mesa
  return state.players[seat.seatIndex]?.id ?? null;
}

/**
 * Celular do jogador numa sala. Funciona nos dois tipos de sala (o servidor diz qual no `welcome`):
 *
 * - **Sala da mesa:** recebe o estado inteiro da mesa e manda as ações do próprio painel; a mesa aplica e confirma (acks).
 * - **Sala sem mesa:** não existe dono do estado. O servidor põe as ações de todos os celulares numa sequência única
 *   (n = 1, 2, 3...) com o horário dele, e cada celular aplica a sequência com o mesmo gameReducer, chegando no mesmo
 *   estado. Quem entra ou volta recebe a foto mais recente + as ações depois dela. De tempos em tempos o servidor pede
 *   uma foto nova a este celular. A trava da vida é decidida pelo servidor.
 *
 * Nos dois casos as ações aparecem na hora (aplicadas por cima do último estado confirmado) e saem da fila quando
 * confirmadas. Se a conexão cair, as que faltam são reenviadas; repetidas são ignoradas. Mudança de vida com a trava
 * na mão de outro (a mesa ou outro celular) nem sai daqui: dispatch devolve false.
 */
export function useSyncPlayer(code: string | null) {
  const syncUrl = getSyncUrl();
  const [clientId, setClientId] = useState<string | null>(null);
  const [status, setStatus] = useState<SyncStatus>("off");
  const [problem, setProblem] = useState<SyncPlayerProblem>(null);
  const [kind, setKind] = useState<RoomKind | null>(null);
  // estado confirmado: o último publicado pela mesa, ou (sem mesa) a sequência do servidor aplicada até aqui
  const [baseState, setBaseState] = useState<GameState | null>(null);
  // diferença de relógio: mesa/servidor − este aparelho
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
  const seatPlayerId = resolveSeat(savedSeat, baseState);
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

  const setShared = (next: SharedBase) => {
    sharedRef.current = next;
    setBaseState(next.state);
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
    setKind(null);
    setBaseState(null);
    setLifeLocks({});
    setPeers([]);
    sharedRef.current = null;
    tokenRef.current = null;
    updatePending([]);
    let cancelled = false;
    loadRoomToken(code).then((token) => {
      if (!cancelled && token) tokenRef.current = token;
    });

    const applyOp = (op: SharedOp) => {
      const base = sharedRef.current;
      if (!base) return;
      const step = nextOpStep(base, op);
      if (step === "gap") {
        socketRef.current?.send({ t: "resync" });
        return;
      }
      if (step === "apply") {
        setShared({ n: op.n, state: applySharedOp(base.state, op, gameReducer, isAllowedSharedAction) });
      }
      if (op.clientId === clientId) dropConfirmed(op.seq);
      if (op.lifeLocks) {
        setOffset(op.at);
        setLifeLocks(lifeLocksToLocalClock(op.lifeLocks, offsetRef.current));
      }
    };

    const socket = openSyncSocket<PlayerIncoming>({
      url: () => {
        const token = tokenRef.current;
        return `${syncUrl}?role=player&code=${code}&client=${clientId}${token ? `&token=${token}` : ""}`;
      },
      onStatus: setStatus,
      shouldRetry: (closeCode) => {
        if (closeCode === REPLACED_CLOSE_CODE) setProblem("replaced");
        return !FINAL_CLOSE_CODES.has(closeCode);
      },
      onMessage: (message) => {
        switch (message.t) {
          case "welcome":
            if (message.kind === "shared") {
              setKind("shared");
              setProblem(null);
              setOffset(message.now);
              if (tokenRef.current !== message.token) {
                tokenRef.current = message.token;
                saveRoomToken(code, message.token);
              }
              // depois de recarregar a página a fila começa vazia: continua a numeração de onde o servidor parou
              seqRef.current = Math.max(seqRef.current, message.ack);
              dropConfirmed(message.ack);
              // o servidor reiniciou e perdeu a sala: este celular manda o estado que tinha
              const base = sharedRef.current;
              if (!message.hasState && base) socketRef.current?.send({ t: "snapshot", n: base.n, state: base.state });
            } else {
              setKind("host");
              setProblem(message.hostOnline ? null : "host-away");
            }
            socketRef.current?.send({ t: "hello", playerId: seatRef.current });
            resendPending();
            break;
          case "state": {
            const ack = message.acks?.[clientId] ?? 0;
            seqRef.current = Math.max(seqRef.current, ack);
            dropConfirmed(ack);
            const offset = message.sentAt - Date.now();
            offsetRef.current = offset;
            setClockOffset(offset);
            setLifeLocks(lifeLocksToLocalClock(message.lifeLocks ?? {}, offset));
            setBaseState(message.state);
            setProblem(null);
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
            // recusada (vida na mão de outro celular) ou repetida: sai da fila e o número volta
            dropConfirmed(message.seq);
            if (message.lifeLocks && typeof message.now === "number") {
              setOffset(message.now);
              setLifeLocks(lifeLocksToLocalClock(message.lifeLocks, offsetRef.current));
            }
            break;
          case "need-snapshot": {
            const base = sharedRef.current;
            if (base) socketRef.current?.send({ t: "snapshot", n: base.n, state: base.state });
            break;
          }
          case "peers":
            setPeers(message.peers);
            break;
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
      cancelled = true;
      socket.close();
      socketRef.current = null;
      setStatus("off");
    };
  }, [code, clientId, syncUrl]);

  // trocou de lugar: avisa a sala (só valem ações deste celular sobre este painel)
  useEffect(() => {
    socketRef.current?.send({ t: "hello", playerId: seatPlayerId });
  }, [seatPlayerId]);

  // a mesa recarregou e o id do lugar mudou: guarda o id novo
  useEffect(() => {
    if (code && seatPlayerId && baseState && savedSeat && savedSeat.playerId !== seatPlayerId) {
      const seatIndex = baseState.players.findIndex((player) => player.id === seatPlayerId);
      const remapped = { playerId: seatPlayerId, seatIndex };
      setSavedSeat(remapped);
      saveSeat(code, remapped);
    }
  }, [seatPlayerId, code, baseState, savedSeat]);

  const chooseSeat = useCallback(
    (playerId: string | null) => {
      if (!code) return;
      const seatIndex = baseState?.players.findIndex((player) => player.id === playerId) ?? -1;
      const seat = playerId && seatIndex >= 0 ? { playerId, seatIndex } : null;
      setSavedSeat(seat);
      saveSeat(code, seat);
    },
    [code, baseState]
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

  const lifeLocksRef = useRef(lifeLocks);
  lifeLocksRef.current = lifeLocks;

  /** Devolve false quando a ação não foi enviada (sem estado ainda, ou vida travada por outro). */
  const dispatch = useCallback((action: GameAction): boolean => {
    if (!baseState || !clientId) return false;
    if (action.type === "ADJUST_LIFE" && !canEditLife(lifeLocksRef.current, action.playerId, clientId, Date.now())) return false;
    seqRef.current += 1;
    // 📱 e o horário estimado da mesa/servidor só valem pra mostrar na hora: quem confirma carimba de novo
    const item = { seq: seqRef.current, action: { ...action, fromPhone: true, at: Date.now() + offsetRef.current } };
    updatePending([...pendingRef.current, item]);
    socketRef.current?.send({ t: "action", seq: item.seq, action: item.action });
    return true;
  }, [baseState, clientId]);

  const lifeLockOwnerId = seatPlayerId ? lifeLockOwner(lifeLocks, seatPlayerId, Date.now()) : null;
  const lifeLockedBy: LifeLockHolder =
    lifeLockOwnerId === null || lifeLockOwnerId === clientId
      ? null
      : lifeLockOwnerId === HOST_LOCK_OWNER
        ? "host"
        : "other-phone";

  // o que aparece na tela: último estado confirmado + ações ainda não confirmadas (resposta imediata ao toque)
  const state = useMemo(() => {
    if (!baseState) return null;
    const withPending = pending.reduce((current, item) => gameReducer(current, item.action), baseState);
    // cronômetro do turno no relógio deste aparelho
    return withPending.turnStartedAt === null
      ? withPending
      : { ...withPending, turnStartedAt: withPending.turnStartedAt - clockOffset };
  }, [baseState, pending, clockOffset]);

  return {
    available: syncUrl !== null,
    status,
    problem,
    /** "shared" = sala sem mesa: este celular também pode começar jogo novo, sortear o 1º e mudar opções */
    kind,
    state,
    seatPlayerId,
    seatLoaded,
    /** celulares na sala e o lugar de cada um (só na sala sem mesa; na sala da mesa quem vê é a mesa) */
    peers,
    clientId,
    pendingCount: pending.length,
    lifeLockedBy,
    chooseSeat,
    dispatch,
  };
}

export type SyncPlayer = ReturnType<typeof useSyncPlayer>;
