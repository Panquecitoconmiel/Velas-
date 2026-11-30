import { useQuery } from "@tanstack/react-query";
import { Flame, Gift, MessageCircle, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ProductGrid } from "../components/ProductCard";
import { SeasonDecor } from "../components/SeasonDecor";
import { ContactInfo, DeliveryInfo, FAQ } from "../components/StoreInfo";
import { ErrorState, ProductImage, Spinner } from "../components/ui";
import { useCategories, useStore } from "../hooks/useShop";
import { asset } from "../lib/asset";
import { SEASONS, useSeason } from "../lib/seasons";
import { whatsappLink } from "../lib/whatsapp";
import { money } from "../lib/format";
import type { Product } from "../types";
import { api } from "../services/api";

const PASTEL = ["bg-rosa-100", "bg-celeste", "bg-vainilla", "bg-durazno-100"];
const EVENTOS = ["bautizo", "baby-shower", "bodas", "xv-y-cumpleanos"];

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

const promesas = (pagoEnLinea: boolean) => [
  { Icon: Flame, title: "Hechas a mano", text: "Cera de soya y aromas elegidos en pequeños lotes." },
  { Icon: Gift, title: "Listas para regalar", text: "Cada vela va en su caja, bolsa con moño o postal." },
  pagoEnLinea
    ? { Icon: ShieldCheck, title: "Pago seguro o por WhatsApp", text: "Paga con tarjeta o haz tu pedido por WhatsApp." }
    : { Icon: MessageCircle, title: "Pedidos por WhatsApp", text: "Arma tu pedido aquí y envíalo; te confirmamos entrega y pago." },
];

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
  const { data: categories } = useCategories();
  const { data: store } = useStore();
  const season = useSeason();
  const byslug = new Map((categories ?? []).map((c) => [c.slug, c]));
  const eventos = EVENTOS.map((s) => byslug.get(s)).filter((c) => c && c.productCount > 0);
  const seasonal = (Object.values(SEASONS) as (typeof SEASONS)[keyof typeof SEASONS][])
    .filter((s) => s.category && s.id !== season.id)
    .map((s) => byslug.get(s.category!))
    .filter((c) => c && c.productCount > 0);
  const waText = `¡Hola, ${store?.storeName ?? "Auroma Candles"}! Quiero información sobre sus velas.`;
  // La foto de la portada es la principal de la primera vela de la temporada (o de una destacada):
  // al cambiar las fotos desde el panel, la portada se actualiza sola.
  const heroQuery = season.category
    ? { category: season.category, featured: "true", pageSize: 3, sort: "price_desc" }
    : { featured: "true", pageSize: 3, sort: "price_desc" };
  const { data: heroData } = useQuery({ queryKey: ["products", heroQuery], queryFn: () => api.products(heroQuery) });
  const vitrina = heroData?.items.filter((p) => p.images[0]) ?? [];
  const ctaTo = season.category ? `/categoria/${season.category}` : eventos.length ? "#eventos" : "/catalogo";

  return (
    <>
      {/* Portada de temporada: fondo oscuro, vela grande encendida */}
      <section className="relative isolate overflow-hidden bg-noche text-noche-texto">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_72%_45%,var(--color-noche-2)_0%,transparent_62%)]" aria-hidden="true" />
        <SeasonDecor key={season.id} id={season.id} />
        <div className="contenedor grid min-h-[min(86vh,46rem)] items-center gap-6 py-14 md:grid-cols-[1.15fr_1fr] md:py-20">
          <div className="relative text-center md:text-left">
            <p className="font-semibold text-brillo">{season.category ? `Colección de ${season.inline}` : "Hechas a mano en la Ciudad de México"}</p>
            <h1 className="mt-4 text-[2.9rem] leading-[0.98] font-semibold text-noche-texto sm:text-[4.4rem] lg:text-[5.2rem]">{season.title}</h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-noche-texto/80 md:mx-0">{season.subtitle}</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3 md:justify-start">
              <Link to={ctaTo} className="btn bg-brillo px-8 py-3.5 text-[15px] font-bold text-noche hover:brightness-110">{season.category || eventos.length ? season.cta : "Ver catálogo"}</Link>
              <a href={whatsappLink(store?.whatsapp, waText)} target="_blank" rel="noreferrer noopener" className="btn border border-noche-texto/35 px-7 py-3.5 text-[15px] font-bold text-noche-texto hover:bg-noche-texto/10">
                <MessageCircle className="size-4" /> Cotizar por WhatsApp
              </a>
            </div>
          </div>
          <HeroVitrina items={vitrina} />
        </div>
      </section>

      {/* Lo que distingue a Auroma */}
      <section className="relative border-b border-rosa-100 bg-white">
        <ul className="contenedor grid divide-rosa-100 py-6 sm:grid-cols-3 sm:divide-x">
          {promesas(!!store?.paymentsEnabled).map(({ Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3.5 py-3 sm:justify-center sm:px-6">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-rosa-100 text-rosa-600"><Icon className="size-5" /></span>
              <span>
                <span className="block font-display text-[16px] font-semibold text-cafe-900">{title}</span>
                <span className="block text-sm text-cafe-500">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Colección de la temporada vigente */}
      {season.category && (
        <ProductSection
          query={{ category: season.category, pageSize: 8, sort: "popular" }}
          title={`Colección de ${season.inline}`}
          intro="Para regalar, intercambiar o decorar. Apártalas con tiempo: se producen en lotes pequeños."
          link={{ to: `/categoria/${season.category}`, label: "Ver toda la colección" }}
          hideIfEmpty
          feature
        />
      )}

      {/* Recuerdos para eventos */}
      {eventos.length > 0 && (
        <Section id="eventos" title="Recuerdos para tu evento" intro="Velas personalizadas con nombres, fecha y los colores de tu celebración. Se venden por paquete de 10, 25 o 50 piezas.">
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {eventos.map((c, i) => (
              <Link key={c!.id} to={`/categoria/${c!.slug}`} className={`group relative flex aspect-[4/5] flex-col overflow-hidden rounded-[2rem] p-5 ${PASTEL[i % PASTEL.length]} transition hover:shadow-[var(--shadow-elevada)]`}>
                <ProductImage src={c!.imageUrl} alt="" className="mx-auto w-[86%] flex-1 transition duration-700 group-hover:scale-[1.06]" />
                <span className="mt-2 font-display text-[1.35rem] leading-tight font-semibold text-cafe-900 sm:text-[1.6rem]">{c!.name}</span>
                <span className="mt-1 text-sm text-cafe-500">{c!.description}</span>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {/* Cómo pedir */}
      <section className="contenedor mt-20 sm:mt-24" id="como-pedir">
        <div className="grid gap-4 md:grid-cols-[1.35fr_1fr]">
          <div className="rounded-[2rem] bg-rosa-100 p-8 sm:p-10">
            <h2 className="titulo-dulce">¿Cómo hago mi pedido?</h2>
            <ol className="mt-6 grid gap-5 sm:grid-cols-3">
              {(store?.paymentsEnabled
                ? ["Elige tus velas y agrégalas al carrito.", "Escoge fecha y forma de entrega.", "Paga con tarjeta de forma segura."]
                : ["Elige tus velas y agrégalas al carrito.", "Envía tu pedido por WhatsApp: se escribe solo.", "Te confirmamos entrega y forma de pago."]
              ).map((paso, i) => (
                <li key={paso}>
                  <span className="grid size-9 place-items-center rounded-full bg-rosa-600 font-display text-lg font-semibold text-white">{i + 1}</span>
                  <p className="mt-3 text-[15px] leading-relaxed text-cafe-700">{paso}</p>
                </li>
              ))}
            </ol>
            <Link to={ctaTo} className="btn-primario mt-7 px-7">Elegir mis velas</Link>
          </div>
          <div className="rounded-[2rem] bg-noche p-8 text-noche-texto sm:p-10">
            <h2 className="titulo-dulce text-noche-texto">¿Buscas algo especial?</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-noche-texto/80">Varias piezas para regalar, un aroma en particular o una duda sobre entregas: escríbenos y te ayudamos.</p>
            <a href={whatsappLink(store?.whatsapp, waText)} target="_blank" rel="noreferrer noopener" className="btn mt-6 bg-brillo px-7 font-bold text-noche hover:brightness-110">
              <MessageCircle className="size-4" /> Escribir por WhatsApp
            </a>
            {store?.contactPhone && <p className="mt-3 text-sm text-noche-texto/70">{store.contactPhone}</p>}
          </div>
        </div>
      </section>

      {!season.category && <ProductSection query={{ featured: "true", pageSize: 8, sort: "popular" }} title="Favoritas de nuestras clientas" link={{ to: "/catalogo", label: "Ver catálogo" }} />}
      <ProductSection query={{ category: "aromaticas", pageSize: 4, sort: "popular" }} title="Aromáticas para todo el año" intro="Rosa velvet, flores en gel, matcha y cereza en vasos de vidrio reutilizables." link={{ to: "/categoria/aromaticas", label: "Ver aromáticas" }} hideIfEmpty band />
      {season.id !== "AMOR" && <ProductSection query={{ category: "amor-y-amistad", pageSize: 4, sort: "popular" }} title="Amor y amistad" intro="Corazones, flores y velas que parecen postre (no son comestibles)." link={{ to: "/categoria/amor-y-amistad", label: "Ver todas" }} hideIfEmpty />}

      {seasonal.length > 0 && (
        <Section title="Otras temporadas" intro="Aparta con tiempo las velas de tu próxima celebración.">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {seasonal.map((c, i) => (
              <Link key={c!.id} to={`/categoria/${c!.slug}`} className={`group flex items-center gap-3 rounded-2xl p-3 ${PASTEL[(i + 1) % PASTEL.length]} hover:shadow-[var(--shadow-suave)]`}>
                <ProductImage src={c!.imageUrl} alt="" className="size-16 shrink-0" />
                <span className="font-display text-[16px] font-semibold text-cafe-900 group-hover:text-rosa-600">{c!.name}</span>
              </Link>
            ))}
          </div>
        </Section>
      )}

      {store && (
        <>
          <Section id="entregas" title="Pedidos y entregas">
            <DeliveryInfo s={store} />
          </Section>
          <section className="contenedor mt-20 grid gap-10 sm:mt-24 lg:grid-cols-[1.4fr_1fr]">
            <div id="preguntas">
              <h2 className="titulo-dulce mb-6">Preguntas frecuentes</h2>
              <FAQ s={store} />
            </div>
            <div id="contacto">
              <h2 className="titulo-dulce mb-6">Contacto</h2>
              <div className="tarjeta p-6">
                <ContactInfo s={store} />
              </div>
            </div>
          </section>
        </>
      )}
    </>
  );
}
