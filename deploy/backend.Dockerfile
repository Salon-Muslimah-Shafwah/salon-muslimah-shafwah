# Backend Express + Prisma. Dibangun dari root repo: docker build -f deploy/backend.Dockerfile .
FROM node:22-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --workspace backend --include-workspace-root --no-audit --no-fund
COPY backend backend
RUN npm run build -w backend

FROM node:22-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production NPM_CONFIG_UPDATE_NOTIFIER=false
# node_modules lengkap ikut: prisma CLI (migrate deploy) dan tsx (npm run admin:create) dibutuhkan di server.
COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules node_modules
COPY --from=build --chown=node:node /app/backend backend
USER node
WORKDIR /app/backend
EXPOSE 8080
# Migrasi dijalankan tiap start (aman diulang), lalu API.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/index.js"]
