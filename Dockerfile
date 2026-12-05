# syntax=docker/dockerfile:1

FROM ghcr.io/voidzero-dev/vite-plus:1.9.0 AS build

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .node-version ./
RUN vp install --frozen-lockfile

COPY . .
RUN vp run -r build
RUN pnpm --filter @capsulink/api deploy --prod /app/runtime

FROM node:24-slim AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001
ENV LIBSQL_URL=file:/app/data/capsulink.db

COPY --from=build /app/runtime/node_modules ./node_modules
COPY --from=build /app/runtime/dist ./dist
COPY --from=build /app/runtime/migrations ./migrations
COPY --from=build /app/runtime/package.json ./package.json
COPY --from=build /app/apps/web/dist ./web

RUN mkdir -p /app/data && chown -R node:node /app
USER node

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/index.mjs"]
