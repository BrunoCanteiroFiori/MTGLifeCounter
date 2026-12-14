# syntax=docker/dockerfile:1
# Serviço de sincronização das salas (celular de cada jogador <-> mesa central) e o painel /adm. Só Node, sem dependências.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8787
COPY sync-server.mjs admin.mjs ./
COPY admin ./admin
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1:8787/health > /dev/null || exit 1
CMD ["node", "sync-server.mjs"]
