import { whatsappUrl } from "../lib/whatsapp";
import { Camera as Instagram, Clock, Mail, MapPin, MessageCircle, Phone, Truck } from "lucide-react";
import { money } from "../lib/format";
import type { StoreSettings } from "../types";

/**
 * Pedidos y entregas: solo los datos que la tienda configuró en el panel (dirección, horarios, número),
 * sin textos inventados. Las tarjetas sin dato no se muestran.
 */
export function DeliveryInfo({ s }: { s: StoreSettings }) {
  const cards = [
    s.whatsapp && { Icon: MessageCircle, title: "Pedidos por WhatsApp", body: <a href={whatsappUrl(s.whatsapp)} target="_blank" rel="noreferrer noopener" className="font-semibold text-cafe-900 hover:text-rosa-600">{s.contactPhone || s.whatsapp}</a> },
    s.deliveryHours?.length && { Icon: Truck, title: "Horario de entregas", body: <span className="font-semibold text-cafe-900">{s.deliveryHours.join(" · ")}</span> },
    s.businessHours && { Icon: Clock, title: "Horario de atención", body: <span className="font-semibold text-cafe-900">{s.businessHours}</span> },
    s.pickupAddress && { Icon: MapPin, title: "Dirección", body: <span className="font-semibold text-cafe-900">{s.pickupAddress}</span> },
    s.deliveryEnabled && s.deliveryFeeCents != null && { Icon: Truck, title: "Envío a domicilio", body: <span className="font-semibold text-cafe-900">{money(s.deliveryFeeCents)}{s.deliveryCoverage ? ` · ${s.deliveryCoverage}` : ""}</span> },
  ].filter(Boolean) as { Icon: typeof Clock; title: string; body: React.ReactNode }[];
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {cards.map(({ Icon, title, body }) => (
        <div key={title} className="tarjeta flex items-start gap-4 p-6">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-rosa-100 text-rosa-600"><Icon className="size-5" /></span>
          <div>
            <h3 className="text-sm font-bold text-cafe-500">{title}</h3>
            <p className="mt-1 text-[16px] leading-snug">{body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ContactInfo({ s }: { s: StoreSettings }) {
  const rows = [
    s.whatsapp && { Icon: MessageCircle, label: `WhatsApp ${s.contactPhone || s.whatsapp}`, href: whatsappUrl(s.whatsapp) },
    s.contactPhone && { Icon: Phone, label: `Teléfono ${s.contactPhone}`, href: `tel:${s.contactPhone.replace(/\s/g, "")}` },
    s.contactEmail && { Icon: Mail, label: s.contactEmail, href: `mailto:${s.contactEmail}` },
    s.instagramUrl && { Icon: Instagram, label: `@${s.instagramUrl.replace(/\/+$/, "").split("/").pop()}`, href: s.instagramUrl },
    s.pickupAddress && { Icon: MapPin, label: s.pickupAddress },
    s.businessHours && { Icon: Clock, label: s.businessHours },
  ].filter(Boolean) as { Icon: typeof Phone; label: string; href?: string }[];

  if (rows.length === 0) {
    return <p className="text-sm text-cafe-500">Muy pronto publicaremos nuestros datos de contacto.</p>;
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {rows.map(({ Icon, label, href }) => (
        <li key={label} className="flex items-center gap-3 text-sm">
          <span className="grid size-9 place-items-center rounded-full bg-rosa-100 text-rosa-600"><Icon className="size-4" /></span>
          {href ? <a href={href} className="font-semibold hover:text-rosa-600" target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">{label}</a> : <span className="font-semibold">{label}</span>}
        </li>
      ))}
    </ul>
  );
}
