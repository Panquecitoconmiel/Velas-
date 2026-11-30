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
    // Cada opción elegida en su propio renglón, para que se lea fácil en WhatsApp.
    const extra = [
      it.variantName && `Presentación: ${it.variantName}`,
      ...it.customizations.flatMap((c) =>
        /^Pieza 1: /.test(c.value) ? [`${c.optionName}:`, ...c.value.split(/, (?=Pieza \d+: )/).map((x) => `   ${x}`)] : [`${c.optionName}: ${c.value}`],
      ),
    ].filter(Boolean);
    return [`• ${it.quantity} × ${it.product.name} — ${money(it.lineTotalCents)}`, ...extra.map((e) => `   ${e}`)].join("\n");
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
