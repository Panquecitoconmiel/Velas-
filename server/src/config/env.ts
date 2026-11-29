import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_URL: z.string().url().default("http://localhost:5173"),
  CORS_ORIGINS: z.string().optional().default(""),
  DATABASE_URL: z.string().min(1, "DATABASE_URL es obligatoria"),
  TEST_DATABASE_URL: z.string().optional(),
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(14),
  STRIPE_SECRET_KEY: z.string().optional().default(""),
  STRIPE_PUBLISHABLE_KEY: z.string().optional().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(""),
  STRIPE_CURRENCY: z.string().toLowerCase().default("mxn"),
  MAIL_FROM: z.string().default("Auroma Candles <no-reply@example.com>"),
  /** Clave de Resend (resend.com) para enviar correos. Sin ella no se envían correos en producción. */
  RESEND_API_KEY: z.string().optional().default(""),
  /** Correo al que llegan las respuestas de los clientes (p. ej. auromacandless@gmail.com). */
  MAIL_REPLY_TO: z.string().email().optional().or(z.literal("")),
  STORE_TIMEZONE: z.string().default("America/Mexico_City"),
  /** Carpeta de imágenes subidas. En Railway apunta a un volumen persistente (p. ej. /data/uploads). */
  UPLOAD_DIR: z.string().optional(),
  /** Modelo para quitar el fondo de las fotos (isnet-general-use, ~170 MB). Se descarga solo la primera vez. */
  BG_MODEL_PATH: z.string().optional(),
  BG_MODEL_URL: z.string().url().default("https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx"),
  /** Carpeta con la tienda compilada (client/dist). En producción la API también la sirve. */
  CLIENT_DIST_DIR: z.string().optional(),
});

// En Railway, si no se define CLIENT_URL se usa el dominio público que asigna la plataforma,
// y las imágenes subidas y el modelo para quitar fondos se guardan en el volumen persistente.
const source = { ...process.env };
if (!source.CLIENT_URL && source.RAILWAY_PUBLIC_DOMAIN) source.CLIENT_URL = `https://${source.RAILWAY_PUBLIC_DOMAIN}`;
if (!source.CLIENT_URL && source.RENDER_EXTERNAL_URL) source.CLIENT_URL = source.RENDER_EXTERNAL_URL;
const volume = source.RAILWAY_VOLUME_MOUNT_PATH;
if (volume) {
  source.UPLOAD_DIR ||= `${volume}/uploads`;
  source.BG_MODEL_PATH ||= `${volume}/models/isnet-general-use.onnx`;
}

const parsed = schema.safeParse(source);
if (!parsed.success) {
  console.error("Variables de entorno inválidas:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

if (raw.NODE_ENV === "production") {
  // Errores que impiden operar con seguridad: se detiene el arranque.
  const fatal: string[] = [];
  if (!raw.CLIENT_URL.startsWith("https://")) fatal.push("CLIENT_URL debe ser la dirección https pública de la tienda.");
  if (/localhost|127\.0\.0\.1/.test(raw.DATABASE_URL) && !source.ALLOW_LOCAL_DB) fatal.push("DATABASE_URL apunta a localhost.");
  if (raw.STRIPE_SECRET_KEY && !raw.STRIPE_WEBHOOK_SECRET) fatal.push("Con STRIPE_SECRET_KEY también se necesita STRIPE_WEBHOOK_SECRET.");
  if (fatal.length) {
    console.error(`Configuración de producción incompleta:\n- ${fatal.join("\n- ")}`);
    process.exit(1);
  }
  if (raw.STRIPE_SECRET_KEY.startsWith("sk_test_")) console.warn("Aviso: se está usando una clave de PRUEBA de Stripe en producción.");
  if (!raw.RESEND_API_KEY) console.warn("Aviso: falta RESEND_API_KEY; no se enviarán correos de verificación ni de recuperación.");
  if (raw.MAIL_FROM.includes("example.com")) console.warn("Aviso: MAIL_FROM usa example.com; pon un remitente de tu dominio verificado en Resend.");
}

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === "production",
  isTest: raw.NODE_ENV === "test",
  corsOrigins: [raw.CLIENT_URL, ...raw.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)],
  stripeEnabled: raw.STRIPE_SECRET_KEY.length > 0,
};
