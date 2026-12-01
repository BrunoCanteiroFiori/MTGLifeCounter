import { useEffect, useState } from "react";
import { Platform } from "react-native";

import { downloadImageToCache } from "@/utils/scryfallImage";

interface ScryfallImageState {
  /** URI exibível: a própria URL no web; arquivo local no cache do app no nativo. Null enquanto carrega ou se falhar. */
  uri: string | null;
  /** Mensagem do erro de download, quando falhou. */
  error: string | null;
}

type Loaded = { url: string; uri: string } | { url: string; error: string };

export function useScryfallImageUri(url: string | null): ScryfallImageState {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const isWeb = Platform.OS === "web";

  useEffect(() => {
    if (isWeb || !url) return;
    let cancelled = false;
    downloadImageToCache(url)
      .then((uri) => {
        if (!cancelled) setLoaded({ url, uri });
      })
      .catch((e: unknown) => {
        const error = e instanceof Error ? e.message : String(e);
        // eslint-disable-next-line no-console
        console.warn(`[ScryfallImage] falha ao carregar ${url}: ${error}`);
        if (!cancelled) setLoaded({ url, error });
      });
    return () => {
      cancelled = true;
    };
  }, [url, isWeb]);

  if (isWeb) return { uri: url, error: null };
  if (!loaded || loaded.url !== url) return { uri: null, error: null };
  return "uri" in loaded ? { uri: loaded.uri, error: null } : { uri: null, error: loaded.error };
}
