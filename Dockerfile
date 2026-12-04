# syntax=docker/dockerfile:1

# ---- Dependencies (native build tools for better-sqlite3 if no prebuilt binary matches) ----
FROM node:22-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci

# ---- Build ----
FROM deps AS build
COPY . .
RUN npm run build

# ---- Runtime (standalone output, non-root) ----
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    APP_DATA_DIR=/app/data \
    APP_SECRETS_DIR=/app/secrets
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/drizzle ./drizzle
RUN mkdir -p /app/data /app/secrets && chown -R node:node /app/data /app/secrets
USER node
EXPOSE 3000
HEALTHCHECK --interval=60s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT||3000) + '/login').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "server.js"]
