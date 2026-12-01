// Build da versão web (PWA): exporta com o Expo e gera o service worker com a lista de arquivos e a versão do build.
// Uso: npm run build:web  -> pasta dist/ pronta pra subir em qualquer servidor estático (com HTTPS).
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = process.cwd();
const dist = join(root, "dist");

execSync("npx expo export -p web --output-dir dist --clear", { stdio: "inherit" });

const listFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });

const files = listFiles(dist)
  .map((path) => "/" + relative(dist, path).split(sep).join("/"))
  .filter((url) => url !== "/sw.js" && !url.endsWith(".map") && url !== "/metadata.json")
  .sort();

const template = readFileSync(join(root, "web", "sw.template.js"), "utf8");

// versão = hash do conteúdo do build (e do próprio service worker): só muda (e só dispara atualização) quando algo mudou de fato
const hash = createHash("sha256").update(template);
for (const url of files) hash.update(url).update(readFileSync(join(dist, url)));
const version = hash.digest("hex").slice(0, 12);

const precache = ["/", ...files.filter((url) => url !== "/index.html").concat("/index.html")];
writeFileSync(
  join(dist, "sw.js"),
  template
    .replace('const VERSION = "__BUILD_VERSION__";', `const VERSION = "${version}";`)
    .replace("const PRECACHE = __PRECACHE__;", `const PRECACHE = ${JSON.stringify(precache, null, 2)};`)
);
// a página leva a própria versão: ao trocar de service worker, só é "atualização" se as versões diferirem
const indexPath = join(dist, "index.html");
writeFileSync(indexPath, readFileSync(indexPath, "utf8").replace("</head>", `<meta name="app-version" content="${version}" /></head>`));
writeFileSync(join(dist, "version.json"), JSON.stringify({ version, builtAt: new Date().toISOString() }) + "\n");

console.log(`\nService worker gerado: versão ${version}, ${precache.length} arquivos no cache.`);
