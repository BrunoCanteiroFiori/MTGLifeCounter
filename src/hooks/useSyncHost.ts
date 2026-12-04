import React, { useCallback, useEffect, useRef, useState } from "react";

import { GameAction } from "@/context/gameReducer";
import { GameState } from "@/types/game";
import { HostIncoming, SavedHostRoom, SyncPeer, SyncStatus } from "@/types/sync";
import { isAllowedRemoteAction } from "@/utils/remoteActions";
import { getSyncUrl } from "@/utils/syncConfig";
import { SyncSocket, openSyncSocket } from "@/utils/syncSocket";
import { loadHostRoom, saveHostRoom } from "@/utils/syncStorage";

/** Código de fechamento do servidor quando a mesma sala foi aberta em outra aba/aparelho. */
const REPLACED_BY_OTHER_HOST = 4001;

/**
 * Mesa central como dona da sala: publica o estado do jogo a cada mudança e aplica as ações que chegam
 * dos celulares (só as permitidas pra cada um; ver isAllowedRemoteAction). A sala volta sozinha se a
 * página recarregar, com o mesmo código, então o QR na mesa continua valendo.
 */
export function useSyncHost(state: GameState, dispatch: React.Dispatch<GameAction>) {
  const syncUrl = getSyncUrl();
  const [active, setActive] = useState(false);
  const [room, setRoom] = useState<SavedHostRoom | null>(null);
  const [status, setStatus] = useState<SyncStatus>("off");
  const [peers, setPeers] = useState<SyncPeer[]>([]);
  // muda quando alguma ação é confirmada, mesmo se ela não mexeu no estado (ex: recusada): o celular precisa do ack
  const [ackVersion, setAckVersion] = useState(0);

  const stateRef = useRef(state);
  stateRef.current = state;
  const roomRef = useRef<SavedHostRoom | null>(null);
  const acksRef = useRef<Record<string, number>>({});
  const socketRef = useRef<SyncSocket | null>(null);

  const publish = useCallback(() => {
    socketRef.current?.send({ t: "state", state: stateRef.current, acks: acksRef.current, sentAt: Date.now() });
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
        if (isAllowedRemoteAction(message.action, message.playerId, stateRef.current)) dispatch(message.action);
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
      shouldRetry: (code) => code !== REPLACED_BY_OTHER_HOST,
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
  }, [active, syncUrl, dispatch, publish]);

  // estado novo (ou ack novo): manda pros celulares
  useEffect(() => {
    if (status === "online" && room) publish();
  }, [state, ackVersion, status, room, publish]);

  const start = useCallback(() => setActive(true), []);

  const stop = useCallback(() => {
    socketRef.current?.send({ t: "close" });
    roomRef.current = null;
    acksRef.current = {};
    setRoom(null);
    setActive(false);
    saveHostRoom(null);
  }, []);

  return {
    /** Sincronização disponível nesta instalação (web publicado, ou EXPO_PUBLIC_SYNC_URL configurado). */
    available: syncUrl !== null,
    active,
    status,
    code: room?.code ?? null,
    peers,
    start,
    stop,
  };
}

export type SyncHost = ReturnType<typeof useSyncHost>;
