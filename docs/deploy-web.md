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
- [docker-compose.yml](../docker-compose.yml): sobe a imagem publicada (`ghcr.io/brunocanteirofiori/tcglifecounter:latest`) só em `127.0.0.1:8090` (porta em `MTG_PORT`), pra ser servida pelo **proxy HTTPS que já existe no servidor**, com o certificado de lá. Para servidor sem proxy, o perfil opcional `caddy` ([docker/Caddyfile](../docker/Caddyfile)) ocupa 80/443, emite o certificado do Let's Encrypt e renova sozinho.
- [.github/workflows/ci.yml](../.github/workflows/ci.yml): em todo PR e push fora da `main`, roda `tsc` e o build web e guarda o `dist/` como artefato.
- [.github/workflows/deploy.yml](../.github/workflows/deploy.yml): em push na `main` (ou manual pelo Actions), checa tipos, gera a imagem Docker **para ARM (`linux/arm64`, runner `ubuntu-24.04-arm`)**, porque o servidor é aarch64, e publica no GitHub Container Registry com as tags `latest` e o SHA curto. Se os secrets do servidor existirem, entra por SSH e roda `docker compose pull && docker compose up -d`.

### Preparar o servidor (uma vez)

**Servidor que já tem proxy com HTTPS (portas 80/443 e certificado configurados)** — o caso padrão, não precisa reconfigurar nada disso:

1. Instale Docker com o plugin compose (se ainda não tiver).
2. Crie a pasta do app (padrão `~/mtg-life-counter`); o deploy copia o `docker-compose.yml` pra ela. O app sobe só em `127.0.0.1:8090` e não disputa as portas 80/443 com as outras aplicações. Se a 8090 já estiver em uso, crie um `.env` com `MTG_PORT=outra-porta`.
3. No proxy que já existe, adicione um site pro app apontando pra `http://127.0.0.1:8090`, usando um **subdomínio** (ex.: `mtg.seu-dominio.com`). O app precisa ficar na raiz do domínio: num subcaminho (`seu-dominio.com/mtg`) o service worker e os arquivos não funcionam. O certificado precisa cobrir esse subdomínio: se é curinga (`*.seu-dominio.com`), já cobre; se não, inclua o subdomínio nele (ex.: `certbot --nginx -d mtg.seu-dominio.com`, que também renova junto com os outros).

Exemplo pro nginx do servidor:

```nginx
server {
  listen 443 ssl;
  http2 on;
  server_name mtg.seu-dominio.com;
  ssl_certificate     /caminho/do/fullchain.pem;
  ssl_certificate_key /caminho/do/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:8090;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
    # contador no celular (salas em /sync): o WebSocket precisa destes três
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
    proxy_read_timeout 1h;
  }
}
# fora do server { }, uma vez só no nginx (se já existir em outro site, não repita)
map $http_upgrade $connection_upgrade {
  default upgrade;
  ''      close;
}
server {
  listen 80;
  server_name mtg.seu-dominio.com;
  return 301 https://$host$request_uri;
}
```

Os cabeçalhos de cache (sem cache no `index.html`/`sw.js`, cache longo nos arquivos com hash) já vêm do nginx de dentro do container; o proxy só repassa. As linhas de `Upgrade`/`Connection` são do contador no celular: sem elas o site abre normal, mas o botão 📱 fica em "Sem conexão" (ver [Contador no celular](#contador-no-celular-salas)). Caddy e Traefik repassam WebSocket sozinhos.

**Servidor sem proxy nenhum:** use o Caddy do compose. Aponte o domínio pro servidor, deixe 80 e 443 livres, garanta o `.env` com `DOMAIN` e rode `docker compose --profile caddy up -d` (no deploy automático, crie a *variable* `DEPLOY_WITH_CADDY=true` no repositório). O Caddy emite o certificado e renova uns 30 dias antes de vencer, sem cron. Não apague o volume `caddy_data`.

### Servidor acessado só por IP (sem domínio)

PWA só instala e atualiza com HTTPS **confiável**: certificado autoassinado não serve. Sem domínio, a saída mais simples é um nome grátis que aponta pro próprio IP, como o [sslip.io](https://sslip.io): `mtg.137-131-246-109.sslip.io` resolve pra `137.131.246.109` sem configurar nada, e o Let's Encrypt emite certificado normal pra ele (e renova).

Se o proxy do servidor já for um **Caddy**, basta um bloco novo no Caddyfile dele:

```caddy
mtg.137-131-246-109.sslip.io {
	encode zstd gzip
	reverse_proxy 127.0.0.1:8090
}
```

- Caddy rodando **direto no servidor** (fora do Docker): o bloco acima funciona como está.
- Caddy **em container**: o `127.0.0.1` dele é o próprio container. O jeito mais limpo é pôr o container do MTG na mesma rede Docker do Caddy e usar `reverse_proxy mtg-life-counter:80`. Crie a *variable* `MTG_PROXY_NETWORK` no repositório com o nome dessa rede (veja com `docker network ls`): o deploy roda `docker network connect` a cada atualização, já que o container é recriado.

Outros containers no mesmo servidor não atrapalham: o MTG usa nome próprio (`mtg-life-counter`), pasta própria e só a porta local 8090.

### Alternar entre MTG e Essenza Imóveis no mesmo servidor (sem mexer no outro repositório)

As portas 80/443 só podem ser de um proxy por vez. Em vez de dividir o Caddy da Essenza, dá pra pausar a Essenza e deixar o MTG com o próprio Caddy, e voltar quando quiser. Nada é apagado: containers, banco e certificados da Essenza ficam guardados.

O `.env` do servidor é **gerado pelo deploy** a partir do GitHub (Settings > Secrets and variables > Actions), então não precisa editar nada lá: variable `SITE_ADDRESS` (mesmo nome da Essenza; ou `MTG_DOMAIN`, que tem prioridade): o IP `137.131.246.109`, ou `mtg.137-131-246-109.sslip.io`, ou um domínio; e, opcional, variable `MTG_PORT` (padrão 8090). O `.env` anterior fica em `.env.anterior`. Sem nenhum dos dois, o deploy mantém o `.env` que já estiver lá (dá pra criar à mão a partir do `.env.example`).

```bash
cd /opt/mtg-life-counter
./deploy/usar-mtg.sh      # pausa a Essenza e põe o MTG em https://DOMAIN
./deploy/usar-essenza.sh  # para o Caddy do MTG e religa a Essenza como estava
```

- A pasta da Essenza é `/opt/essenzaimoveis` por padrão (mude com `ESSENZA_DIR=...`).
- O deploy do MTG mantém o modo atual: se o Caddy do MTG estiver no ar, atualiza com ele; se não, só atualiza o app, sem tocar nas portas.
- **Antes de um deploy da Essenza** (push na main de lá), rode `./deploy/usar-essenza.sh`; com o Caddy do MTG ocupando 80/443, o deploy da Essenza falha ao subir o Caddy dela.

### Alternativa: dividir o Caddy da Essenza (os dois no ar ao mesmo tempo)

O Caddy desse servidor roda no projeto compose `essenzaimoveis` e já ocupa 80/443/8080. O MTG entra na rede dele (`essenzaimoveis_default`) e o Caddy encaminha pelo nome do container, sem expor porta nova:

1. No repositório **TCGLifeCounter** (antigo MTGLifeCounter): secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY` (os mesmos valores do SSH da Essenza) e as variables `DEPLOY_PATH=/opt/mtg-life-counter` e `MTG_PROXY_NETWORK=essenzaimoveis_default`.
2. No repositório **EssenzaImoveis**, no fim de `deploy/Caddyfile` (o workflow de lá copia esse arquivo a cada deploy, então a mudança tem que ir pro repositório):

```caddy
mtg.137-131-246-109.sslip.io {
	encode zstd gzip
	reverse_proxy mtg-life-counter:80
}
```

O bloco herda as opções globais de lá (`cert_issuer` com perfil `shortlived`), e o certificado sai e renova sozinho. O site e a API da Essenza não mudam. Até o MTG subir, esse endereço só responde 502.

### Contador no celular (salas)

O botão 📱 da mesa cria uma sala: cada jogador lê o QR (ou abre `/jogador` e digita o código) e usa o próprio painel no celular, sincronizado nos dois sentidos com a mesa. Isso usa um serviço pequeno à parte, o **`mtg-sync`** ([server/sync-server.mjs](../server/sync-server.mjs), Node 22 sem dependências, salas só em memória):

- No `docker-compose.yml` ele é o serviço `mtg-sync` (imagem `ghcr.io/brunocanteirofiori/tcglifecounter-sync`, gerada pelo mesmo workflow de deploy a partir de [server/Dockerfile](../server/Dockerfile)). Não abre porta nenhuma: o nginx de dentro do container do app repassa `/sync` pra ele pela rede do compose.
- O proxy da frente precisa repassar WebSocket (`Upgrade`/`Connection`, exemplo acima). Caddy (inclusive o do perfil `caddy`) e Traefik já fazem isso sozinhos.
- Funciona em `http://` também (o WebSocket vira `ws://`); com HTTPS vira `wss://` automaticamente.
- Reiniciar o `mtg-sync` derruba as salas da memória, mas a mesa reconecta sozinha e recria a sala com o **mesmo código**, e os celulares voltam junto.
- Testar em casa sem servidor: `npm run build:web` e `npm run serve:web` (o servidor local também atende `/sync`), e nos celulares da mesma rede Wi-Fi abra `http://<ip-do-pc>:8080`. No `npm start` (Expo, porta 8081) rode também `npm run sync` em outro terminal.
- Saúde: `docker compose exec mtg-sync wget -qO- http://127.0.0.1:8787/health` mostra quantas salas estão abertas.

### Painel de administração das salas (/adm)

`https://<seu-endereço>/adm` mostra todas as salas abertas e os jogadores em tempo real, e exclui salas. Fica no próprio `mtg-sync` ([server/admin.mjs](../server/admin.mjs)); o nginx do app repassa `/adm` pra ele (página, API e WebSocket), então o proxy da frente não precisa de nada novo além do WebSocket que as salas já usam.

- **Senha:** secret `ADMIN_TOKEN` (Settings > Environments > production, ou Secrets and variables > Actions). O deploy grava no `.env` do servidor (entre aspas simples) e o compose passa só pro `mtg-sync`. Use 16+ caracteres, sem aspas simples nem quebra de linha. Sem o secret, `/adm` responde 503 (painel desligado).
- **Trocar a senha:** mude o secret e rode o deploy (Actions > Deploy > Run workflow). Quem estava logado sai.
- Sessão de 2h; deploy ou restart do `mtg-sync` desloga.
- Testar em casa: no PowerShell `$env:ADMIN_TOKEN="uma-senha-qualquer"; npm run serve:web` (no bash, `ADMIN_TOKEN=uma-senha-qualquer npm run serve:web`) e abra `http://localhost:8080/adm` (o cookie é `Secure`, que o navegador aceita em `localhost`; por IP da rede local sem HTTPS o login não fica salvo).

### Secrets do repositório (Settings > Secrets and variables > Actions)

| Secret | Obrigatório | Para quê |
| --- | --- | --- |
| `DEPLOY_HOST` (ou `SSH_HOST`) | sim, pra atualizar o servidor | IP ou domínio do servidor (sem ele, o deploy só publica a imagem) |
| `DEPLOY_USER` (ou `SSH_USER`) | sim | usuário SSH com permissão no Docker |
| `DEPLOY_SSH_KEY` (ou `SSH_PRIVATE_KEY`) | sim | chave privada SSH desse usuário |
| `DEPLOY_PORT` (ou `SSH_PORT`) | não | porta SSH (padrão 22) |
| `DEPLOY_PATH` | não | pasta do `docker-compose.yml` no servidor (padrão `~/mtg-life-counter`; também aceito como *variable*) |
| `ADMIN_TOKEN` | não | senha do painel `/adm` (sem ela o painel fica desligado) |

**Mesmos nomes da Essenza Imóveis.** O job que atualiza o servidor usa o environment `production`, como lá, e aceita os mesmos nomes. Secrets não passam de um repositório pro outro, então cadastre de novo no TCGLifeCounter (Settings > Environments > production, ou em Secrets and variables > Actions), com os mesmos valores:

| Nome (igual à Essenza) | Tipo | Uso no MTG |
| --- | --- | --- |
| `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY` | secret | acesso SSH ao servidor (também aceita `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`) |
| `SSH_PORT` | secret | porta SSH (opcional, padrão 22) |
| `SITE_ADDRESS` | variable | vira o `DOMAIN` do Caddy do MTG (ex.: `137.131.246.109`); `MTG_DOMAIN` sobrepõe se existir |
| `DEPLOY_PATH` | variable | **use outro valor**: `/opt/mtg-life-counter` (o da Essenza é `/opt/essenzaimoveis`); padrão já é `/opt/mtg-life-counter` |
| `MTG_PORT` | variable | porta local do app (opcional, padrão 8090) |

O resto das variables da Essenza (Postgres, JWT, Google Drive, `NEXT_PUBLIC_*`, API) não tem uso no MTG, que é um site estático (o único serviço extra é o `mtg-sync` das salas, sem banco nem configuração). `SSH_KNOWN_HOSTS` também não é usado.

Variables opcionais (aba *Variables*): `DEPLOY_WITH_CADDY=true` só se o servidor não tiver proxy próprio e for usar o Caddy deste projeto; `MTG_PROXY_NETWORK` com a rede Docker do proxy de outro projeto, quando ele roda em container.

O servidor faz login no GHCR com o token temporário do próprio workflow, então funciona mesmo com o pacote privado. Sem Actions, dá pra rodar à mão: `docker build -t mtg-life-counter .` e `MTG_IMAGE=mtg-life-counter docker compose up -d`.
