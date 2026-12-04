import { Platform } from "react-native";

export type SocketStatus = "connecting" | "online" | "offline";

export interface SyncSocketOptions<TIncoming> {
  /** Endereço a cada tentativa (pode mudar: ex. a mesa passa a mandar código e token depois de criar a sala). */
  url: () => string;
  onMessage: (message: TIncoming) => void;
  onStatus: (status: SocketStatus) => void;
  /** Fechamento pelo servidor com este código: tenta de novo? (padrão: sim) */
  shouldRetry?: (closeCode: number) => boolean;
}

export interface SyncSocket {
  send: (message: object) => boolean;
  close: () => void;
}

const MAX_BACKOFF_MS = 15_000;

/**
 * WebSocket que reconecta sozinho (1s, 2s, 4s... até 15s) e na hora em que o app volta pra frente
 * ou a rede volta: celular bloqueado derruba a conexão e a mesa não pode depender de alguém recarregar.
 */
export function openSyncSocket<TIncoming>(options: SyncSocketOptions<TIncoming>): SyncSocket {
  let socket: WebSocket | null = null;
  let stopped = false;
  let attempt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const clearRetry = () => {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
  };

  const connect = () => {
    clearRetry();
    if (stopped) return;
    options.onStatus("connecting");
    const ws = new WebSocket(options.url());
    socket = ws;

    ws.onopen = () => {
      attempt = 0;
      options.onStatus("online");
    };
    ws.onmessage = (event) => {
      if (socket !== ws || typeof event.data !== "string") return;
      try {
        options.onMessage(JSON.parse(event.data) as TIncoming);
      } catch {
        // mensagem quebrada: ignora
      }
    };
    ws.onclose = (event) => {
      if (socket !== ws) return;
      socket = null;
      if (stopped) return;
      options.onStatus("offline");
      if (options.shouldRetry && !options.shouldRetry(event.code)) return;
      scheduleRetry();
    };
    ws.onerror = () => {
      // o onclose vem logo depois e cuida da nova tentativa
    };
  };

  const scheduleRetry = () => {
    clearRetry();
    const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt);
    attempt += 1;
    retryTimer = setTimeout(connect, delay);
  };

  /** App voltou pra frente ou a rede voltou: não espera o backoff. */
  const reconnectNow = () => {
    if (stopped || socket) return;
    attempt = 0;
    connect();
  };

  const onVisibility = () => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") reconnectNow();
  };

  const isWeb = Platform.OS === "web" && typeof window !== "undefined";
  if (isWeb) {
    window.addEventListener("online", reconnectNow);
    document.addEventListener("visibilitychange", onVisibility);
  }

  connect();

  return {
    send(message) {
      if (!socket || socket.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify(message));
      return true;
    },
    close() {
      stopped = true;
      clearRetry();
      if (isWeb) {
        window.removeEventListener("online", reconnectNow);
        document.removeEventListener("visibilitychange", onVisibility);
      }
      const ws = socket;
      socket = null;
      ws?.close(1000);
    },
  };
}
