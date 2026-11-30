import { useMemo, type CSSProperties } from "react";
import type { SeasonId } from "../lib/seasons";

/** Partículas decorativas de la portada: chispas, nieve, pétalos de cempasúchil o corazones. */
const DECOR: Record<SeasonId, { colors: string[]; shape: "spark" | "circle" | "petal" | "heart"; count: number; rise?: boolean }> = {
  BASE: { colors: ["#e3c8ae", "#f3dcc0", "#a77f60"], shape: "circle", count: 26, rise: true },
  NAVIDAD: { colors: ["#efe9d7", "#ffffff", "#cfc7aa"], shape: "circle", count: 46 },
  MUERTOS: { colors: ["#f29e1f", "#f6b13d", "#c2185b"], shape: "petal", count: 28 },
  AMOR: { colors: ["#f39aac", "#ffc2cd", "#ffffff"], shape: "heart", count: 18 },
};

export function SeasonDecor({ id }: { id: SeasonId }) {
  const cfg = DECOR[id];
  const items = useMemo(() => {
    let seed = 11;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    return Array.from({ length: cfg.count }, (_, i) => ({
      left: `${rnd() * 100}%`,
      size: cfg.shape === "circle" ? 2 + rnd() * (cfg.rise ? 4 : 6) : 9 + rnd() * 10,
      duration: `${(cfg.rise ? 7 : 10) + rnd() * 12}s`,
      delay: `${-rnd() * 20}s`,
      deriva: `${(rnd() - 0.5) * 120}px`,
      color: cfg.colors[i % cfg.colors.length],
    }));
  }, [cfg]);
  const shape = (color: string): CSSProperties => {
    if (cfg.shape === "circle") return { background: color, borderRadius: "50%", boxShadow: cfg.rise ? `0 0 8px ${color}` : undefined };
    if (cfg.shape === "petal") return { background: color, borderRadius: "70% 0 70% 0" };
    if (cfg.shape === "heart") return { background: color, clipPath: "path('M5 9 C1 6 0 4 0 2.5 C0 1 1 0 2.5 0 C3.6 0 4.5 0.7 5 1.6 C5.5 0.7 6.4 0 7.5 0 C9 0 10 1 10 2.5 C10 4 9 6 5 9Z')", transform: "scale(1.4)" };
    return { background: color };
  };
  return (
    <div className="temporada-decor" aria-hidden="true">
      {items.map((it, i) => (
        <i key={i} className={cfg.rise ? "sube" : undefined}
          style={{ left: it.left, width: it.size, height: it.size, animationDuration: it.duration, animationDelay: it.delay, ["--deriva" as string]: it.deriva, ...shape(it.color) }} />
      ))}
    </div>
  );
}

/** Un brazo del cristal (apuntando hacia arriba); el copo se arma girándolo 6 veces cada 60°. */
const ARMS: Record<"dendrita" | "estrella" | "helecho", string> = {
  // Clásico: tallo con dos pares de ramitas en V.
  dendrita: "M0 0V-10.5 M0-4.2L-2.6-6.6 M0-4.2L2.6-6.6 M0-7.2L-1.8-8.9 M0-7.2L1.8-8.9",
  // Estrella de placa: tallo corto con punta de rombo y una barra transversal.
  estrella: "M0-2.2V-8 M0-8L-1.5-9.6L0-11.2L1.5-9.6Z M-1.6-5.2H1.6",
  // Helecho: tres pares de ramitas que se acortan hacia la punta.
  helecho: "M0 0V-11 M0-3.4L-3.1-5.6 M0-3.4L3.1-5.6 M0-6L-2.4-7.8 M0-6L2.4-7.8 M0-8.4L-1.5-9.6 M0-8.4L1.5-9.6",
};
const CENTER: Record<keyof typeof ARMS, string> = {
  dendrita: "",
  estrella: "M0-2.4L2.08-1.2V1.2L0 2.4L-2.08 1.2V-1.2Z",
  helecho: "",
};

/**
 * Moldes de los tres cristales, definidos una vez y reutilizados por cada copo.
 * Cada brazo se dibuja dos veces: un contorno plateado helado y encima el trazo blanco,
 * así el copo se ve definido sobre el fondo crema sin perder el blanco de la nieve.
 */
function FlakeSymbols() {
  const arms = (k: keyof typeof ARMS, stroke: string, width: number) => (
    <g fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {[0, 60, 120, 180, 240, 300].map((r) => <path key={r} d={ARMS[k]} transform={`rotate(${r})`} />)}
    </g>
  );
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        {(Object.keys(ARMS) as (keyof typeof ARMS)[]).map((k) => (
          <symbol key={k} id={`copo-${k}`} viewBox="-12.5 -12.5 25 25">
            {arms(k, "#9fb3c4", k === "estrella" ? 2.6 : 2.3)}
            {arms(k, "#ffffff", k === "estrella" ? 1.3 : 1.1)}
            {CENTER[k] ? <path d={CENTER[k]} fill="#ffffff" stroke="#9fb3c4" strokeWidth="0.8" /> : <circle r="1.35" fill="#ffffff" stroke="#9fb3c4" strokeWidth="0.7" />}
          </symbol>
        ))}
      </defs>
    </svg>
  );
}

/**
 * Nevada de fondo (temporada de Navidad): cristales de seis brazos en tres diseños, con profundidad
 * (los lejanos son pequeños, tenues y un poco desenfocados; los cercanos, grandes y nítidos).
 * Caen con un vaivén suave y giran despacio. Quedan detrás del contenido y no reciben clics.
 */
export function Snowfall({ count = 38 }: { count?: number }) {
  const flakes = useMemo(() => {
    let seed = 29;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    const kinds = Object.keys(ARMS) as (keyof typeof ARMS)[];
    return Array.from({ length: count }, (_, i) => {
      const depth = rnd(); // 0 = lejos, 1 = cerca
      return {
        kind: kinds[i % kinds.length],
        left: `${rnd() * 100}%`,
        size: Math.round(12 + depth * 24),
        fall: `${26 - depth * 12 + rnd() * 6}s`,
        delay: `${-rnd() * 30}s`,
        sway: `${3.5 + rnd() * 3}s`,
        swayX: `${10 + depth * 26}px`,
        spin: `${(rnd() > 0.5 ? 1 : -1) * (90 + rnd() * 180)}deg`,
        opacity: +(0.6 + depth * 0.4).toFixed(2),
        blur: depth < 0.3 ? 0.7 : 0,
      };
    });
  }, [count]);
  return (
    <div className="nieve" aria-hidden="true">
      <FlakeSymbols />
      {flakes.map((f, i) => (
        <span key={i} className="copo" style={{ left: f.left, animationDuration: f.fall, animationDelay: f.delay }}>
          <span className="copo-vaiven" style={{ animationDuration: f.sway, ["--vaiven" as string]: f.swayX, opacity: f.opacity, filter: f.blur ? `blur(${f.blur}px)` : undefined }}>
            <svg width={f.size} height={f.size} style={{ animationDuration: f.fall, animationDelay: f.delay, ["--giro" as string]: f.spin }}>
              <use href={`#copo-${f.kind}`} />
            </svg>
          </span>
        </span>
      ))}
    </div>
  );
}
