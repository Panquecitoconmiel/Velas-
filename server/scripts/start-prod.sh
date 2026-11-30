#!/bin/sh
# Arranque de producción (Railway / Docker). Se ejecuta en cada despliegue.
set -e
echo "Auroma: aplicando migraciones y datos iniciales…"
cd "$(dirname "$0")/.."

# 1. Migraciones versionadas pendientes (no destructivas).
pnpm exec prisma migrate deploy

# 2. Datos iniciales de Auroma (catálogo de Navidad, contacto, horario) solo si la base está vacía.
pnpm exec tsx prisma/seed.ts --if-empty

# 3. Primer administrador, si se definieron ADMIN_EMAIL y ADMIN_PASSWORD (bórralas después).
if [ -n "$ADMIN_EMAIL" ] && [ -n "$ADMIN_PASSWORD" ]; then
  pnpm exec tsx src/scripts/create-admin.ts || echo "Aviso: no se pudo crear el administrador (revisa ADMIN_EMAIL y ADMIN_PASSWORD)."
fi

# 4. Tienda + API.
exec node --env-file-if-exists=.env dist/index.js
