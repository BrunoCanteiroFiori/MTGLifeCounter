import { useEffect } from "react";
import { Platform } from "react-native";

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
}

/**
 * Mantém a tela do celular acesa enquanto `enabled` (Screen Wake Lock API do navegador).
 * O navegador solta o bloqueio quando a aba sai da frente, então pede de novo ao voltar.
 * Onde não existe (navegador antigo, app nativo), não faz nada.
 */
export function useScreenWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS !== "web" || typeof navigator === "undefined") return;
    const wakeLock = (navigator as NavigatorWithWakeLock).wakeLock;
    if (!wakeLock) return;

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const request = () => {
      if (document.visibilityState !== "visible") return;
      wakeLock
        .request("screen")
        .then((lock) => {
          if (cancelled) lock.release().catch(() => undefined);
          else sentinel = lock;
        })
        .catch(() => undefined);
    };

    request();
    document.addEventListener("visibilitychange", request);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", request);
      sentinel?.release().catch(() => undefined);
    };
  }, [enabled]);
}
