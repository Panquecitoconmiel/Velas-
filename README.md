# Auroma Candles — Velas artesanales en línea

> «Ilumina tus momentos»

Tienda web de Auroma Candles (desarrollada por Lolos Dev): velas artesanales de cera de soya, por temporadas y para eventos. Incluye cuentas de cliente, carrito, pedidos con fecha y horario, pago con Stripe Checkout o pedido por WhatsApp, y panel administrativo.

El catálogo inicial tiene solo la colección de **Navidad** con el **¡Gingerbread latte!**; el resto se agrega desde el panel.

### Fotos sin fondo (hasta 4 por producto)

En **Panel › Productos** cada vela acepta hasta **4 fotos** (JPG, PNG o WEBP de hasta 10 MB; se pueden arrastrar varias a la vez). Al subirlas, el servidor **les quita el fondo** y las guarda como WEBP transparente, recortadas a la vela. La primera foto es la principal: se usa en el catálogo y en la portada de la temporada.

- El fondo se quita en el propio servidor con el modelo abierto IS-Net (`isnet-general-use`, licencia Apache-2.0) y `onnxruntime-node`; no se envían fotos a servicios externos.
- El modelo (~170 MB) se descarga solo la primera vez que se sube una foto y se guarda en `server/models/` (configurable con `BG_MODEL_PATH` / `BG_MODEL_URL`). Cada foto tarda unos 3 segundos y el servidor necesita alrededor de 1 GB de memoria.
- Si no se pudo quitar el fondo (por ejemplo, sin internet la primera vez), la foto se sube tal cual y el panel lo avisa. La casilla «Quitar el fondo al subir» permite subir una foto con su fondo original.
- Consejo: fotos sobre una superficie lisa y sin manos dan el mejor resultado (las manos se consideran parte del objeto).

### Ficha del producto

Cada producto muestra tres pestañas: **Descripción** (párrafos separados por una línea en blanco), **Detalles** (un dato por renglón: peso, duración, aroma…) y **Uso y cuidado** (las recomendaciones de la tienda, que se editan una sola vez en **Panel › Configuración**).

### Temporadas

El sitio cambia de colores, portada y colección destacada según la temporada. **Solo la administradora la cambia**, en **Panel › Configuración › Temporada del sitio**; se aplica al momento:

- **Velvet cocoa** (todo el año): #56131B, #71142A, #A77F60 y #E3C8AE, con chispas doradas en la portada.
- **Navidad**: Coral #7D2826, Candle #EFE9D7, Leaf #898861 y Juniper #343723, con nieve.
- **Día de muertos**: morado, cempasúchil y magenta, con pétalos.
- **Amor y amistad**: vino, rojo y rosa, con corazones.

Los colores de cada temporada están en `client/src/styles/index.css` y los textos en `client/src/lib/seasons.ts`. Las fotos de las velas de demostración (recortadas sin fondo) están en `client/public/productos/velas/` y se reemplazan desde el panel.

**Si ya tenías la base de datos de la versión de postres:** ejecuta `pnpm db:deploy` (agrega la columna de temporada) y luego `pnpm db:seed`, que crea el catálogo de velas y archiva los postres sin borrar pedidos.

| Capa | Tecnología |
|---|---|
| Frontend | React 19, TypeScript, Vite 7, Tailwind CSS 4, TanStack Query, React Router 7 |
| Backend | Node.js (≥ 20.19), Express 5, TypeScript, Zod |
| Base de datos | MySQL 8 + Prisma 6 (cliente sin binario nativo, con adaptador de MySQL/MariaDB) |
| Pagos | Stripe Checkout + webhooks firmados |
| Pruebas | Vitest + Supertest (integración contra MySQL real) |
| Paquetes | **pnpm** (workspaces) |

## Demostración del diseño (sin base de datos)

Para enseñar la tienda a un cliente existe un **modo vitrina** que funciona sin servidor ni MySQL y se publica gratis en Cloudflare Pages. Ver [docs/DEMO.md](docs/DEMO.md).

## Estructura

```
mafer/
├── client/                 # Tienda y panel administrativo (React)
│   ├── public/demo/        # Ilustraciones SVG de demostración (originales)
│   └── src/
│       ├── components/     # Logo, tarjetas de producto, formularios, UI base
│       ├── context/        # Sesión y notificaciones
│       ├── hooks/          # Consultas y acciones del carrito
│       ├── layouts/        # Tienda y panel administrativo
│       ├── lib/            # Formato de moneda y fechas
│       ├── pages/          # Páginas públicas, cuenta y admin/
│       ├── services/       # Cliente HTTP de la API
│       ├── styles/         # Tokens de marca (Tailwind @theme)
│       └── types/
├── server/                 # API REST /api/v1
│   ├── prisma/             # schema.prisma, migraciones (se generan con db:migrate) y seed
│   ├── src/
│   │   ├── config/         # Entorno, Prisma, Stripe
│   │   ├── controllers/    # Capa HTTP
│   │   ├── middleware/     # Sesión, roles, CSRF, rate limit, errores
│   │   ├── routes/         # Definición de rutas
│   │   ├── scripts/        # create-admin
│   │   ├── services/       # Lógica de negocio (catálogo, carrito, pedidos, pagos…)
│   │   ├── utils/
│   │   └── validators/     # Esquemas Zod
│   ├── tests/              # Pruebas de integración
│   └── uploads/            # Imágenes subidas desde el panel (no se versionan)
└── docs/                   # API, Stripe y despliegue
```

## Puesta en marcha (desarrollo)

Requisitos: Node.js 20.19 o superior, pnpm 10 y **MySQL 8.0** o superior.

```bash
# 1. Dependencias (también genera el cliente de Prisma)
pnpm install

# 2. Variables de entorno
cp server/.env.example server/.env
cp client/.env.example client/.env
#    Edita server/.env: DATABASE_URL y TEST_DATABASE_URL (bases distintas)
#    Formato: mysql://root:TU_CONTRASEÑA@localhost:3306/auroma
```

```sql
-- 3. Bases de datos (en MySQL Workbench o en la consola `mysql -u root -p`)
CREATE DATABASE mafer CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE mafer_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```bash
# 4. Tablas y datos de demostración
pnpm db:migrate          # la primera vez crea la migración: escribe "init" cuando pregunte el nombre
pnpm db:seed             # 8 categorías, 10 productos, 3 franjas horarias (demostración)

# 5. Primer administrador (único camino para crear administradores)
ADMIN_EMAIL=tu@correo.com ADMIN_PASSWORD='UnaClaveSegura1' \
ADMIN_FIRST_NAME=Fernanda ADMIN_LAST_NAME=Mafer pnpm admin:create

# 6. Iniciar frontend + backend
pnpm dev
```

- Tienda: http://localhost:5173
- Panel: http://localhost:5173/admin
- API: http://localhost:4000/api/v1 (Vite la sirve en el mismo origen mediante proxy)

La primera vez, `pnpm db:migrate` crea la carpeta `server/prisma/migrations/`. **Súbela al repositorio** (`git add server/prisma/migrations && git commit -m "Migración inicial" && git push`): es la que se usará en producción.

Para que la base de pruebas tenga las mismas tablas:

```powershell
# Windows PowerShell
$env:DATABASE_URL="mysql://root:TU_CONTRASEÑA@localhost:3306/mafer_test"; pnpm --filter ./server exec prisma migrate deploy; Remove-Item Env:DATABASE_URL
```

```bash
# macOS / Linux
DATABASE_URL=mysql://root:TU_CONTRASEÑA@localhost:3306/mafer_test pnpm --filter ./server exec prisma migrate deploy
```

### Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Frontend y backend con recarga en caliente |
| `pnpm test` | Pruebas del backend (integración) y del frontend |
| `pnpm typecheck` | Verificación de tipos de ambos paquetes |
| `pnpm build` | Compila backend (`server/dist`) y frontend (`client/dist`) |
| `pnpm start` | Inicia la API compilada |
| `pnpm db:migrate` / `db:deploy` | Migraciones en desarrollo / producción |
| `pnpm db:seed` | Datos de demostración (idempotente) |
| `pnpm admin:create` | Crea el primer administrador (`-- --promote` convierte una cuenta existente) |

### Correos en desarrollo

Sin `RESEND_API_KEY`, los enlaces de **verificación de correo** y **recuperación de contraseña** se imprimen en la consola del servidor. En producción los correos salen por Resend con el logo de la tienda (ver docs/DESPLIEGUE.md).

## Pagos con Stripe

Sin `STRIPE_SECRET_KEY` la tienda funciona completa, pero el botón «Confirmar y pagar» aparece deshabilitado con un aviso. Para activar pagos de prueba sigue [docs/STRIPE.md](docs/STRIPE.md).

## Decisiones importantes

- **Importes en centavos (enteros)**, moneda MXN, igual que la unidad que usa Stripe.
- **El servidor calcula todos los precios**: variantes, personalizaciones, cupones, envío e impuestos. El cliente nunca envía precios (los esquemas Zod son estrictos).
- **Pedido ≠ pago**: un pedido se crea como «Pendiente de pago»; solo pasa a «Confirmado» cuando Stripe confirma el pago (webhook verificado o consulta directa a Stripe). La página de éxito no marca nada como pagado.
- **Inventario**: los productos con existencias se *apartan* al crear el pedido (decremento condicional, nunca negativo) y se *liberan* si el pago expira, falla o el pedido se cancela antes de prepararse. Un reembolso **no** devuelve existencias.
- **Sesiones** en base de datos con cookie `HttpOnly` + `SameSite=Lax` (`Secure` en producción); solo se guarda el hash del token. CSRF mitigado con verificación de `Origin`.
- **Precios con impuestos incluidos** por defecto; tasa, envío, horarios y datos de contacto se configuran en el panel (no se inventan).
- **MySQL 8**: la búsqueda no distingue mayúsculas ni acentos (intercalación `utf8mb4`); el cupo por horario se protege con `SELECT … FOR UPDATE` dentro de la transacción del pedido.
- **Cliente de Prisma sin binario nativo** (`engineType = "client"` + `@prisma/adapter-mariadb`, compatible con MySQL): simplifica despliegues en contenedores.

## Estado de esta primera versión

Consulta [docs/ESTADO.md](docs/ESTADO.md) para la lista detallada de lo que funciona, lo verificado y lo pendiente.

## Producción

Base de datos **MySQL 8 en Railway**, tienda + API en un solo servicio de Railway (`Dockerfile`), fotos en un volumen persistente y correos con **Resend**. El primer despliegue crea las tablas, carga el catálogo de Navidad y el administrador. Paso a paso en [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

Documentación adicional: [Demostración](docs/DEMO.md) · [API](docs/API.md) · [Stripe](docs/STRIPE.md) · [Despliegue](docs/DESPLIEGUE.md)
