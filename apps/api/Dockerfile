FROM node:22-alpine AS build
ENV HUSKY=0 \
    TURBO_TELEMETRY_DISABLED=1 \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/api-contract/package.json packages/api-contract/
COPY packages/rules-engine/package.json packages/rules-engine/
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm exec turbo run build --filter=@lanterne/api \
    && pnpm --filter=@lanterne/api deploy --prod /app

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
