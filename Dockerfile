# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN npm install -g pnpm@12.23.0

# 1. Install only @trace/server and @trace/shared workspace dependencies
FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/server/package.json ./apps/server/package.json
COPY packages/shared/package.json ./packages/shared/package.json
RUN pnpm install --frozen-lockfile --filter @trace/server...

# 2. Compile & typecheck shared contracts + server TypeScript
FROM deps AS verify
COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/server ./apps/server
RUN pnpm --filter @trace/shared typecheck && pnpm --filter @trace/server build

# 3. Minimal non-root production runtime image for Render
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV RUN_MIGRATIONS=true

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=deps --chown=node:node /app/apps/server/node_modules ./apps/server/node_modules
COPY --from=deps --chown=node:node /app/packages/shared/node_modules ./packages/shared/node_modules

COPY --chown=node:node package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY --chown=node:node packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY --chown=node:node packages/shared/src ./packages/shared/src

COPY --chown=node:node apps/server/package.json apps/server/tsconfig.json apps/server/docker-entrypoint.sh ./apps/server/
COPY --chown=node:node apps/server/src ./apps/server/src
COPY --chown=node:node apps/server/drizzle ./apps/server/drizzle

RUN chmod +x /app/apps/server/docker-entrypoint.sh

USER node
WORKDIR /app/apps/server
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 4000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/app/apps/server/docker-entrypoint.sh"]
