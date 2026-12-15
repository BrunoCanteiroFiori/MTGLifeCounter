/* Service worker do TCG Life Counter (gerado por scripts/build-web.mjs a cada build).
 * A versão e a lista de arquivos (marcadores abaixo) são trocadas no build: o arquivo muda a cada deploy, e é isso
 * que faz o navegador baixar a versão nova sozinho. */
const VERSION = "__BUILD_VERSION__";
const CACHE = `tcg-life-${VERSION}`;
const PRECACHE = __PRECACHE__;
const NAVIGATION_TIMEOUT_MS = 3000;

self.addEventListener("install", (event) => {
  // guarda tudo do build pra abrir offline e já assume no lugar da versão antiga
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => (key.startsWith("tcg-life-") || key.startsWith("mtg-life-")) && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "GET_VERSION") event.source?.postMessage({ type: "VERSION", version: VERSION });
});

// página: rede primeiro (pega a versão nova sempre que tiver internet), cache se cair ou demorar
async function handleNavigation(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await Promise.race([
      fetch(request, { cache: "no-store" }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), NAVIGATION_TIMEOUT_MS)),
    ]);
    if (response.ok) cache.put("/index.html", response.clone());
    return response;
  } catch {
    return (await cache.match("/index.html")) || (await cache.match("/")) || Response.error();
  }
}

// arquivos do build (nomes com hash): cache primeiro; o resto da mesma origem vai pro cache ao baixar
async function handleAsset(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // Scryfall, tradução etc.: sempre direto da rede, sem cache do app
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;
  // painel de administração (servidor das salas): fora do app, nunca em cache nem no lugar do index.html
  if (url.pathname === "/adm" || url.pathname.startsWith("/adm/")) return;
  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }
  event.respondWith(handleAsset(request));
});
