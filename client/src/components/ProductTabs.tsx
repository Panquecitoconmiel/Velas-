import { Flame } from "lucide-react";
import { parseDetails } from "../lib/details";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

/** Párrafos separados por una línea en blanco. */
function Paragraphs({ text }: { text: string }) {
  return (
    <div className="space-y-4">
      {text.split(/\n\s*\n/).map((p, i) => <p key={i} className="leading-relaxed whitespace-pre-line text-cafe-700">{p.trim()}</p>)}
    </div>
  );
}

/** Ficha técnica: cada dato en su casilla, con ícono y título. */
function Specs({ text }: { text: string }) {
  const rows = parseDetails(text);
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {rows.map(({ label, value, Icon }, i) => (
        <div key={i} className="flex items-start gap-3.5 rounded-2xl border border-crema-300 bg-crema-50/70 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-oro shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-oro)_30%,transparent)]">
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0 pt-0.5">
            {label && <dt className="text-xs font-bold text-cafe-400">{label}</dt>}
            <dd className="leading-snug font-semibold text-cafe-900">{value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

/**
 * Recomendaciones de uso y cuidado: cada consejo con su ícono. Los renglones sueltos del final
 * (después de una línea en blanco) son notas; el último se muestra como firma de la marca.
 */
function Care({ text }: { text: string }) {
  const [first, ...rest] = text.split(/\n\s*\n/);
  const tips = parseDetails(first);
  const notes = rest.flatMap((b) => b.split("\n")).map((l) => l.trim()).filter(Boolean);
  const firma = notes.length > 1 ? notes[notes.length - 1] : null;
  const sueltas = firma ? notes.slice(0, -1) : notes;
  return (
    <div>
      <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {tips.map(({ label, value, Icon }, i) => (
          <li key={i} className="flex gap-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-rosa-600 text-white"><Icon className="size-[18px]" aria-hidden="true" /></span>
            <p className="leading-relaxed text-cafe-700">
              {label && <strong className="block font-display text-[16px] font-semibold text-cafe-900">{label}</strong>}
              {value}
            </p>
          </li>
        ))}
      </ul>
      {sueltas.map((n, i) => (
        <p key={i} className="mt-7 rounded-2xl bg-rosa-100 px-5 py-3.5 text-center font-semibold text-cafe-700">{n}</p>
      ))}
      {firma && (
        <div className="mt-9 text-center">
          <div className="adorno" aria-hidden="true"><Flame className="size-4" /></div>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-cafe-500 italic">{firma}</p>
        </div>
      )}
    </div>
  );
}

/** Pestañas accesibles de la ficha del producto: descripción, detalles y recomendaciones. */
export function ProductTabs({ description, details, care }: { description: string; details?: string | null; care?: string | null }) {
  const tabs: { id: string; label: string; body: ReactNode }[] = [
    { id: "descripcion", label: "Descripción", body: <Paragraphs text={description} /> },
    ...(details?.trim() ? [{ id: "detalles", label: "Detalles", body: <Specs text={details} /> }] : []),
    ...(care?.trim() ? [{ id: "cuidados", label: "Uso y cuidado", body: <Care text={care} /> }] : []),
  ];
  const [active, setActive] = useState(0);
  const base = useId();
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = (active + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setActive(next);
    document.getElementById(`${base}-tab-${next}`)?.focus();
  };
  return (
    <section className="mt-14">
      <div role="tablist" aria-label="Información del producto" className="flex gap-1 overflow-x-auto border-b border-crema-300" onKeyDown={onKey}>
        {tabs.map((t, i) => (
          <button key={t.id} id={`${base}-tab-${i}`} role="tab" aria-selected={active === i} aria-controls={`${base}-panel-${i}`} tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-3 font-display text-[17px] font-semibold transition ${active === i ? "border-rosa-600 text-cafe-900" : "border-transparent text-cafe-400 hover:text-cafe-700"}`}>
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div key={t.id} id={`${base}-panel-${i}`} role="tabpanel" aria-labelledby={`${base}-tab-${i}`} hidden={active !== i} className={`py-8 ${t.id === "descripcion" ? "max-w-3xl" : "max-w-4xl"}`}>
          {i === tabs.length - 1 && t.id === "cuidados" && <h2 className="mb-5 text-2xl">Recomendaciones de uso y cuidado</h2>}
          {t.body}
        </div>
      ))}
    </section>
  );
}
