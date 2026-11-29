/**
 * Catálogo inicial de Auroma Candles.
 * Por ahora solo la colección de Navidad con el Gingerbread latte (datos y fotos de la clienta,
 * con el fondo quitado). El resto del catálogo se agrega desde el panel /admin.
 */
import type { InventoryMode, OptionType } from "@prisma/client";

export type Opt = { name: string; type: OptionType; isRequired?: boolean; maxLength?: number; values?: [string, number][] };
export type CatalogProduct = {
  slug: string;
  name: string;
  category: string;
  short: string;
  description: string;
  /** Ficha técnica: un dato por renglón. */
  details?: string;
  price: number; // pesos
  sale?: number;
  featured?: boolean;
  mode: InventoryMode;
  stock?: number;
  low?: number; // alerta de inventario bajo
  prep: number; // horas
  variants?: [string, number][]; // [nombre, recargo en pesos]
  options?: Opt[];
  /** Hasta 4 fotos sin fondo; la primera es la principal. */
  images: string[];
};

export const categories = [
  {
    slug: "navidad",
    name: "Navidad",
    description: "Velas para regalar y llenar tu casa de Navidad.",
    sortOrder: 1,
    imageUrl: "/productos/navidad/gingerbread-latte-1.webp",
  },
];

/** Categorías de demostraciones anteriores: se ocultan y sus productos se archivan. */
export const retiredCategories = [
  "pasteles", "pasteles-personalizados", "cupcakes", "donas", "galletas", "pan-dulce", "postres-especiales",
  "cajas-de-regalo", "paquetes-para-eventos", "promociones", "halloween", "velas",
  "dia-de-muertos", "amor-y-amistad", "bautizo", "baby-shower", "bodas", "xv-y-cumpleanos", "aromaticas",
];

export const products: CatalogProduct[] = [
  {
    slug: "gingerbread-latte",
    name: "¡Gingerbread latte!",
    category: "navidad",
    featured: true,
    price: 420,
    mode: "TRACKED",
    stock: 10,
    low: 3,
    prep: 0,
    short: "El dulce aroma de la Navidad en una taza.",
    description: [
      "Déjate envolver por la magia de la temporada con Gingerbread Latte, una vela inspirada en las acogedoras bebidas navideñas y el delicioso aroma de las galletas de jengibre recién horneadas.",
      "Su fragancia de galleta de jengibre crea una atmósfera cálida, dulce y acogedora, perfecta para disfrutar de los pequeños momentos de la temporada.",
      "Elaborada artesanalmente con cera de soya, decorada con un delicado efecto chantilly y pequeños hombrecitos de jengibre que hacen de esta vela una pieza tan especial como la Navidad.",
      "Una taza de magia, un hogar lleno de Navidad.",
    ].join("\n\n"),
    details: ["Peso aproximado: 365 g", "Duración estimada: 55 horas", "Aroma: Galleta de jengibre", "Cera de soya", "Elaboración artesanal"].join("\n"),
    images: [1, 2, 3, 4].map((n) => `/productos/navidad/gingerbread-latte-${n}.webp`),
  },
];

/** Recomendaciones de uso y cuidado (pestaña en cada producto). Se editan en Configuración. */
export const careGuide = [
  "Primer encendido: Permite que la cera se derrita de manera uniforme hasta alcanzar los bordes del recipiente. Esto ayudará a evitar la formación de túneles en futuros encendidos.",
  "Disfruta su aroma: Coloca tu vela en espacios interiores para aprovechar mejor la difusión de su fragancia.",
  "Evita las corrientes de aire: Mantén tu vela alejada de ventanas, ventiladores y corrientes de aire para favorecer una combustión uniforme.",
  "Cuida el pabilo: Recórtalo aproximadamente a 0.6 cm antes de cada encendido para conseguir una llama estable y una combustión más limpia.",
  "Nunca la dejes sola: Mantén siempre tu vela bajo supervisión mientras esté encendida.",
  "Evita moverla: No manipules ni traslades tu vela mientras esté encendida o cuando la cera se encuentre líquida.",
  "Elige el espacio adecuado: La capacidad de aromatización depende del tamaño del recipiente y de las dimensiones del espacio.",
  "",
  "Ideal para aromatizar habitaciones medianas a grandes.",
  "",
  "Gracias por elegir Auroma Candles. Hecha a mano para acompañar tus momentos especiales.",
].join("\n");

/** Datos del negocio que la clienta entregó en el documento de requerimientos. */
export const store = {
  storeName: "Auroma Candles",
  slogan: "Ilumina tus momentos",
  contactEmail: "auromacandless@gmail.com",
  contactPhone: "56 1617 8906",
  whatsapp: "5616178906",
  instagramUrl: "https://www.instagram.com/auroma_candlesss/",
  pickupAddress: "Av. Aztecas 677, Ajusco, Coyoacán, 04300 Ciudad de México, CDMX",
  businessHours: "Todos los días de 9:30 a 19:30",
};
