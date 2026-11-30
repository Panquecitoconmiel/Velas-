# Demostración de diseño (modo vitrina)

Versión de la tienda de Auroma Candles para **mostrar el diseño a clientes**. Funciona sin servidor ni base de datos y se publica gratis en **Cloudflare Pages**.

## Qué se puede hacer

- Recorrer portada, catálogo, búsqueda y la ficha de cada vela (descripción, detalles, uso y cuidado).
- Armar el carrito y **enviar el pedido por WhatsApp** (el mensaje se escribe solo). La tienda no cobra en línea.
- Crear una cuenta de cliente (con WhatsApp opcional), guardar favoritos y ver **Mis compras**.
- Entrar al **panel** desde «Acceso administración» (al pie de la página) con el correo y la contraseña que solo conoce la administradora (ver abajo):
  - **Registrar venta** de un pedido cerrado por WhatsApp: descuenta existencias y, si eliges a la clienta, aparece en su cuenta.
  - Ver el **Resumen** (ventas, existencias, clientes), **Clientes** (WhatsApp, compras, favoritos) y generar un **enlace para nueva contraseña**.
  - Cambiar la temporada del sitio (Configuración › Temporada del sitio).
  - Productos, categorías y configuración se ven en modo solo lectura.

Todo lo que hace cada visitante (cuentas, carrito, ventas de prueba) se guarda **solo en su navegador**. No se envían correos ni mensajes.

## Publicar en Cloudflare Pages (una sola vez)

1. Entra a https://dash.cloudflare.com (crea tu cuenta gratis si no tienes).
2. Menú **Workers & Pages** → **Create** → pestaña **Pages** → **Connect to Git**.
3. Conecta tu cuenta de GitHub y elige el repositorio **Velas-** (si no aparece, usa «Configure GitHub App» y dale acceso a ese repositorio).
4. Configuración de compilación:
   - **Framework preset:** None
   - **Build command:** `pnpm --filter ./client build:demo`
   - **Build output directory:** `client/dist`
   - (Root directory: déjalo vacío)
5. **Save and Deploy**. En 2–3 minutos queda en `https://NOMBRE-DEL-PROYECTO.pages.dev`.

Cada vez que subas cambios a `main` en GitHub, Cloudflare vuelve a publicar la demostración sola.
No hay que configurar variables: la versión de Node se toma de `.node-version` y, en Cloudflare, la instalación omite la preparación de la base de datos (no se usa en la demostración).

## Acceso al panel de la vitrina

La contraseña no está escrita en el código. En Cloudflare Pages → proyecto → **Settings → Variables and Secrets** (entorno *Production*) agrega:

| Variable | Valor |
|---|---|
| `VITE_DEMO_ADMIN_EMAIL` | correo de la administradora |
| `VITE_DEMO_ADMIN_SHA256` | huella de su contraseña |

Para obtener la huella, en tu computadora: `pnpm --filter ./client demo:hash` (pide la contraseña sin mostrarla e imprime la línea `VITE_DEMO_ADMIN_SHA256=…`). Después vuelve a desplegar (**Deployments → Retry deployment**). Sin estas variables, el panel de la vitrina no acepta inicios de sesión.

La tienda real con base de datos (Railway) usa sus propias credenciales: las de `ADMIN_EMAIL` y `ADMIN_PASSWORD` del primer despliegue.

## Probarla en tu computadora

```bash
pnpm --filter ./client build:demo
pnpm --filter ./client preview:demo
```

Abre http://localhost:4173/

## Catálogo actual

Velas de ejemplo, todas con fotos de referencia que proporcionó la clienta, recortadas sin fondo: recuerdos de bautizo, baby shower, bodas, XV años y cumpleaños; colecciones de Navidad, Día de muertos y Amor y amistad (que incluye las velas con forma de postre), y aromáticas. Nombres, precios (MXN) y existencias son de ejemplo.

Las fotos están en `client/public/productos/velas/` y `client/public/productos/`. Son **imágenes de referencia**: antes de vender, reemplázalas por fotos propias desde el panel.

En el catálogo las velas se muestran sin recuadro y brillan, como encendidas, al pasar el cursor o tocarlas.

## Cambiar los productos de la demostración

El catálogo base está en `server/prisma/catalog.ts` (lo usa `pnpm db:seed` en la tienda real). Los datos de la demostración se exportan de ahí a `client/src/services/demo/data.json`. La lógica que imita al servidor está en `client/src/services/demo/mock.ts`. La versión normal de la tienda (`pnpm build`) **no** incluye estos archivos.

## GitHub Pages (alternativa)

Usa `pnpm --filter ./client build:demo:github` con la variable `VITE_BASE=/NOMBRE-DEL-REPOSITORIO/` y publica `client/dist`.
