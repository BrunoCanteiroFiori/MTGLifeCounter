import { Directory, File, Paths } from "expo-file-system";

import { SCRYFALL_IMAGE_HEADERS } from "@/utils/scryfallApi";

const DOWNLOAD_TIMEOUT_MS = 20000;
const IMAGE_DIR_NAME = "scryfall-images";

// Pasta dentro do cache do app: o sistema pode apagá-la quando falta espaço e ela é limpa a cada abertura do app.
const getImageDir = () => new Directory(Paths.cache, IMAGE_DIR_NAME);
const inFlight = new Map<string, Promise<string>>();

function fileNameFor(url: string): string {
  let hash = 5381;
  for (let i = 0; i < url.length; i++) hash = ((hash << 5) + hash + url.charCodeAt(i)) >>> 0;
  return `${hash.toString(16)}.jpg`;
}

/** Apaga as imagens baixadas. Chamado ao abrir o app, então nada sobrevive a uma reinicialização. */
export function clearImageCache(): void {
  try {
    const dir = getImageDir();
    if (dir.exists) dir.delete();
  } catch {
    // limpeza é só higiene; falhar não deve atrapalhar o app
  }
}

async function download(url: string): Promise<string> {
  const dir = getImageDir();
  dir.create({ idempotent: true, intermediates: true });
  const target = new File(dir, fileNameFor(url));
  if (target.exists) return target.uri;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
  try {
    const file = await File.downloadFileAsync(url, target, {
      headers: SCRYFALL_IMAGE_HEADERS,
      idempotent: true,
      signal: controller.signal,
    });
    return file.uri;
  } catch (e) {
    if (controller.signal.aborted) throw new Error(`Tempo esgotado ao baixar a imagem (${DOWNLOAD_TIMEOUT_MS / 1000}s).`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Baixa a imagem (com os headers do Scryfall) para o cache do app e devolve o URI do arquivo local.
 * O <Image> do Android não aplicou o User-Agent customizado em `source.headers` (o CDN respondeu 400),
 * e o download nativo aplica. Downloads simultâneos da mesma URL são compartilhados.
 */
export function downloadImageToCache(url: string): Promise<string> {
  const pending = inFlight.get(url);
  if (pending) return pending;

  const request = download(url);
  inFlight.set(url, request);
  const release = () => inFlight.delete(url);
  request.then(release, release);
  return request;
}
