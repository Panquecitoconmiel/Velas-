# Auroma Candles: tienda + API en una sola imagen (Railway u otro servicio con Docker).
FROM node:22-bookworm-slim

# OpenSSL y certificados para Prisma y las conexiones cifradas a MySQL.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable

WORKDIR /app
ENV CI=true
COPY . .

# Dependencias exactas del lockfile y compilación de la API y la tienda (client/.env.production).
RUN pnpm install --frozen-lockfile && pnpm build

ENV NODE_ENV=production \
    PORT=8080 \
    STORE_TIMEZONE=America/Mexico_City
EXPOSE 8080

# Migraciones, datos iniciales (solo con la base vacía), primer administrador y arranque.
# La API también entrega la tienda (client/dist).
CMD ["sh", "server/scripts/start-prod.sh"]
