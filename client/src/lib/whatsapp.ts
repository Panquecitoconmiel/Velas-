import { money } from "./format";
import type { Cart } from "../types";

/** Enlace al chat de WhatsApp. Los números de México de 10 dígitos se completan con la lada 52. */
export function whatsappUrl(phone: string | null | undefined) {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length === 10) digits = `52${digits}`; // número de México sin lada de país
  return `https://wa.me/${digits}`;
}

export function whatsappLink(phone: string | null | undefined, text: string) {
  return `${whatsappUrl(phone)}?text=${encodeURIComponent(text)}`;
}

export function cartMessage(cart: Cart, storeName = "Auroma Candles") {
  const lines = cart.items.map((it) => {
    const extra = [it.variantName, ...it.customizations.map((c) => `${c.optionName}: ${c.value}`)].filter(Boolean).join(" · ");
    return `• ${it.quantity} × ${it.product.name}${extra ? ` (${extra})` : ""} — ${money(it.lineTotalCents)}`;
  });
  return [
    `¡Hola, ${storeName}! Quiero hacer este pedido:`,
    "",
    ...lines,
    "",
    `Total: ${money(cart.subtotalCents)}`,
    "",
    "Mi nombre: ",
    "Entrega (recoger en tienda o a domicilio): ",
    "Fecha en que lo necesito: ",
    "",
    "¿Me confirman disponibilidad y forma de pago? ¡Gracias!",
  ].join("\n");
}
