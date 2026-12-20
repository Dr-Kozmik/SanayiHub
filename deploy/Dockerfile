FROM node:24-bookworm-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/* && npm install -g pnpm@10.30.3
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY deploy/check.mjs deploy/

FROM base AS api-build
RUN pnpm install --frozen-lockfile --filter sanayihub --filter @sanayihub/api
COPY prisma.config.ts ./
COPY prisma prisma
COPY apps/api/tsconfig.json apps/api/
COPY apps/api/src apps/api/src
RUN pnpm prisma:generate && pnpm --filter @sanayihub/api build

FROM api-build AS migrate
COPY deploy/migrate.mjs deploy/
USER node
CMD ["node","deploy/migrate.mjs"]

# Only the address fields allowed by DirectoryService enter the runtime image.
FROM api-build AS addresses
COPY data/normalized/aosb_konum_adaylari.json /tmp/locations.json
COPY deploy/addresses.mjs deploy/
RUN node deploy/addresses.mjs /tmp/locations.json /app/data/normalized/aosb_konum_adaylari.json

FROM api-build AS api
COPY --from=addresses /app/data/normalized/aosb_konum_adaylari.json data/normalized/
USER node
ENV NODE_ENV=production
COPY deploy/api.mjs deploy/
CMD ["node","deploy/api.mjs"]

FROM base AS web
RUN pnpm install --frozen-lockfile --filter sanayihub --filter @sanayihub/web
COPY apps/web apps/web
ARG PUBLIC_ORIGIN
ENV NEXT_PUBLIC_API_URL=${PUBLIC_ORIGIN}/api/v1 NEXT_PUBLIC_SITE_URL=${PUBLIC_ORIGIN}
# Tanıtım sayfasındaki araştırma sayıları derlemede okunur; CSV dosyaları imaja girmez.
RUN --mount=type=bind,source=data,target=/app/data node deploy/check.mjs && pnpm --filter @sanayihub/web build && chown -R node:node apps/web/.next
USER node
WORKDIR /app/apps/web
ENV NODE_ENV=production
CMD ["node","node_modules/next/dist/bin/next","start","--hostname","0.0.0.0","--port","3000"]
