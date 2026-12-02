import { Platform } from "react-native";

/** De quanto em quanto tempo o app aberto procura versão nova no servidor. */
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/** Só no build web de produção (npm run build:web); no `expo start` o service worker atrapalharia o recarregamento. */
export function canUseServiceWorker(): boolean {
  return Platform.OS === "web" && !__DEV__ && typeof navigator !== "undefined" && "serviceWorker" in navigator;
}

/**
 * Registra o service worker e avisa quando uma versão nova assumiu o controle da página.
 * O próprio service worker baixa a versão nova e assume sozinho (skipWaiting); aqui só se
 * procura atualização ao abrir, ao voltar pro app e a cada UPDATE_CHECK_INTERVAL_MS.
 * Retorna a função que desfaz os listeners.
 */
export function registerServiceWorker(onUpdateReady: () => void): () => void {
  if (!canUseServiceWorker()) return () => {};

  const container = navigator.serviceWorker;
  // primeira instalação também troca o controller; isso não é "atualização"
  const hadController = !!container.controller;
  let registration: ServiceWorkerRegistration | null = null;

  const checkForUpdate = () => {
    registration?.update().catch(() => undefined);
  };
  const pageVersion = document.querySelector('meta[name="app-version"]')?.getAttribute("content") ?? null;
  // ao trocar de service worker, pergunta a versão dele: se a página já é dessa versão (abriu agora e já veio nova), não há o que atualizar
  const handleControllerChange = () => {
    if (!hadController) return;
    container.controller?.postMessage("GET_VERSION");
  };
  const handleMessage = (event: MessageEvent) => {
    if (event.data?.type === "VERSION" && event.data.version !== pageVersion) onUpdateReady();
  };
  const handleVisibility = () => {
    if (document.visibilityState === "visible") checkForUpdate();
  };

  container.addEventListener("controllerchange", handleControllerChange);
  container.addEventListener("message", handleMessage);
  document.addEventListener("visibilitychange", handleVisibility);
  const interval = setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);

  container
    .register("/sw.js", { updateViaCache: "none" })
    .then((created) => {
      registration = created;
    })
    .catch((error) => console.warn("[serviceWorker] falha ao registrar", error));

  return () => {
    container.removeEventListener("controllerchange", handleControllerChange);
    container.removeEventListener("message", handleMessage);
    document.removeEventListener("visibilitychange", handleVisibility);
    clearInterval(interval);
  };
}
