#!/usr/bin/env bash
# Para o Caddy do MTG (libera as portas 80/443) e volta a Essenza Imóveis do jeito que estava.
# O app do MTG continua rodando em 127.0.0.1, só sem acesso de fora. Troca de novo com ./deploy/usar-mtg.sh
# Uso, na pasta do MTG no servidor: ./deploy/usar-essenza.sh   (pasta da Essenza: ESSENZA_DIR, padrão /opt/essenzaimoveis)
set -euo pipefail
cd "$(dirname "$0")/.."
ESSENZA_DIR="${ESSENZA_DIR:-/opt/essenzaimoveis}"

echo "Parando o Caddy do MTG..."
docker compose --profile caddy stop caddy

echo "Voltando a Essenza Imóveis em $ESSENZA_DIR..."
cd "$ESSENZA_DIR"
# start religa os containers parados; se algum tiver sido removido, o up recria a partir do .env de lá
docker compose start || docker compose up -d
echo "Pronto: Essenza Imóveis no ar de novo."
