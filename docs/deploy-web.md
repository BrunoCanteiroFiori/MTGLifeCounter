# Publicar a versão web (PWA)

O app roda como site e pode ser instalado no celular como app (PWA). Toda vez que um build novo é publicado, o app instalado se atualiza sozinho.

## Gerar o build

```powershell
npm run build:web
```

Gera a pasta `dist/` (estática: HTML, JS, imagens, `manifest.webmanifest`, `sw.js`, `version.json`). O script [build-web.mjs](../scripts/build-web.mjs) roda `expo export -p web` e depois:

- gera `dist/sw.js` a partir de [web/sw.template.js](../web/sw.template.js), com a lista de arquivos do build e uma **versão** (hash do conteúdo);
- grava a versão em `<meta name="app-version">` no `index.html` e em `version.json`.

A versão só muda quando algo mudou de verdade, e é a mudança do `sw.js` que faz o navegador baixar a atualização.

Testar localmente: `npm run serve:web` e abrir http://localhost:8080 (o service worker funciona em `localhost` sem HTTPS).

## Subir no servidor

Copie o **conteúdo** de `dist/` para a raiz do site. Requisitos:

1. **HTTPS** obrigatório (service worker, instalação e Web Bluetooth só funcionam com HTTPS, exceto em `localhost`).
2. **Sem cache** em `index.html`, `sw.js` e `version.json` (`Cache-Control: no-cache`). Os arquivos de `/_expo/` e `/assets/` têm hash no nome e podem ter cache longo (`max-age=31536000, immutable`).
3. Servir `.webmanifest` como `application/manifest+json`.
4. Qualquer rota desconhecida devolve `index.html` (app de uma página).

Exemplo nginx:

```nginx
server {
  listen 443 ssl;
  server_name seu-dominio.com;
  root /var/www/mtg-life-counter;

  types { application/manifest+json webmanifest; }

  location = /index.html   { add_header Cache-Control "no-cache"; }
  location = /sw.js        { add_header Cache-Control "no-cache"; }
  location = /version.json { add_header Cache-Control "no-cache"; }
  location /_expo/  { add_header Cache-Control "public, max-age=31536000, immutable"; }
  location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }
  location / { try_files $uri /index.html; }
}
```

Para atualizar: rode `npm run build:web` de novo e substitua os arquivos no servidor.

## Instalar no celular

- **Android (Chrome/Edge)** e **PC (Chrome/Edge)**: pelo próprio navegador, no ícone de instalar da barra de endereço (PC) ou no menu > Instalar app / Adicionar à tela inicial (Android). O app não tem botão próprio de instalação, de propósito.
- **iPhone (Safari)**: Compartilhar > Adicionar à Tela de Início (o iOS não permite botão próprio de instalação).

**Quando a opção de instalar não aparece:** o navegador só oferece instalar quando o site vem do build (`npm run build:web`) servido com HTTPS. Não aparece no servidor de desenvolvimento (`npm start`/`expo start`, porta 8081), nem acessando o PC pelo IP da rede (`http://192.168...`), porque isso não é HTTPS. Pra testar no PC: `npm run serve:web` e abrir http://localhost:8080 no Chrome/Edge (ícone de instalar na barra de endereço). No celular, só depois de publicar com HTTPS. Também não aparece se o app já estiver instalado.

O app instalado abre em tela cheia, com ícone próprio, e funciona offline depois da primeira abertura (busca de token e tradução precisam de internet).

## Como a atualização automática funciona

- Ao abrir o app, a página vem da rede primeiro (até 3s; sem rede, usa o cache), então já abre na versão mais nova.
- Com o app aberto, ele procura versão nova ao voltar pro app e a cada 30 minutos ([serviceWorker.ts](../src/utils/serviceWorker.ts)). O service worker novo baixa tudo e assume sozinho.
- Se não há nada a perder (sem partida em andamento, sem iniciais digitadas e sem a tela de novo jogo aberta), a página recarrega sozinha. Se tem partida rolando, aparece o botão "⟳ Atualizar" no topo: a partida não é salva, então recarregar no meio apagaria o jogo. A versão nova abre de qualquer forma na próxima vez que o app for aberto.

## Docker e GitHub Actions

- [Dockerfile](../Dockerfile): estágio 1 roda `npm ci` + `npm run build:web` (Node 22); estágio 2 é um `nginx:alpine` servindo `dist/` com a configuração de cache do PWA ([docker/nginx.conf](../docker/nginx.conf)). O container escuta HTTP na porta 80; o HTTPS fica no proxy da frente.
- [docker-compose.yml](../docker-compose.yml): sobe a imagem publicada (`ghcr.io/brunocanteirofiori/mtglifecounter:latest`) só em `127.0.0.1:8080` (porta em `MTG_PORT`), pra ser servida pelo **proxy HTTPS que já existe no servidor**, com o certificado de lá. Para servidor sem proxy, o perfil opcional `caddy` ([docker/Caddyfile](../docker/Caddyfile)) ocupa 80/443, emite o certificado do Let's Encrypt e renova sozinho.
- [.github/workflows/ci.yml](../.github/workflows/ci.yml): em todo PR e push fora da `main`, roda `tsc` e o build web e guarda o `dist/` como artefato.
- [.github/workflows/deploy.yml](../.github/workflows/deploy.yml): em push na `main` (ou manual pelo Actions), checa tipos, gera a imagem Docker e publica no GitHub Container Registry com as tags `latest` e o SHA curto. Se os secrets do servidor existirem, entra por SSH e roda `docker compose pull && docker compose up -d`.

### Preparar o servidor (uma vez)

**Servidor que já tem proxy com HTTPS (portas 80/443 e certificado configurados)** — o caso padrão, não precisa reconfigurar nada disso:

1. Instale Docker com o plugin compose (se ainda não tiver).
2. Crie a pasta do app (padrão `~/mtg-life-counter`); o deploy copia o `docker-compose.yml` pra ela. O app sobe só em `127.0.0.1:8080` e não disputa as portas 80/443 com as outras aplicações. Se a 8080 já estiver em uso, crie um `.env` com `MTG_PORT=outra-porta`.
3. No proxy que já existe, adicione um site pro app apontando pra `http://127.0.0.1:8080`, usando um **subdomínio** (ex.: `mtg.seu-dominio.com`). O app precisa ficar na raiz do domínio: num subcaminho (`seu-dominio.com/mtg`) o service worker e os arquivos não funcionam. O certificado precisa cobrir esse subdomínio: se é curinga (`*.seu-dominio.com`), já cobre; se não, inclua o subdomínio nele (ex.: `certbot --nginx -d mtg.seu-dominio.com`, que também renova junto com os outros).

Exemplo pro nginx do servidor:

```nginx
server {
  listen 443 ssl;
  http2 on;
  server_name mtg.seu-dominio.com;
  ssl_certificate     /caminho/do/fullchain.pem;
  ssl_certificate_key /caminho/do/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
  }
}
server {
  listen 80;
  server_name mtg.seu-dominio.com;
  return 301 https://$host$request_uri;
}
```

Os cabeçalhos de cache (sem cache no `index.html`/`sw.js`, cache longo nos arquivos com hash) já vêm do nginx de dentro do container; o proxy só repassa.

**Servidor sem proxy nenhum:** use o Caddy do compose. Aponte o domínio pro servidor, deixe 80 e 443 livres, crie o `.env` com `DOMAIN` e `ACME_EMAIL` e rode `docker compose --profile caddy up -d` (no deploy automático, crie a *variable* `DEPLOY_WITH_CADDY=true` no repositório). O Caddy emite o certificado e renova uns 30 dias antes de vencer, sem cron. Não apague o volume `caddy_data`.

### Secrets do repositório (Settings > Secrets and variables > Actions)

| Secret | Obrigatório | Para quê |
| --- | --- | --- |
| `DEPLOY_HOST` | sim, pra atualizar o servidor | IP ou domínio do servidor (sem ele, o deploy só publica a imagem) |
| `DEPLOY_USER` | sim | usuário SSH com permissão no Docker |
| `DEPLOY_SSH_KEY` | sim | chave privada SSH desse usuário |
| `DEPLOY_PORT` | não | porta SSH (padrão 22) |
| `DEPLOY_PATH` | não | pasta do `docker-compose.yml` no servidor (padrão `~/mtg-life-counter`) |

Variable opcional (aba *Variables*): `DEPLOY_WITH_CADDY=true` só se o servidor não tiver proxy próprio e for usar o Caddy.

O servidor faz login no GHCR com o token temporário do próprio workflow, então funciona mesmo com o pacote privado. Sem Actions, dá pra rodar à mão: `docker build -t mtg-life-counter .` e `MTG_IMAGE=mtg-life-counter docker compose up -d`.
