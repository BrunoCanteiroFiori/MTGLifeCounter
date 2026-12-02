# syntax=docker/dockerfile:1

# 1) Build da versão web (PWA): expo export + service worker versionado (scripts/build-web.mjs)
FROM node:22-alpine AS build
WORKDIR /app
ENV CI=1 EXPO_NO_TELEMETRY=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build:web

# 2) Servidor estático: nginx com cache certo pra PWA (index.html e sw.js sem cache, arquivos com hash com cache longo)
FROM nginx:1.27-alpine AS runtime
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1/version.json > /dev/null || exit 1
