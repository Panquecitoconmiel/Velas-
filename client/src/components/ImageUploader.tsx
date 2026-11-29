import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Star, Trash2, Wand2 } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { useToast } from "../context/ToastContext";
import { errorMessage } from "../hooks/useShop";
import { adminApi } from "../services/api";
import { ProductImage } from "./ui";

export const MAX_IMAGES = 4;
const MAX_MB = 10;
type Img = { url: string; alt: string };
type Pending = { id: number; preview: string };

/** Fondo de cuadritos para que se note que la foto quedó sin fondo. */
const cuadritos = "bg-[conic-gradient(#efe6dc_25%,#fbf7f2_0_50%,#efe6dc_0_75%,#fbf7f2_0)] bg-[length:16px_16px]";

/**
 * Fotos del producto: hasta 4, se arrastran o se eligen (varias a la vez). Al subirlas, el
 * servidor les quita el fondo; la primera es la foto principal.
 */
export function ImageUploader({ images, onChange, alt }: { images: Img[]; onChange: (next: Img[] | ((cur: Img[]) => Img[])) => void; alt: string }) {
  const notify = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [removeBg, setRemoveBg] = useState(true);
  const [over, setOver] = useState(false);
  const free = MAX_IMAGES - images.length - pending.length;

  const addFiles = async (files: File[]) => {
    const valid = files.filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (valid.length < files.length) notify("Solo se aceptan fotos JPG, PNG o WEBP.", "error");
    const tooBig = valid.filter((f) => f.size > MAX_MB * 1024 * 1024);
    if (tooBig.length) notify(`Cada foto debe pesar menos de ${MAX_MB} MB.`, "error");
    let list = valid.filter((f) => f.size <= MAX_MB * 1024 * 1024);
    if (list.length > free) {
      notify(free > 0 ? `Solo caben ${free} foto${free === 1 ? "" : "s"} más (máximo ${MAX_IMAGES}).` : `Ya tienes ${MAX_IMAGES} fotos. Quita una para agregar otra.`, "error");
      list = list.slice(0, Math.max(free, 0));
    }
    // Se suben de una en una: quitar el fondo toma unos segundos por foto.
    for (const file of list) {
      const job = { id: Date.now() + Math.random(), preview: URL.createObjectURL(file) };
      setPending((p) => [...p, job]);
      try {
        const r = await adminApi.upload(file, { removeBackground: removeBg });
        onChange((cur) => [...cur, { url: r.url, alt }]);
        if (r.warning) notify(r.warning, "error");
      } catch (e) {
        notify(errorMessage(e), "error");
      } finally {
        setPending((p) => p.filter((x) => x.id !== job.id));
        URL.revokeObjectURL(job.preview);
      }
    }
  };

  const move = (i: number, d: number) => onChange((cur) => { const a = [...cur]; const [x] = a.splice(i, 1); a.splice(i + d, 0, x); return a; });
  const makeMain = (i: number) => onChange((cur) => [cur[i], ...cur.filter((_, k) => k !== i)]);
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); addFiles([...e.dataTransfer.files]); };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-cafe-700">{images.length} de {MAX_IMAGES} fotos</p>
        <label className="flex items-center gap-2 text-sm text-cafe-700">
          <input type="checkbox" className="size-4 accent-rosa-600" checked={removeBg} onChange={(e) => setRemoveBg(e.target.checked)} />
          <Wand2 className="size-4 text-rosa-600" /> Quitar el fondo al subir
        </label>
      </div>

      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((img, i) => (
          <li key={img.url + i} className="flex flex-col gap-1.5">
            <div className={`relative aspect-square overflow-hidden rounded-2xl border-2 ${i === 0 ? "border-rosa-600" : "border-crema-200"} ${cuadritos}`}>
              <ProductImage src={img.url} alt={img.alt} className="size-full p-2" />
              {i === 0 && <span className="absolute top-2 left-2 rounded-full bg-rosa-600 px-2.5 py-0.5 text-[11px] font-bold text-white">Principal</span>}
            </div>
            <div className="flex justify-center gap-1">
              <button type="button" className="grid size-8 place-items-center rounded-full text-cafe-700 hover:bg-rosa-50 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Mover la foto ${i + 1} a la izquierda`} title="Mover a la izquierda"><ArrowLeft className="size-4" /></button>
              <button type="button" className="grid size-8 place-items-center rounded-full text-cafe-700 hover:bg-rosa-50 disabled:opacity-30" disabled={i === 0} onClick={() => makeMain(i)} aria-label={`Usar la foto ${i + 1} como principal`} title="Usar como principal"><Star className="size-4" /></button>
              <button type="button" className="grid size-8 place-items-center rounded-full text-cafe-700 hover:bg-rosa-50 disabled:opacity-30" disabled={i === images.length - 1} onClick={() => move(i, 1)} aria-label={`Mover la foto ${i + 1} a la derecha`} title="Mover a la derecha"><ArrowRight className="size-4" /></button>
              <button type="button" className="grid size-8 place-items-center rounded-full text-error hover:bg-rosa-50" onClick={() => onChange((cur) => cur.filter((_, k) => k !== i))} aria-label={`Quitar la foto ${i + 1}`} title="Quitar"><Trash2 className="size-4" /></button>
            </div>
          </li>
        ))}
        {pending.map((p) => (
          <li key={p.id} className="relative aspect-square overflow-hidden rounded-2xl border-2 border-crema-200 bg-crema-100" aria-live="polite">
            <img src={p.preview} alt="" className="size-full object-cover opacity-40 blur-[1px]" />
            <span className="absolute inset-0 grid place-items-center text-center text-sm font-semibold text-cafe-900">
              <span className="flex flex-col items-center gap-1.5"><Loader2 className="size-6 animate-spin text-rosa-600" />{removeBg ? "Quitando el fondo…" : "Subiendo…"}</span>
            </span>
          </li>
        ))}
        {free > 0 && (
          <li>
            <button type="button" onClick={() => input.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
              className={`flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-3 text-center text-sm transition ${over ? "border-rosa-600 bg-rosa-50 text-rosa-700" : "border-crema-300 text-cafe-500 hover:border-empolvado hover:bg-crema-50"}`}>
              <ImagePlus className="size-7" />
              <span className="font-semibold">Agregar foto</span>
              <span className="text-xs text-cafe-400">o arrástrala aquí</span>
            </button>
          </li>
        )}
      </ul>
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true"
        onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
      <p className="ayuda mt-3">
        Hasta {MAX_IMAGES} fotos JPG, PNG o WEBP de máximo {MAX_MB} MB. La primera es la principal: aparece en el catálogo y en la portada.
        Para que el fondo se quite bien, toma la foto sobre una superficie lisa y sin manos.
      </p>
    </div>
  );
}
