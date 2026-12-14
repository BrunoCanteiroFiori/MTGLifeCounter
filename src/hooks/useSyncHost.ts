import React, { useCallback, useEffect, useRef, useState } from "react";

import { LIFE_EDIT_LOCK_MS } from "@/constants/defaults";
import { GameAction } from "@/context/gameReducer";
import { GameState } from "@/types/game";
import { HostIncoming, LifeLocks, SavedHostRoom, SyncPeer, SyncStatus } from "@/types/sync";
import { HOST_LOCK_OWNER, canEditLife, lifeLockOwner, nextLifeLockExpiry, pruneLifeLocks, takeLifeLock } from "@/utils/lifeLocks";
import { isAllowedRemoteAction } from "@/utils/remoteActions";
import { getSyncUrl } from "@/utils/syncConfig";
import { SyncSocket, openSyncSocket } from "@/utils/syncSocket";
import { loadHostRoom, saveHostRoom } from "@/utils/syncStorage";

/** Código de fechamento do servidor quando a mesma sala foi aberta em outra aba/aparelho. */
const REPLACED_BY_OTHER_HOST = 4001;
/** Código de fechamento depois que a mesa passou a sala pros celulares. */
const HANDED_OFF = 4002;

/**
 * Mesa central como dona da sala: publica o estado do jogo a cada mudança e aplica as ações que chegam
 * dos celulares (só as permitidas pra cada um; ver isAllowedRemoteAction). A sala volta sozinha se a
 * página recarregar, com o mesmo código, então o QR na mesa continua valendo.
 *
 * Também guarda a trava de vida de cada jogador: quem começou a mexer na vida (a mesa ou um celular) segura a vez
 * até LIFE_EDIT_LOCK_MS depois da última mudança, e o outro lado fica bloqueado nesse meio tempo. A mesa decide
 * (é ela quem recebe tudo); as travas vão junto com o estado pros celulares mostrarem o bloqueio.
 */
export function useSyncHost(state: GameState, dispatch: React.Dispatch<GameAction>) {
  const syncUrl = getSyncUrl();
  const [active, setActive] = useState(false);
  const [room, setRoom] = useState<SavedHostRoom | null>(null);
  const [status, setStatus] = useState<SyncStatus>("off");
  const [peers, setPeers] = useState<SyncPeer[]>([]);
  // muda quando alguma ação é confirmada, mesmo se ela não mexeu no estado (ex: recusada): o celular precisa do ack
  const [ackVersion, setAckVersion] = useState(0);
  const [lifeLocks, setLifeLocksState] = useState<LifeLocks>({});

  const stateRef = useRef(state);
  stateRef.current = state;
  const roomRef = useRef<SavedHostRoom | null>(null);
  const acksRef = useRef<Record<string, number>>({});
  const socketRef = useRef<SyncSocket | null>(null);
  const lifeLocksRef = useRef<LifeLocks>({});
  const activeRef = useRef(false);
  activeRef.current = active;

  const setLifeLocks = useCallback((next: LifeLocks) => {
    lifeLocksRef.current = next;
    setLifeLocksState(next);
  }, []);

  const publish = useCallback(() => {
    socketRef.current?.send({
      t: "state",
      state: stateRef.current,
      acks: acksRef.current,
      lifeLocks: lifeLocksRef.current,
      sentAt: Date.now(),
    });
  }, []);

  // sala de antes de recarregar a página: volta sozinha
  useEffect(() => {
    if (!syncUrl) return;
    let cancelled = false;
    loadHostRoom().then((saved) => {
      if (cancelled || !saved) return;
      roomRef.current = saved;
      setRoom(saved);
      setActive(true);
    });
    return () => {
      cancelled = true;
    };
  }, [syncUrl]);

  useEffect(() => {
    if (!active || !syncUrl) return;

    const handleAction = (message: Extract<HostIncoming, { t: "action" }>) => {
      const last = acksRef.current[message.clientId] ?? 0;
      // reenvio depois de reconectar: já aplicada, só confirma de novo
      if (message.seq > last) {
        acksRef.current = { ...acksRef.current, [message.clientId]: message.seq };
        if (isAllowedRemoteAction(message.action, message.playerId, stateRef.current)) {
          // marcada como vinda do celular: aparece com 📱 no histórico; o horário que vale é o da mesa
          const action = { ...message.action, fromPhone: true, at: undefined };
          if (action.type !== "ADJUST_LIFE") {
            dispatch(action);
          } else {
            // vida sendo mexida na mesa (ou em outro celular): recusa; o celular desfaz a mudança ao receber o ack
            const now = Date.now();
            if (canEditLife(lifeLocksRef.current, action.playerId, message.clientId, now)) {
              setLifeLocks(takeLifeLock(lifeLocksRef.current, action.playerId, message.clientId, now, LIFE_EDIT_LOCK_MS));
              dispatch(action);
            }
          }
        }
      }
      setAckVersion((version) => version + 1);
    };

    const socket = openSyncSocket<HostIncoming>({
      url: () => {
        const current = roomRef.current;
        return current
          ? `${syncUrl}?role=host&code=${current.code}&token=${current.token}`
          : `${syncUrl}?role=host`;
      },
      onStatus: setStatus,
      shouldRetry: (code) => code !== REPLACED_BY_OTHER_HOST && code !== HANDED_OFF,
      onMessage: (message) => {
        switch (message.t) {
          case "room": {
            const saved = { code: message.code, token: message.token, savedAt: Date.now() };
            roomRef.current = saved;
            setRoom(saved);
            saveHostRoom(saved);
            publish();
            break;
          }
          case "peers":
            setPeers(message.peers);
            break;
          case "action":
            handleAction(message);
            break;
          default:
            break;
        }
      },
    });
    socketRef.current = socket;

    return () => {
      socket.close();
      socketRef.current = null;
      setStatus("off");
      setPeers([]);
    };
  }, [active, syncUrl, dispatch, publish, setLifeLocks]);

  // estado novo (ou ack/trava nova): manda pros celulares
  useEffect(() => {
    if (status === "online" && room) publish();
  }, [state, ackVersion, lifeLocks, status, room, publish]);

  // trava venceu: libera (e o efeito acima avisa os celulares)
  useEffect(() => {
    const expiry = nextLifeLockExpiry(lifeLocks);
    if (expiry === null) return;
    const timer = setTimeout(() => setLifeLocks(pruneLifeLocks(lifeLocksRef.current, Date.now())), Math.max(0, expiry - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [lifeLocks, setLifeLocks]);

  /**
   * A mesa vai mexer na vida do jogador: pega (ou renova) a trava e devolve true; devolve false se um celular
   * está mexendo nela agora. Sem sala aberta não há trava.
   */
  const claimLifeEdit = useCallback(
    (playerId: string) => {
      if (!activeRef.current) return true;
      const now = Date.now();
      if (!canEditLife(lifeLocksRef.current, playerId, HOST_LOCK_OWNER, now)) return false;
      setLifeLocks(takeLifeLock(lifeLocksRef.current, playerId, HOST_LOCK_OWNER, now, LIFE_EDIT_LOCK_MS));
      return true;
    },
    [setLifeLocks]
  );

  /** Um celular está mexendo na vida deste jogador agora (a mesa fica bloqueada). */
  const isLifeLockedByPhone = useCallback(
    (playerId: string) => {
      const owner = lifeLockOwner(lifeLocks, playerId, Date.now());
      return owner !== null && owner !== HOST_LOCK_OWNER;
    },
    [lifeLocks]
  );

  const start = useCallback(() => setActive(true), []);

  const leaveRoom = useCallback(() => {
    roomRef.current = null;
    acksRef.current = {};
    setLifeLocks({});
    setRoom(null);
    setActive(false);
    saveHostRoom(null);
  }, [setLifeLocks]);

  /** Encerra a sala pra todo mundo: os celulares recebem "a mesa encerrou esta sala". */
  const stop = useCallback(() => {
    socketRef.current?.send({ t: "close" });
    leaveRoom();
  }, [leaveRoom]);

  /**
   * A mesa sai e a sala continua sem ela: o servidor transforma em sala sem mesa, começando do estado atual da mesa
   * (com os acks, pra nenhuma ação de celular ser aplicada duas vezes). Os celulares seguem sozinhos com o mesmo
   * código; a mesa volta a ser um contador comum, sem sala. Só com a conexão de pé (senão o estado não chegaria).
   */
  const handOff = useCallback((): boolean => {
    const sent = socketRef.current?.send({ t: "handoff", state: stateRef.current, acks: acksRef.current }) ?? false;
    if (sent) leaveRoom();
    return sent;
  }, [leaveRoom]);

  return {
    /** Sincronização disponível nesta instalação (web publicado, ou EXPO_PUBLIC_SYNC_URL configurado). */
    available: syncUrl !== null,
    active,
    status,
    code: room?.code ?? null,
    peers,
    start,
    stop,
    handOff,
    claimLifeEdit,
    isLifeLockedByPhone,
  };
}

export type SyncHost = ReturnType<typeof useSyncHost>;
