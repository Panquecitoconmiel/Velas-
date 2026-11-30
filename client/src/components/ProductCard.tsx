import { Check, Hourglass, Plus, Scale } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useCartActions } from "../hooks/useShop";
import { quickFacts } from "../lib/details";
import { money } from "../lib/format";
import type { Product } from "../types";
import { ProductImage } from "./ui";

/** Fondos pastel que se alternan detrás de las fotos recortadas. */
export const TONOS = ["bg-rosa-100", "bg-celeste", "bg-vainilla", "bg-durazno-100"];

/**
 * Foto del escaparate. Las fotos sin fondo (velas recortadas) se apoyan en la repisa; las que traen fondo
 * (por ejemplo, una postal) se muestran como tarjeta impresa: borde blanco, esquinas suaves y un leve giro.
 * Se detecta mirando si la esquina de la imagen es transparente.
 */
function ShowcaseImage({ src }: { src?: string | null }) {
  const [opaque, setOpaque] = useState(false);
  if (!src) return <ProductImage src={src} alt="" className="size-full" />;
  const check = (img: HTMLImageElement) => {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 4;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, 4, 4);
      const [a1, a2] = [ctx.getImageData(0, 0, 1, 1).data[3], ctx.getImageData(3, 3, 1, 1).data[3]];
      setOpaque(a1 > 245 && a2 > 245);
    } catch {
      /* imagen de otro dominio: se trata como recortada */
    }
  };
  return opaque ? (
    <span className="flex size-full items-center justify-center pb-[4%]">
      <img src={src} alt="" loading="lazy" className="vela-img max-h-[88%] max-w-[92%] -rotate-[2.5deg] rounded-xl border-[5px] border-white object-contain shadow-[0_20px_30px_-12px_rgb(0_0_0/0.6)]" />
    </span>
  ) : (
    <img src={src} alt="" loading="lazy" onLoad={(e) => check(e.currentTarget)} className="vela-img size-full object-contain object-bottom" />
  );
}

/** Botón «+» que confirma con una palomita cuando la vela ya entró al carrito. */
function AddButton({ product }: { product: Product }) {
  const { add } = useCartActions();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 1800);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <button
      className={`grid size-10 shrink-0 place-items-center rounded-full text-white shadow-[0_6px_14px_-6px_rgb(0_0_0/0.45)] transition hover:scale-105 disabled:opacity-50 ${done ? "bg-exito" : "bg-rosa-600 hover:bg-rosa-700"}`}
      disabled={!product.inStock || add.isPending}
      onClick={() => add.mutate({ productId: product.id, quantity: 1, selections: {} }, { onSuccess: () => setDone(true) })}
      aria-label={done ? `${product.name} agregada al carrito` : `Agregar ${product.name} al carrito`}
      title={done ? "Agregada al carrito" : "Agregar al carrito"}
    >
      {done ? <Check key="ok" className="latido size-4" strokeWidth={3} /> : <Plus className="size-4" />}
    </button>
  );
}

/**
 * Tarjeta de producto: la vela grande sobre el escaparate oscuro de la temporada (foco de luz, arco dorado
 * del logo y repisa). Debajo, nombre, peso y duración, precio y botón para agregar.
 */
export function ProductCard({ product, className = "" }: { product: Product; tone?: number; className?: string }) {
  const needsChoice = product.variants.length > 0 || product.options.some((o) => o.isRequired);
  const url = `/producto/${product.slug}`;
  const onSale = product.salePriceCents != null;
  const { peso, horas } = quickFacts(product.details);
  const badge = !product.inStock ? "Agotada" : onSale ? "Promoción" : product.lowStock ? "Últimas piezas" : null;

  return (
    <article className={`group flex flex-col ${className}`} onTouchStart={() => undefined}>
      <Link to={url} className="escaparate vela-brillo relative block aspect-[4/5]" tabIndex={-1} aria-hidden="true">
        <span className="repisa-luz" />
        <span className="vela-halo" />
        <span className="absolute inset-x-[7%] top-[9%] bottom-[14%]">
          <ShowcaseImage src={product.images[0]?.url} />
        </span>
        {badge && (
          <span className={`absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap ${!product.inStock ? "bg-white/90 text-cafe-900" : onSale ? "bg-brillo text-noche" : "bg-white/90 text-aviso"}`}>
            {badge}
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col px-1 pt-4">
        <h3 className="font-display text-[16px] leading-snug font-semibold sm:text-[17px]">
          <Link to={url} className="transition-colors hover:text-rosa-600 focus-visible:text-rosa-600">{product.name}</Link>
        </h3>
        {(peso || horas) && (
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] font-semibold text-cafe-500">
            {peso && <span className="flex items-center gap-1"><Scale className="size-3.5 text-oro" aria-hidden="true" />{peso}</span>}
            {horas && <span className="flex items-center gap-1"><Hourglass className="size-3.5 text-oro" aria-hidden="true" />hasta {horas} h</span>}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-cafe-900">
            {product.variants.length > 0 && <span className="text-xs text-cafe-500">Desde</span>}
            <span className="text-[17px] font-bold tabular-nums">{money(product.effectivePriceCents)}</span>
            {onSale && <s className="text-xs text-cafe-400">{money(product.priceCents)}</s>}
          </p>
          {needsChoice ? (
            <Link to={url} className="btn-secundario btn-sm shrink-0" aria-label={`Elegir opciones de ${product.name}`}>Elegir</Link>
          ) : (
            <AddButton product={product} />
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Cuadrícula del catálogo: tarjetas del mismo tamaño — 2 por fila en celular, 3 en tableta y 4 en computadora.
 * Si la última fila queda incompleta, se centra para que no quede una tarjeta sola en una esquina.
 */
export function ProductGrid({ products }: { products: Product[]; feature?: boolean }) {
  const n = products.length;
  const lastRow = (i: number, perRow: number) => (n % perRow && i >= n - (n % perRow) ? n % perRow : 0);
  // Tableta: 6 columnas, cada tarjeta ocupa 2 (3 por fila). Computadora: 8 columnas, cada tarjeta ocupa 2 (4 por fila).
  const md = (i: number) => {
    const r = lastRow(i, 3);
    return r && i === n - r ? (r === 1 ? "md:col-start-3" : "md:col-start-2") : "md:col-start-auto";
  };
  const lg = (i: number) => {
    const r = lastRow(i, 4);
    return r && i === n - r ? (r === 1 ? "lg:col-start-4" : r === 2 ? "lg:col-start-3" : "lg:col-start-2") : "lg:col-start-auto";
  };
  // Celular (2 columnas): una tarjeta sola al final se centra.
  const sm = (i: number) => (n % 2 === 1 && i === n - 1 ? "col-span-2 mx-auto w-[calc(50%-0.5rem)] md:mx-0 md:w-auto" : "");
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-6 md:gap-x-6 lg:grid-cols-8">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} tone={i} className={`${sm(i)} md:col-span-2 ${md(i)} ${lg(i)}`} />
      ))}
    </div>
  );
}
