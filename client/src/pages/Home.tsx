import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ProductGrid } from "../components/ProductCard";
import { SeasonDecor } from "../components/SeasonDecor";
import { ContactInfo, DeliveryInfo } from "../components/StoreInfo";
import { ErrorState, Spinner } from "../components/ui";
import { useStore } from "../hooks/useShop";
import { asset } from "../lib/asset";
import { useSeason } from "../lib/seasons";
import { whatsappLink } from "../lib/whatsapp";
import { money } from "../lib/format";
import type { Product } from "../types";
import { api } from "../services/api";


/** Encabezado de sección: título a la izquierda, enlace a la derecha. */
function Section({ id, title, intro, link, band, children }: {
  id?: string; title: string; intro?: string; link?: { to: string; label: string }; band?: boolean; children: ReactNode;
}) {
  const head = (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div className="max-w-2xl">
        <h2 className="titulo-dulce">{title}</h2>
        {intro && <p className="mt-1.5 text-[15px] text-cafe-500">{intro}</p>}
      </div>
      {link && (
        <Link to={link.to} className="text-sm font-bold text-rosa-600 underline-offset-4 hover:underline">
          {link.label}
        </Link>
      )}
    </div>
  );
  if (band) {
    return (
      <section id={id} className="relative mt-20 bg-durazno-100 py-14 sm:mt-24">
        <div className="contenedor">{head}{children}</div>
      </section>
    );
  }
  return (
    <section id={id} className="contenedor mt-20 sm:mt-24">
      {head}
      {children}
    </section>
  );
}

function ProductSection(props: { query: Record<string, string | number>; title: string; intro?: string; link?: { to: string; label: string }; hideIfEmpty?: boolean; band?: boolean; id?: string; feature?: boolean }) {
  const { query, hideIfEmpty, feature, ...section } = props;
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["products", query], queryFn: () => api.products(query) });
  if (isLoading) return <Section {...section}><Spinner /></Section>;
  if (isError) return <Section {...section}><ErrorState message="No pudimos cargar los productos." onRetry={refetch} /></Section>;
  if (!data?.items.length && hideIfEmpty) return null;
  return <Section {...section}>{data?.items.length ? <ProductGrid products={data.items} feature={feature} /> : <p className="text-sm text-cafe-500">Pronto tendremos novedades aquí.</p>}</Section>;
}

/**
 * Vitrina de la portada: hasta tres velas destacadas de la temporada sobre una repisa dorada, dentro del arco
 * del logotipo. Al cambiar las fotos o las destacadas desde el panel, la portada se actualiza sola.
 */
function HeroVitrina({ items }: { items: Product[] }) {
  const [main, left, right] = items;
  const side = "absolute bottom-[13%] w-[38%] transition duration-700 hover:-translate-y-2 hover:drop-shadow-[0_0_22px_rgb(255_200_120/0.55)]";
  return (
    <div className="relative order-first mx-auto aspect-square w-full max-w-[34rem] md:order-none">
      <div className="arco-linea absolute inset-x-[12%] top-[2%] bottom-[16%]" aria-hidden="true" />
      <div className="arco-linea absolute inset-x-[15.5%] top-[5.5%] bottom-[16%] opacity-50" aria-hidden="true" />
      <div className="halo-vela absolute top-[8%] left-1/2 aspect-square w-[82%] rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-brillo)_42%,transparent)_0%,transparent_64%)]" aria-hidden="true" />
      {!main && <img src={asset("/marca/auroma-llama.webp")} alt="" className="vela-flota absolute inset-x-[34%] top-[22%] opacity-90" />}
      {left && (
        <Link to={`/producto/${left.slug}`} className={`${side} left-[1%] z-10`} aria-label={left.name}>
          <img src={asset(left.images[0].url)} alt="" className="aspect-square w-full object-contain drop-shadow-[0_22px_22px_rgb(0_0_0/0.5)]" />
        </Link>
      )}
      {right && (
        <Link to={`/producto/${right.slug}`} className={`${side} right-[1%] z-10`} aria-label={right.name}>
          <img src={asset(right.images[0].url)} alt="" className="aspect-square w-full object-contain drop-shadow-[0_22px_22px_rgb(0_0_0/0.5)]" />
        </Link>
      )}
      {main && (
        <Link to={`/producto/${main.slug}`} className="group absolute inset-x-[22%] bottom-[11%] z-20 block" aria-label={`${main.name}, ${money(main.effectivePriceCents)}`}>
          <img src={asset(main.images[0].url)} alt="" className="vela-flota aspect-square w-full object-contain drop-shadow-[0_30px_34px_rgb(0_0_0/0.55)]" />
          {/* Etiqueta de regalo con nombre y precio */}
          <span className="etiqueta-regalo absolute -right-[18%] top-[18%] hidden rotate-[4deg] items-center gap-2 bg-noche-texto py-2 pr-4 pl-6 text-left text-noche shadow-[0_12px_24px_-8px_rgb(0_0_0/0.6)] transition group-hover:rotate-0 sm:flex">
            <span className="absolute left-[9px] top-1/2 size-2 -translate-y-1/2 rounded-full bg-noche/25" aria-hidden="true" />
            <span>
              <span className="block font-display text-[15px] leading-tight font-semibold">{main.name}</span>
              <span className="block text-[13px] font-bold text-oro">{money(main.effectivePriceCents)}</span>
            </span>
          </span>
        </Link>
      )}
      <div className="repisa absolute inset-x-[4%] bottom-[10%] z-0" aria-hidden="true" />
    </div>
  );
}

export default function Home() {
  const { data: store } = useStore();
  const season = useSeason();
  const waText = `¡Hola, ${store?.storeName ?? "Auroma Candles"}! Quiero hacer un pedido.`;
  // La vitrina de la portada usa las velas destacadas de la temporada: se actualiza sola desde el panel.
  const heroQuery = season.category
    ? { category: season.category, featured: "true", pageSize: 3, sort: "price_desc" }
    : { featured: "true", pageSize: 3, sort: "price_desc" };
  const { data: heroData } = useQuery({ queryKey: ["products", heroQuery], queryFn: () => api.products(heroQuery) });
  const vitrina = heroData?.items.filter((p) => p.images[0]) ?? [];
  const ctaTo = season.category ? `/categoria/${season.category}` : "/catalogo";

  return (
    <>
      {/* Portada: nombre de la colección, el lema de la marca y la vitrina de velas */}
      <section className="relative isolate overflow-hidden bg-noche text-noche-texto">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_72%_45%,var(--color-noche-2)_0%,transparent_62%)]" aria-hidden="true" />
        <SeasonDecor key={season.id} id={season.id} />
        <div className="contenedor grid min-h-[min(86vh,46rem)] items-center gap-6 py-14 md:grid-cols-[1.15fr_1fr] md:py-20">
          <div className="relative text-center md:text-left">
            <p className="font-semibold text-brillo">{store?.storeName ?? "Auroma Candles"}{season.category ? ` · Colección de ${season.inline}` : ""}</p>
            <h1 className="mt-4 font-script text-[3.6rem] leading-[1.05] font-normal text-noche-texto sm:text-[5.2rem] lg:text-[6rem]">{store?.slogan || "Ilumina tus momentos"}</h1>
            <div className="mt-9 flex flex-wrap justify-center gap-3 md:justify-start">
              <Link to={ctaTo} className="btn bg-brillo px-8 py-3.5 text-[15px] font-bold text-noche hover:brightness-110">{season.category ? season.cta : "Ver catálogo"}</Link>
              <a href={whatsappLink(store?.whatsapp, waText)} target="_blank" rel="noreferrer noopener" className="btn border border-noche-texto/35 px-7 py-3.5 text-[15px] font-bold text-noche-texto hover:bg-noche-texto/10">
                <MessageCircle className="size-4" /> Pedidos por WhatsApp
              </a>
            </div>
          </div>
          <HeroVitrina items={vitrina} />
        </div>
      </section>

      {/* Colección de la temporada vigente (o todo el catálogo) */}
      <ProductSection
        query={season.category ? { category: season.category, pageSize: 12, sort: "popular" } : { pageSize: 12, sort: "popular" }}
        title={season.category ? `Colección de ${season.inline}` : "Catálogo"}
        link={{ to: ctaTo, label: season.category ? "Ver toda la colección" : "Ver catálogo" }}
        feature
      />

      {/* Cómo pedir */}
      <section className="contenedor mt-20 sm:mt-24" id="como-pedir">
        <div className="grid gap-4 md:grid-cols-[1.35fr_1fr]">
          <div className="rounded-[2rem] bg-rosa-100 p-8 sm:p-10">
            <h2 className="titulo-dulce">¿Cómo hago mi pedido?</h2>
            <ol className="mt-6 grid gap-5 sm:grid-cols-3">
              {["Elige tus velas y agrégalas al carrito.", "Envía tu pedido por WhatsApp.", "Te confirmamos tu pedido por WhatsApp."].map((paso, i) => (
                <li key={paso}>
                  <span className="grid size-9 place-items-center rounded-full bg-rosa-600 font-display text-lg font-semibold text-white">{i + 1}</span>
                  <p className="mt-3 text-[15px] leading-relaxed text-cafe-700">{paso}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex flex-col justify-center rounded-[2rem] bg-noche p-8 text-noche-texto sm:p-10">
            <p className="text-sm font-semibold text-brillo">Pedidos por WhatsApp</p>
            <p className="mt-2 font-display text-[2rem] leading-tight tabular-nums">{store?.contactPhone ?? ""}</p>
            <a href={whatsappLink(store?.whatsapp, waText)} target="_blank" rel="noreferrer noopener" className="btn mt-6 self-start bg-brillo px-7 font-bold text-noche hover:brightness-110">
              <MessageCircle className="size-4" /> Escribir por WhatsApp
            </a>
          </div>
        </div>
      </section>

      {store && (
        <>
          <Section id="entregas" title="Pedidos y entregas">
            <DeliveryInfo s={store} />
          </Section>
          <Section id="contacto" title="Contacto">
            <div className="tarjeta p-6 sm:p-8"><ContactInfo s={store} /></div>
          </Section>
        </>
      )}
    </>
  );
}
