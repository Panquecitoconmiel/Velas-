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
 * Tarjeta de producto: la vela dentro del arco del logotipo, con su peso y duración a la vista.
 * Con `large` ocupa el doble (vela protagonista de la colección).
 */
export function ProductCard({ product, large = false }: { product: Product; tone?: number; large?: boolean }) {
  const needsChoice = product.variants.length > 0 || product.options.some((o) => o.isRequired);
  const url = `/producto/${product.slug}`;
  const onSale = product.salePriceCents != null;
  const { peso, horas } = quickFacts(product.details);
  const badge = !product.inStock ? "Agotada" : onSale ? "Promoción" : product.lowStock ? "Últimas piezas" : null;

  return (
    <article className={`group flex flex-col ${large ? "col-span-2 sm:row-span-2" : ""}`} onTouchStart={() => undefined}>
      <Link
        to={url}
        className={`arco vela-brillo relative block ${large ? "aspect-[5/4] sm:aspect-auto sm:min-h-0 sm:flex-1" : "aspect-[4/5]"}`}
        tabIndex={-1}
        aria-hidden="true"
      >
        <span className="vela-halo" aria-hidden="true" />
        <span className={`absolute inset-x-[10%] top-[15%] bottom-[10%] ${large ? "sm:inset-x-[13%] sm:top-[13%]" : ""}`}>
          <ProductImage src={product.images[0]?.url} alt="" className="vela-img size-full object-bottom" />
        </span>
        {badge && (
          <span
            className={`absolute top-[16%] left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-[11px] font-bold whitespace-nowrap shadow-sm ${
              !product.inStock ? "bg-cafe-700 text-white" : onSale ? "bg-rosa-600 text-white" : "bg-white text-aviso"
            }`}
          >
            {badge}
          </span>
        )}
        {(peso || horas) && (
          <span className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2.5 rounded-full bg-white/85 px-3 py-1 text-[11px] font-semibold whitespace-nowrap text-cafe-700 shadow-sm backdrop-blur-sm">
            {peso && <span className="flex items-center gap-1"><Scale className="size-3 text-oro" aria-hidden="true" />{peso}</span>}
            {peso && horas && <span className="h-3 w-px bg-crema-300" aria-hidden="true" />}
            {horas && <span className="flex items-center gap-1"><Hourglass className="size-3 text-oro" aria-hidden="true" />{horas} h</span>}
          </span>
        )}
      </Link>
      <div className="flex flex-col px-1 pt-3.5">
        <h3 className={`font-display leading-snug font-semibold ${large ? "text-[19px] sm:text-[1.6rem]" : "text-[16px] sm:text-[17px]"}`}>
          <Link to={url} className="transition-colors hover:text-rosa-600 focus-visible:text-rosa-600">{product.name}</Link>
        </h3>
        <p className={`mt-0.5 text-sm text-cafe-500 ${large ? "line-clamp-2 sm:text-[15px]" : "line-clamp-1"}`}>{product.shortDescription}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-cafe-900">
            {product.variants.length > 0 && <span className="text-xs text-cafe-500">Desde</span>}
            <span className={`font-bold tabular-nums ${large ? "text-lg" : ""}`}>{money(product.effectivePriceCents)}</span>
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
 * Cuadrícula del catálogo. Con `feature`, la primera vela se muestra en grande cuando el número de piezas
 * deja la cuadrícula completa (5, 9, 13…), así no queda una tarjeta sola en el último renglón.
 */
export function ProductGrid({ products, feature = false }: { products: Product[]; feature?: boolean }) {
  const big = feature && products.length >= 5 && products.length % 4 === 1;
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} tone={i} large={big && i === 0} />
      ))}
    </div>
  );
}
