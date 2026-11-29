import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";

export interface MailMessage {
  to: string;
  subject: string;
  /** Texto plano (siempre se envía, para clientes de correo sin HTML). */
  text: string;
  /** Botón principal del correo (opcional). */
  action?: { label: string; url: string };
}

/** Bandeja en memoria para pruebas automatizadas. */
export const testOutbox: MailMessage[] = [];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Nombre de la tienda configurado en el panel (o el nombre por defecto). */
export async function storeName() {
  const s = await prisma.storeSettings.findUnique({ where: { id: 1 }, select: { storeName: true } }).catch(() => null);
  return s?.storeName || "Auroma Candles";
}

/** Correo HTML con la marca: logotipo, texto y botón. Estilos en línea para Gmail/Outlook. */
export function renderHtml(msg: MailMessage, brand: string) {
  const logo = `${env.CLIENT_URL}/marca/auroma-logo.png`;
  const paragraphs = msg.text
    .split(/\n\s*\n/)
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const button = msg.action
    ? `<p style="margin:24px 0"><a href="${esc(msg.action.url)}" style="display:inline-block;background:#71142a;color:#ffffff;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:999px">${esc(msg.action.label)}</a></p>`
    : "";
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f3e4d6;font-family:Nunito,Segoe UI,Arial,sans-serif;color:#3b0d15">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fdf9f5;border-radius:20px;overflow:hidden;border:1px solid #e3c8ae">
<tr><td align="center" style="padding:28px 24px 8px"><img src="${logo}" alt="${esc(brand)}" width="150" style="display:block;width:150px;height:auto"></td></tr>
<tr><td style="padding:8px 32px 28px;font-size:15px">${paragraphs}${button}</td></tr>
<tr><td style="padding:16px 32px;background:#56131b;color:#f8ece0;font-size:12px;text-align:center">${esc(brand)} · Ilumina tus momentos</td></tr>
</table></td></tr></table></body></html>`;
}

/**
 * Envío de correo con Resend (API HTTPS) cuando RESEND_API_KEY está configurada.
 * Sin clave: en desarrollo el mensaje se imprime en la consola; en producción solo se avisa
 * (nunca se escriben enlaces con tokens en los registros del servidor).
 */
export async function sendMail(msg: MailMessage): Promise<void> {
  if (env.isTest) {
    testOutbox.push(msg);
    return;
  }
  const text = msg.action ? `${msg.text}\n\n${msg.action.label}: ${msg.action.url}` : msg.text;
  if (!env.RESEND_API_KEY) {
    if (env.isProd) console.warn(`[correo] No se envió «${msg.subject}»: falta RESEND_API_KEY.`);
    else console.info(`\n✉️  [correo de desarrollo] De: ${env.MAIL_FROM}\nPara: ${msg.to}\nAsunto: ${msg.subject}\n\n${text}\n`);
    return;
  }
  const brand = await storeName();
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [msg.to], subject: msg.subject, text, html: renderHtml(msg, brand), reply_to: env.MAIL_REPLY_TO || undefined }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    // Solo el código y el mensaje del proveedor: nunca el contenido del correo.
    const detail = await res.json().catch(() => ({}));
    console.error(`[correo] Resend respondió ${res.status}: ${(detail as { message?: string }).message ?? "sin detalle"}`);
  }
}
