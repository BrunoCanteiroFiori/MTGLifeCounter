import { useEffect, useState } from "react";

import { registerServiceWorker } from "@/utils/serviceWorker";

/**
 * Atualização automática do app web: quando uma versão nova é publicada, o service worker
 * baixa e assume sozinho. Se `canReloadNow` (nenhuma partida que se perderia), a página recarrega
 * na hora; senão fica `updateReady` pra mostrar o aviso, e a versão nova já abre na próxima vez.
 */
export function useAppUpdate(canReloadNow: boolean) {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => registerServiceWorker(() => setUpdateReady(true)), []);

  useEffect(() => {
    if (updateReady && canReloadNow) window.location.reload();
  }, [updateReady, canReloadNow]);

  return { updateReady, applyUpdate: () => window.location.reload() };
}
