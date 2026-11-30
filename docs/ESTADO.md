# Estado del proyecto — primera versión

Fecha: 22 de octubre de 2026. Base de datos: **MySQL 8** (se migró desde PostgreSQL a petición del proyecto).

## Verificado en esta ejecución

Entorno: MySQL 8.0.46 local, Node 22, pnpm 10.28.

- `pnpm typecheck` sin errores en cliente y servidor.
- `pnpm build` compila backend y frontend; la API compilada arranca y responde.
- **50 pruebas automatizadas pasando** (45 de integración del backend contra MySQL 8, repetidas varias veces sin fallos intermitentes, + 5 unitarias del frontend):
  - Registro (siempre cliente, rechaza `role`), validaciones, correo duplicado.
  - Inicio de sesión con mensaje genérico, bloqueo tras 5 intentos, cierre de sesión en servidor.
  - Recuperación de contraseña con token de un solo uso y expiración; verificación de correo.
  - Rutas administrativas: 401 sin sesión, 403 para clientes; rechazo de orígenes no permitidos.
  - Catálogo: solo publicados, filtros de búsqueda, categoría y precio.
  - Carrito: precios calculados en servidor con variantes y opciones, rechazo de precios enviados por el cliente, opciones inválidas, existencias, cambios de precio, fusión del carrito de invitado.
  - Pedidos: creación con apartado de inventario, idempotencia, aviso de cambio de total, días bloqueados, **venta concurrente de las últimas unidades**, cupones con límite de usos, acceso a pedidos ajenos (404), cancelación con liberación, reglas de entrega a domicilio.
  - Configuración de la tienda: días sin servicio guardados como JSON y aplicados a la disponibilidad; rechazo de campos internos.
  - Stripe (cliente simulado + firmas reales del SDK): importes de Checkout desde el servidor, reutilización de sesión, la página de éxito no marca pagado, **firma inválida rechazada**, **eventos duplicados ignorados**, pagos asíncronos, importe alterado rechazado, expiración que libera inventario, reembolsos parciales sin reabastecer, clientes sin acceso a reembolsos, transiciones de pedido válidas y auditoría.
- Recorrido en navegador (Chromium headless): portada, catálogo, personalización del pastel (total estimado = total del servidor), carrito, registro con conservación del carrito, checkout con fecha y horario, menú móvil, inicio de sesión de administrador y dashboard. Sin errores de consola.

## Funciona (implementado y conectado)

- Tienda pública: inicio, catálogo con filtros/orden/paginación, categorías, promociones, detalle con personalizador, favoritos.
- Cuentas: registro, inicio/cierre de sesión, verificación de correo, recuperación de contraseña, perfil, cambio de contraseña, direcciones, historial y detalle de pedidos, cancelación de pendientes, reintento de pago.
- Carrito persistente (invitado y cliente) con totales del servidor.
- Checkout: recogida/domicilio, fecha y franja con cupo y anticipación, cupones, notas, resumen del servidor, aceptación de condiciones.
- Stripe Checkout y webhooks con verificación de firma, idempotencia y reembolsos (código y pruebas listos; requiere tus claves).
- Panel: dashboard con datos reales, productos (imágenes, variantes, opciones con recargo), categorías, inventario con movimientos, pedidos con transiciones e historial, clientes, pagos y reembolsos, cupones, configuración de tienda/entregas/horarios/días bloqueados.

## No verificado aquí (falta configuración externa)

- **Pago real de prueba con Stripe**: no hay claves en este entorno. El flujo está cubierto con un doble de prueba; al poner tus claves `sk_test_` y ejecutar `stripe listen`, prueba con la tarjeta `4242…` (ver STRIPE.md).
- **Migración de MySQL**: el entorno de desarrollo bloqueaba la descarga del motor nativo de Prisma y su versión WebAssembly no soporta MySQL. Para las pruebas, las tablas se crearon a partir de la definición oficial del esquema (`get_dmmf`). **La migración versionada se genera en tu equipo** con `pnpm db:migrate` (nombre: `init`) y debe subirse al repositorio.
- **Tipografías de Google Fonts**: bloqueadas en este entorno; las capturas usan la tipografía de respaldo.

## Producción (29 nov 2026)

- Despliegue en Railway con `Dockerfile` y `railway.json`: MySQL 8 en el mismo proyecto, volumen en `/data` para fotos y modelo.
- `server/scripts/start-prod.sh`: migraciones, datos iniciales solo con base vacía, primer administrador y arranque.
- Correos con Resend (HTML con la marca): verificación, recuperación de contraseña y confirmación de pago.
- Verificación al arrancar en producción: se detiene si falta https en `CLIENT_URL`, si la base apunta a localhost o si Stripe no tiene secreto de webhook.
- Probado con una instalación limpia en modo producción: tienda, panel, subida de fotos sin fondo, cabeceras de seguridad y que no se registren tokens. La imagen de Docker no se pudo construir en este entorno (Docker Hub bloqueado); se construye en Railway.

## Modo de operación: vitrina + inventario + clientes (30 nov 2026)

- La tienda no cobra en línea: el carrito envía el pedido por WhatsApp. Si algún día se configuran claves de Stripe, reaparecen checkout, pedidos en línea, pagos y cupones.
- **Ventas por WhatsApp** (`POST /admin/sales`): la administración registra cada pedido cerrado; descuenta existencias con control de concurrencia (no deja vender más de lo que hay), guarda el precio del momento y, opcionalmente, liga la venta a un cliente. Movimiento de inventario tipo `SALE` (migración `20261130120000_ventas_whatsapp`).
- **Resumen del panel**: ventas registradas (hoy, mes, 14 días), piezas y valor del inventario, clientes, más vendidas, inventario bajo y últimos movimientos.
- **Clientes**: WhatsApp, compras, favoritos, último acceso; botón para generar un enlace de un solo uso (24 h) para crear nueva contraseña y enviarlo por WhatsApp.
- **Cuenta del cliente**: Mis compras (lo que registra la tienda), favoritos, direcciones, datos y contraseña; WhatsApp opcional al registrarse. Sin proveedor de correo, «Recuperar contraseña» lleva a WhatsApp y no se muestra el aviso de verificar correo.
- Pruebas nuevas en `server/tests/sales.test.ts` (ventas, sobreventa, ventas simultáneas, permisos, compras por cliente, enlace de contraseña, WhatsApp en registro, último acceso).

## Revisión de seguridad (30 nov 2026)

- Dependencias: `pnpm audit --prod` sin vulnerabilidades. Se actualizó `zod` a 4.x (mensajes en español con `z.locales.es()`) y se fijaron versiones seguras de `mariadb`, `deepmerge-ts` y `effect` en `pnpm-workspace.yaml`.
- Inicio de sesión: el tiempo de respuesta ya no revela si un correo existe (hash ficticio con el mismo costo).
- Fotos: al conservar el fondo, la imagen se vuelve a codificar y se quitan los metadatos (ubicación GPS, modelo del teléfono).
- `/uploads`: archivo inexistente o ruta con «..» responde 404 (antes 500, sin exponer datos).
- Referer mal formado se trata como «sin origen» (403 en producción).
- Vitrina (Cloudflare): sin credenciales en el código; acceso al panel con huella SHA-256 definida al compilar; contraseñas de cuentas de prueba guardadas como huella en el navegador.
- Verificado en modo producción: cabeceras (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy), cookies HttpOnly + Secure + SameSite=Lax, CSRF por origen, permisos de cliente/administración, bloqueo tras 5 intentos, registro sin poder asignarse rol, mensajes de error sin trazas, existencias exactas no expuestas, sin secretos en el JavaScript público.

## Pendiente (siguientes etapas)

1. Adjuntar imagen de referencia en pasteles personalizados.
2. Reportes con filtros por fecha y exportación CSV.
3. Promociones por categoría, por cantidad y paquetes (hoy: precio promocional por producto y cupones).
4. Zonas de cobertura con costo por zona (hoy: costo único y descripción de cobertura).
5. Reseñas de productos (el modelo `ProductReview` existe; falta interfaz y moderación).
6. Gestión de contenidos de la portada desde el panel (banner y textos).
7. Almacenamiento de imágenes en servicio de objetos (en producción se guardan en el volumen persistente de Railway, con respaldos).
8. Página de historial de auditoría en el panel (el endpoint existe).
9. Pruebas E2E automatizadas en CI y pruebas de componentes del frontend.
