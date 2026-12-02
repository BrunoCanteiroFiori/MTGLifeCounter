// Servidor estático mínimo pra testar o build web (dist/) localmente: node scripts/serve-web.mjs [porta]
// Em produção use o servidor de sua preferência (nginx, Caddy...) com HTTPS: o service worker e a instalação exigem.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const dist = join(process.cwd(), "dist");
const port = Number(process.argv[2] ?? 8080);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".css": "text/css; charset=utf-8",
};

createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  let file = normalize(join(dist, pathname));
  if (!file.startsWith(dist)) return response.writeHead(403).end();
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, "index.html"); // SPA
  const isShell = file.endsWith("index.html") || file.endsWith("sw.js") || file.endsWith("version.json");
  response.writeHead(200, {
    "Content-Type": types[extname(file)] ?? "application/octet-stream",
    // página e service worker nunca em cache do navegador (senão a atualização demora); arquivos com hash podem ficar
    "Cache-Control": isShell ? "no-cache" : "public, max-age=31536000, immutable",
  });
  createReadStream(file).pipe(response);
}).listen(port, () => console.log(`MTG Life Counter em http://localhost:${port}`));
