import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

/** Párrafos separados por una línea en blanco. */
function Paragraphs({ text }: { text: string }) {
  return (
    <div className="space-y-4">
      {text.split(/\n\s*\n/).map((p, i) => <p key={i} className="leading-relaxed whitespace-pre-line text-cafe-700">{p.trim()}</p>)}
    </div>
  );
}

/** Lista de renglones; «Título: texto» resalta el título. Los renglones sueltos tras un espacio son notas. */
function Lines({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/);
  return (
    <div className="space-y-5">
      {blocks.map((block, b) => {
        const lines = block.split("\n").map((l) => l.replace(/^\s*[*•-]\s*/, "").trim()).filter(Boolean);
        if (b > 0 && lines.length <= 2) return <div key={b} className="space-y-1">{lines.map((l, i) => <p key={i} className="text-cafe-700">{l}</p>)}</div>;
        return (
          <ul key={b} className="space-y-3">
            {lines.map((l, i) => {
              const m = l.match(/^([^:]{2,40}):\s*(.+)$/);
              return (
                <li key={i} className="flex gap-3 text-cafe-700">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-oro" aria-hidden="true" />
                  <span>{m ? <><strong className="font-semibold text-cafe-900">{m[1]}:</strong> {m[2]}</> : l}</span>
                </li>
              );
            })}
          </ul>
        );
      })}
    </div>
  );
}

/** Pestañas accesibles de la ficha del producto: descripción, detalles y recomendaciones. */
export function ProductTabs({ description, details, care }: { description: string; details?: string | null; care?: string | null }) {
  const tabs: { id: string; label: string; body: ReactNode }[] = [
    { id: "descripcion", label: "Descripción", body: <Paragraphs text={description} /> },
    ...(details?.trim() ? [{ id: "detalles", label: "Detalles", body: <Lines text={details} /> }] : []),
    ...(care?.trim() ? [{ id: "cuidados", label: "Uso y cuidado", body: <Lines text={care} /> }] : []),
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
        <div key={t.id} id={`${base}-panel-${i}`} role="tabpanel" aria-labelledby={`${base}-tab-${i}`} hidden={active !== i} className="max-w-3xl py-7">
          {i === tabs.length - 1 && t.id === "cuidados" && <h2 className="mb-5 text-2xl">Recomendaciones de uso y cuidado</h2>}
          {t.body}
        </div>
      ))}
    </section>
  );
}
