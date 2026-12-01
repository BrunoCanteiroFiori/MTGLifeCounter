#!/usr/bin/env bash
# Pausa a Essenza Imóveis (libera as portas 80/443) e sobe o MTG com o próprio Caddy (HTTPS automático).
# Nada é apagado: containers, banco e certificados da Essenza ficam guardados. Volta com ./deploy/usar-essenza.sh
# Uso, na pasta do MTG no servidor: ./deploy/usar-mtg.sh   (pasta da Essenza: ESSENZA_DIR, padrão /opt/essenzaimoveis)
set -euo pipefail
cd "$(dirname "$0")/.."
ESSENZA_DIR="${ESSENZA_DIR:-/opt/essenzaimoveis}"

if [ ! -f .env ] || ! grep -q '^DOMAIN=' .env; then
  echo "Crie o .env nesta pasta com DOMAIN e ACME_EMAIL (veja .env.example)." >&2
  exit 1
fi

if [ -d "$ESSENZA_DIR" ]; then
  echo "Pausando a Essenza Imóveis em $ESSENZA_DIR..."
  (cd "$ESSENZA_DIR" && docker compose stop)
fi

echo "Subindo o MTG com HTTPS..."
docker compose --profile caddy up -d
echo "Pronto: https://$(grep '^DOMAIN=' .env | cut -d= -f2-)"
