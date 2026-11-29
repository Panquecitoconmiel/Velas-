import {
  Box, Eye, Flame, Flower2, Gift, Hand, HandHeart, Hourglass, House, Leaf, Mail, Palette, PenLine, Scale, Scissors, Sparkles, Wind,
  type LucideIcon,
} from "lucide-react";

export type Detail = { label: string | null; value: string; Icon: LucideIcon };

/** Ícono según las palabras del renglón (sirve para la ficha técnica y para las recomendaciones de cuidado). */
const ICONOS: [RegExp, LucideIcon][] = [
  [/peso/i, Scale],
  [/duraci[oó]n|horas/i, Hourglass],
  [/primer encendido|encend/i, Flame],
  [/fragancia|aroma/i, Flower2],
  [/cera|soya/i, Leaf],
  [/elaboraci[oó]n|artesanal|hecha a mano/i, HandHeart],
  [/presentaci[oó]n|caja|taza|incluye/i, Gift],
  [/color/i, Palette],
  [/contenido|velitas|piezas/i, Box],
  [/postal|dise[ñn]o|frase/i, Mail],
  [/personaliza|nombre|deseo/i, PenLine],
  [/pabilo/i, Scissors],
  [/corriente|ventana|ventilador/i, Wind],
  [/supervisi|sola/i, Eye],
  [/mover|manipul/i, Hand],
  [/espacio|habitaci/i, House],
];

export function iconFor(text: string): LucideIcon {
  return ICONOS.find(([re]) => re.test(text))?.[1] ?? Sparkles;
}

/** «Título: texto» → { label, value }. Quita viñetas y puntos finales. */
export function parseLine(line: string): Detail {
  const clean = line.replace(/^\s*[*•-]\s*/, "").trim().replace(/\.$/, "");
  const m = clean.match(/^([^:]{2,40}):\s*(.+)$/);
  const label = m ? m[1].trim() : null;
  const raw = m ? m[2].trim() : clean;
  const value = raw.charAt(0).toUpperCase() + raw.slice(1);
  // El ícono se elige por el título; si no hay título, por el texto completo.
  return { label, value, Icon: iconFor(label ?? clean) };
}

export function parseDetails(text?: string | null): Detail[] {
  return (text ?? "").split("\n").map((l) => l.trim()).filter(Boolean).map(parseLine);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Datos rápidos para la tarjeta y la ficha: peso, duración y aroma, si vienen en los detalles. */
export function quickFacts(text?: string | null) {
  const rows = parseDetails(text);
  const find = (re: RegExp) => rows.find((r) => r.label && re.test(r.label));
  const peso = find(/peso/i)?.value.match(/\d+\s*(g|kg)/i)?.[0].replace(/\s+/, " ");
  const horas = find(/duraci/i)?.value.match(/\d+/)?.[0];
  const aroma = find(/fragancia/i)?.value ?? [find(/aroma/i)?.value].find((v) => v && v.length < 36);
  return {
    peso: peso ?? null,
    horas: horas ? Number(horas) : null,
    aroma: aroma ? cap(aroma) : null,
  };
}
