# syntax=docker/dockerfile:1
# Image Debian (glibc) : même famille de binaires que l'hébergement o2switch.
ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---- Dépendances ----
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---- Développement (hot reload, code monté en volume) ----
FROM deps AS dev
ENV NODE_ENV=development
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]

# ---- Build de production ----
FROM deps AS builder
COPY . .
RUN npm run build \
 && cp -r public .next/standalone/public \
 && cp -r .next/static .next/standalone/.next/static

# ---- Export pour o2switch : uniquement les fichiers du serveur autonome ----
FROM scratch AS o2switch
COPY --from=builder /app/.next/standalone/ /

# ---- Production (Docker) ----
FROM node:${NODE_VERSION}-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app/.next/standalone ./
USER node
EXPOSE 3000
CMD ["node", "server.js"]
