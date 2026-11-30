# Despliegue a producción — Auroma Candles

## Qué se usa y por qué

| Pieza | Servicio | Por qué |
|---|---|---|
| Base de datos | **MySQL 8 en Railway** | Es la base con la que se construyó y probó el sistema (Prisma + migraciones). Vive en el mismo proyecto que la tienda y se conecta por la red privada de Railway, sin exponerla a internet. |
| Tienda + API | **Railway** (un solo servicio, con el `Dockerfile` del repositorio) | La API entrega también la tienda: un solo dominio, sin problemas de cookies. Proceso siempre encendido (no se duerme), con memoria suficiente para quitar fondos de fotos. |
| Fotos subidas y modelo para quitar fondos | **Volumen de Railway** montado en `/data` | Las fotos que sube Mafer desde el panel no se pierden al volver a desplegar. |
| Correos (verificar cuenta, recuperar contraseña, confirmación de pago) | **Resend** | API sencilla; plan gratuito de 3,000 correos al mes (máximo 100 al día). |
| Pagos | **Stripe Checkout** (opcional) | Sin claves de Stripe la tienda funciona y los pedidos se hacen por WhatsApp. |

Costo aproximado: Railway Hobby cuesta US$5 al mes e incluye US$5 de consumo; una tienda de este tamaño (tienda + MySQL) suele quedar cerca de ese consumo. Resend es gratis en este volumen. Revisa los precios vigentes en railway.com/pricing y resend.com/pricing.

La demostración en Cloudflare Pages (`mafvelas.pages.dev`) sigue funcionando aparte, con datos de muestra.

---

## 1. Crear el proyecto en Railway

1. Entra a [railway.com](https://railway.com) con la cuenta de GitHub que tiene acceso a `Panquecitoconmiel/Velas-` y elige el plan **Hobby**.
2. **New Project → Deploy from GitHub repo →** `Velas-`. Si Railway crea dos servicios (`@mafer/client` y `@mafer/server`), **borra el del cliente**: el servidor entrega la tienda.
3. En el servicio que queda, **Settings** (Railway ya no permite activar `railway.json` en servicios nuevos, así que se configura a mano):
   - **Root Directory:** vacío.
   - **Builder:** *Dockerfile* (ruta `Dockerfile`). Si no aparece la opción, agrega la variable `RAILWAY_DOCKERFILE_PATH=Dockerfile`.
   - **Watch Paths:** bórralos (si dicen `/server/**`, los cambios de la tienda no se desplegarían).
   - **Custom Build/Start Command:** vacíos (los trae el Dockerfile).
   - **Healthcheck Path:** `/api/v1/health`.
   - **Serverless:** apagado.
4. En el mismo proyecto: **New → Database → MySQL**.
5. En el servicio de la tienda: clic derecho → **Attach Volume**, ruta de montaje **`/data`**.
   La tienda guarda ahí las fotos (`/data/uploads`) y el modelo para quitar fondos (`/data/models`, ~170 MB, se descarga solo la primera vez).
6. **Settings → Networking → Generate Domain** (puerto 8080 si lo pide) (te da algo como `auroma-candles.up.railway.app`). Más adelante puedes conectar un dominio propio (paso 6).

## 2. Variables del servicio de la tienda

En **Variables** del servicio de la tienda (no en el de MySQL):

| Variable | Valor |
|---|---|
| `DATABASE_URL` | `${{MySQL.MYSQL_URL}}` (referencia a la base del proyecto; usa la red privada) |
| `ADMIN_EMAIL` | correo de Mafer para entrar al panel (sin acentos ni ñ) |
| `ADMIN_PASSWORD` | contraseña segura: 8+ caracteres con letras y números. **Bórrala después del primer despliegue.** |
| `ADMIN_FIRST_NAME` / `ADMIN_LAST_NAME` | nombre de la administradora (opcional) |
| `RESEND_API_KEY` | clave de Resend (paso 4) |
| `MAIL_FROM` | `Auroma Candles <hola@tudominio.com>` (dominio verificado en Resend) |
| `MAIL_REPLY_TO` | `auromacandless@gmail.com` (ahí llegan las respuestas de los clientes) |

Automáticas, no hace falta escribirlas:
- `CLIENT_URL` se toma del dominio público de Railway (`RAILWAY_PUBLIC_DOMAIN`). Si conectas un dominio propio, **define `CLIENT_URL=https://tudominio.com`**.
- `UPLOAD_DIR` y `BG_MODEL_PATH` se ponen dentro del volumen.
- `NODE_ENV=production`, `PORT` y `STORE_TIMEZONE=America/Mexico_City` vienen en la imagen.

Si falta algo indispensable (por ejemplo `CLIENT_URL` sin https, o Stripe sin su secreto de webhook), la tienda **no arranca** y el registro de Railway dice exactamente qué corregir.

## 3. Primer despliegue

Al desplegar, `server/scripts/start-prod.sh` hace todo en orden:

1. `prisma migrate deploy`: crea o actualiza las tablas con las migraciones versionadas.
2. Si la base está vacía, carga los datos de Auroma: la categoría Navidad con sus 5 productos y fotos, el contacto, el horario de 12:30 a 17:30 y las recomendaciones de uso y cuidado. **En los siguientes despliegues no toca nada**, aunque Mafer haya cambiado o borrado productos.
3. Crea el administrador con `ADMIN_EMAIL` y `ADMIN_PASSWORD`.
4. Arranca la tienda.

Cuando veas `API de Auroma Candles escuchando` en **Deployments → Logs**:
- Abre el dominio, entra a `/ingresar` con el correo y la contraseña del administrador.
- **Borra `ADMIN_PASSWORD`** de las variables (Railway vuelve a desplegar; el administrador ya existe).
- En el panel revisa existencias (son ejemplos), capacidad por horario, costos de envío y políticas.

## 4. Correos con Resend

1. Crea una cuenta en [resend.com](https://resend.com) → **Domains → Add domain** con el dominio de la tienda y agrega los registros DNS que te indica (SPF y DKIM).
2. **API Keys → Create** con permiso *Sending access* y cópiala en `RESEND_API_KEY`.
3. `MAIL_FROM` debe usar ese dominio, por ejemplo `Auroma Candles <hola@auromacandles.com>`.

Sin dominio propio Resend solo permite enviarte correos a ti misma, así que la verificación y la recuperación de contraseña de los clientes necesitan el dominio. Mientras tanto la tienda funciona y el registro avisa `No se envió…`; nunca escribe enlaces con tokens en los registros.

Correos que envía la tienda (con el logo de Auroma y un botón):
- Confirmación de correo al crear cuenta.
- Recuperación de contraseña (enlace de un solo uso, vale 1 hora).
- Confirmación cuando un pago con tarjeta queda registrado (solo con Stripe activo).

## 5. Pagos con Stripe (opcional)

Sin claves, el botón de pago aparece como no disponible y los pedidos se hacen por WhatsApp (5616178906). Para cobrar con tarjeta:

1. En Stripe, activa la cuenta y copia las claves **live**: `STRIPE_SECRET_KEY=sk_live_…` y `STRIPE_PUBLISHABLE_KEY=pk_live_…`.
2. **Developers → Webhooks → Add endpoint**: `https://TU-DOMINIO/api/v1/webhooks/stripe` con los eventos
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`.
3. Copia el *Signing secret* en `STRIPE_WEBHOOK_SECRET`.

Más detalles y pruebas con tarjetas de prueba en [STRIPE.md](STRIPE.md).

## 6. Dominio propio y HTTPS

1. Railway → servicio de la tienda → **Settings → Networking → Custom Domain** → escribe el dominio (p. ej. `auromacandles.com`).
2. En tu proveedor de dominio agrega el registro CNAME que indica Railway. El certificado HTTPS se emite solo.
3. Cambia `CLIENT_URL=https://auromacandles.com` y, si usas Stripe, actualiza la URL del webhook.

## 7. Copias de seguridad

- **Railway:** servicio MySQL → **Backups** → activa respaldos programados (diarios). Repite en el volumen de la tienda para las fotos subidas. Los respaldos de Railway se restauran solo dentro del mismo proyecto, así que guarda también una copia externa.
- **Copia externa (mensual o antes de cambios grandes):** con la [CLI de Railway](https://docs.railway.com/guides/cli) en tu computadora:
  ```bash
  railway link            # elige el proyecto
  railway connect MySQL   # abre una consola; o usa MYSQL_PUBLIC_URL con mysqldump:
  mysqldump --single-transaction --routines -h HOST -P PUERTO -u root -p railway > auroma-$(date +%F).sql
  ```
  Los datos de conexión públicos están en las variables del servicio MySQL (`MYSQL_PUBLIC_URL`). Guarda el archivo en un lugar privado: contiene datos de clientes.
- Prueba restaurar de vez en cuando en una base aparte: `mysql -h … -u … -p base_de_prueba < respaldo.sql`.

## 8. Actualizaciones

Cada `git push` a `main` vuelve a desplegar: se construye la imagen, se aplican las migraciones nuevas y se arranca la versión nueva. Si la verificación `/api/v1/health` falla, Railway mantiene la versión anterior.

Reglas para migraciones:
1. Respaldo antes de desplegar cambios en la base.
2. Solo `prisma migrate deploy` en producción (nunca `migrate dev` ni `migrate reset`).
3. Cambios destructivos (renombrar o borrar columnas) en dos despliegues: primero agregar y copiar datos; después eliminar.

## Lista de verificación antes de anunciar la tienda

- [ ] La tienda abre en el dominio con HTTPS y `/api/v1/health` responde `{"ok":true}`.
- [ ] Entraste al panel y borraste `ADMIN_PASSWORD` de las variables.
- [ ] Existencias reales de cada vela (las de ejemplo son 10 piezas y 30 postales).
- [ ] Capacidad por horario, días sin servicio, costos de envío y políticas de cancelación configurados en el panel.
- [ ] Dominio verificado en Resend y prueba de «¿Olvidaste tu contraseña?» con un correo real.
- [ ] Respaldos programados activos en MySQL y en el volumen.
- [ ] Textos legales (términos, privacidad) revisados por asesoría legal.
- [ ] Si se cobra con tarjeta: claves live, webhook registrado y una compra real pequeña reembolsada desde el panel.

## Otras plataformas

La imagen funciona en cualquier servicio que ejecute Docker con un proceso persistente, disco persistente y ~1 GB de RAM (quitar fondos usa memoria). No funciona en plataformas de funciones efímeras (Vercel, Netlify Functions, Cloudflare Workers) sin adaptar la subida de archivos y la limpieza periódica de sesiones. Para la base sirve cualquier MySQL 8 administrado con `utf8mb4`; si es externa, usa una URL con TLS (`?ssl-mode=REQUIRED` o lo que indique el proveedor).
