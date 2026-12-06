# syntax=docker/dockerfile:1

# Сборка: фронтенд и бэкенд компилируются в одном образе.
FROM node:26.13.1-slim AS build

ENV HUSKY=0
WORKDIR /app

RUN npm install --global pnpm@10.34.9

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json

RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

# Запуск: только production-зависимости бэкенда и собранные артефакты.
FROM node:26.13.1-slim AS runtime

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    HUSKY=0

WORKDIR /app

RUN npm install --global pnpm@10.34.9

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json

RUN pnpm install --prod --ignore-scripts --frozen-lockfile --filter backend \
    && pnpm store prune

COPY --from=build /app/backend/dist backend/dist
COPY --from=build /app/frontend/dist frontend/dist
COPY --from=build /app/openapi openapi

RUN mkdir -p backend/data && chown -R node:node /app

USER node

EXPOSE 3000

CMD ["node", "backend/dist/server.js"]
