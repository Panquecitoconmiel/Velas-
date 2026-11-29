import { asset } from "../lib/asset";

/**
 * Logotipo de Auroma Candles: la llama del logotipo original con «Auroma» en letra manuscrita y
 * «CANDLES» espaciado, en dorado. `tone="claro"` para fondos oscuros. El logotipo completo
 * (con arco y hojas) está en /marca/auroma-logo.webp.
 */
export function Logo({ tone = "oscuro", tagline = false, size = "md", align = "center" }: { tone?: "oscuro" | "claro"; tagline?: boolean; size?: "sm" | "md" | "lg"; align?: "center" | "start" }) {
  const big = size === "lg", small = size === "sm";
  return (
    <span className={`inline-flex flex-col leading-none ${align === "start" ? "items-start" : "items-center"}`}>
      <span className="inline-flex items-end gap-1.5">
        <img src={asset("/marca/auroma-llama.webp")} alt="" aria-hidden="true" className={`${big ? "h-12" : small ? "h-7" : "h-10"} w-auto -mb-0.5`} />
        <span className="flex flex-col items-center">
          <span className={`font-script leading-[0.9] ${big ? "text-[3rem]" : small ? "text-[1.7rem]" : "text-[2.35rem]"} ${tone === "claro" ? "text-oro-claro" : "texto-oro"}`}>Auroma</span>
          <span className={`font-semibold uppercase ${big ? "text-[12px] tracking-[0.55em]" : small ? "text-[8px] tracking-[0.45em]" : "text-[10px] tracking-[0.5em]"} ${tone === "claro" ? "text-oro-claro" : "text-oro"} -mr-[0.5em]`}>Candles</span>
        </span>
      </span>
      {tagline && (
        <span className={`mt-2 text-[11px] font-semibold uppercase tracking-[0.28em] ${tone === "claro" ? "text-white/80" : "text-cafe-500"}`}>
          Ilumina tus momentos
        </span>
      )}
    </span>
  );
}
