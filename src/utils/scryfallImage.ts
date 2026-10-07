import { toBase64 } from "@/utils/base64";
import { SCRYFALL_IMAGE_HEADERS } from "@/utils/scryfallApi";

const MAX_CACHED_IMAGES = 40;
const DOWNLOAD_TIMEOUT_MS = 20000;
const cache = new Map<string, Promise<string>>();

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Tempo esgotado ao baixar a imagem (${ms / 1000}s).`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

/**
 * Baixa a imagem via fetch (headers do Scryfall) e devolve como data URI. No Android o <Image> com
 * `source.headers` não aplicou o User-Agent customizado e o CDN respondeu 400; o fetch aplica.
 */
export function fetchImageDataUri(url: string): Promise<string> {
  const cached = cache.get(url);
  if (cached) return cached;

  const request = withTimeout(
    (async () => {
      const response = await fetch(url, { headers: SCRYFALL_IMAGE_HEADERS });
      if (!response.ok) throw new Error(`Falha ao baixar a imagem (HTTP ${response.status}).`);
      const mime = response.headers.get("content-type")?.split(";")[0] || "image/jpeg";
      const bytes = new Uint8Array(await response.arrayBuffer());
      return `data:${mime};base64,${toBase64(bytes)}`;
    })(),
    DOWNLOAD_TIMEOUT_MS
  );

  cache.set(url, request);
  if (cache.size > MAX_CACHED_IMAGES) cache.delete(cache.keys().next().value as string);
  // falha não fica em cache: a próxima tentativa baixa de novo
  request.catch(() => cache.delete(url));
  return request;
}
