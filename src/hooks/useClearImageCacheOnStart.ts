import { useEffect } from "react";
import { Platform } from "react-native";

import { clearImageCache } from "@/utils/scryfallImage";

/** Descarta as imagens de token baixadas na sessão anterior (cache temporário, não persiste entre aberturas do app). */
export function useClearImageCacheOnStart() {
  useEffect(() => {
    if (Platform.OS !== "web") clearImageCache();
  }, []);
}
