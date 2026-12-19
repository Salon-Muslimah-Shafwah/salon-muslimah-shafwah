# Frontend (Vite) disajikan Caddy, sekaligus reverse proxy ke backend (satu origin).
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace frontend --include-workspace-root --no-audit --no-fund
COPY frontend frontend
# API dipanggil lewat origin yang sama (/api/v1), jadi cookie sesi tetap first-party.
ENV VITE_API_URL=/api/v1
ARG SEO_SITE_URL=""
ENV SEO_SITE_URL=$SEO_SITE_URL
RUN npm run build -w frontend

FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/frontend/dist /srv
