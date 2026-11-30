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
    description: "",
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
  {
    slug: "holly-jolly-ponche",
    name: "Holly Jolly Ponche",
    category: "navidad",
    featured: true,
    price: 420,
    mode: "TRACKED",
    stock: 10,
    low: 3,
    prep: 0,
    short: "El espíritu de la Navidad en cada aroma.",
    description: [
      "Hay tradiciones que hacen de la Navidad una época inolvidable, y el aroma del ponche navideño es una de ellas.",
      "Holly Jolly Ponche está inspirada en esa bebida tradicional que nos reúne alrededor de momentos especiales. Su fragancia evoca la calidez de las celebraciones decembrinas y la esencia de un hogar lleno de alegría, convirtiendo cualquier espacio en un ambiente acogedor y festivo.",
      "Cada pieza está elaborada artesanalmente con cera de soya y decorada cuidadosamente con una textura cremosa tipo chantilly y detalles navideños que la hacen única y especial.",
      "Un aroma que nos recuerda que la magia de la Navidad está en compartir.",
    ].join("\n\n"),
    details: ["Peso aproximado: 350 g", "Duración estimada: hasta 53 horas", "Fragancia: Ponche navideño", "Elaboración artesanal con cera de soya"].join("\n"),
    images: [1, 2, 3].map((n) => `/productos/navidad/holly-jolly-ponche-${n}.webp`),
  },
  {
    slug: "christmas-tree",
    name: "Christmas Tree!",
    category: "navidad",
    featured: true,
    price: 320,
    mode: "TRACKED",
    stock: 10,
    low: 3,
    prep: 0,
    short: "Un bosque de magia y dulzura navideña.",
    description: [
      "Déjate envolver por la magia de la Navidad con una pieza inspirada en los encantadores paisajes de invierno.",
      "Christmas Tree combina la frescura del pino navideño con un delicado toque de vainilla, creando una fragancia que transmite calidez y evoca la magia de un hogar decorado para estas fechas tan especiales.",
      "Elaborada artesanalmente con cera de soya, esta vela se presenta en una encantadora taza verde con agarradera en forma de pino. Su decoración incluye una textura cremosa tipo chantilly, un árbol de Navidad, pequeños pinos y un adorable muñeco de nieve que convierten cada pieza en una pequeña escena navideña.",
      "Un pequeño rincón de Navidad para llenar tus espacios de magia.",
    ].join("\n\n"),
    details: [
      "Peso aproximado: 230 g",
      "Duración estimada: hasta 48 horas",
      "Fragancia: Pino de Navidad con un toque de vainilla",
      "Elaboración artesanal con cera de soya",
      "Presentación en taza decorativa",
    ].join("\n"),
    images: [1, 2, 3, 4].map((n) => `/productos/navidad/christmas-tree-${n}.webp`),
  },
  {
    slug: "10-deseos",
    name: "10 Deseos",
    category: "navidad",
    featured: true,
    price: 250,
    mode: "TRACKED",
    stock: 10,
    low: 3,
    prep: 0,
    short: "Diez deseos, un nuevo comienzo.",
    description: [
      "Un nuevo año es una oportunidad para soñar, agradecer y darle vida a nuevos propósitos.",
      "Nuestra vela 10 Deseos está diseñada para representar esas pequeñas y grandes cosas que deseamos atraer a nuestra vida. Cada una de sus diez velitas lleva una palabra especial que simboliza una intención para el año que comienza:",
      "SALUD · VIVIR · DINERO · BENDICIÓN · AMOR · CREER · CALMA · FAMILIA · SUEÑOS · GRATITUD",
      "Un detalle lleno de significado, presentado en una elegante cajita con moño, acompañado de una tarjeta especial «Mi lista de propósitos de Año Nuevo», para escribir, visualizar y recordar todo aquello que deseas cumplir.",
      "Sus pequeñas estrellas decorativas están disponibles en cinco tonalidades para elegir la que más te guste.",
      "Aromas: solicita nuestra lista de aromas disponibles al realizar tu pedido.",
      "Que este nuevo año esté lleno de motivos para agradecer, sueños por cumplir y deseos hechos realidad.",
    ].join("\n\n"),
    details: [
      "Contenido: 10 velitas decorativas con forma de estrella",
      "Deseos: cada vela incluye una palabra con un deseo especial",
      "Presentación: caja con moño",
      "Incluye: tarjeta «Mi lista de propósitos de Año Nuevo»",
      "Colores disponibles: Dorado, Plateado, Rose Gold, Verde y Rojo",
      "Velas aromáticas: puedes elegir entre nuestras fragancias disponibles",
    ].join("\n"),
    options: [
      { name: "Color de las estrellas", type: "SINGLE", isRequired: true, values: [["Dorado", 0], ["Plateado", 0], ["Rose Gold", 0], ["Verde", 0], ["Rojo", 0]] },
      { name: "Aroma", type: "TEXT", maxLength: 600 },
    ],
    images: [1, 2, 3].map((n) => `/productos/navidad/10-deseos-${n}.webp`),
  },
  {
    slug: "postales-con-aroma",
    name: "Postales con aroma",
    category: "navidad",
    price: 45,
    mode: "TRACKED",
    stock: 30,
    low: 5,
    prep: 0,
    short: "Un detalle que lleva un mensaje y un poquito de magia navideña.",
    description: [
      "Esta Navidad, sorprende a alguien especial con un detalle lleno de cariño.",
      "Nuestras Postales con Aroma combinan la delicadeza de una tarjeta navideña con una vela decorativa de temporada. Cada diseño presenta un motivo especial, inspirado en la magia de la Navidad, como un delicado copo de nieve o una hermosa nochebuena, acompañado de una frase que transmite buenos deseos y sentimientos.",
      "Además de su encanto decorativo, cada vela cuenta con una fragancia que puedes elegir para hacer aún más especial este detalle.",
    ].join("\n\n"),
    details: [
      "Diseño: tipo postal navideña (pregunta por los diseños y elige tu favorito)",
      "Figuras disponibles: Copo de nieve y Nochebuena",
      "Frase: incluye una frase especial",
      "Personalización: nombre de quien envía y de quien recibe (DE / PARA)",
      "Vela: aromática y principalmente decorativa",
      "Aroma: a elegir de nuestra lista de fragancias disponibles",
    ].join("\n"),
    options: [
      { name: "Figura", type: "SINGLE", isRequired: true, values: [["Copo de nieve", 0], ["Nochebuena", 0]] },
      { name: "DE (quien envía)", type: "TEXT", maxLength: 40 },
      { name: "PARA (quien recibe)", type: "TEXT", maxLength: 40 },
      { name: "Aroma", type: "TEXT", maxLength: 600 },
    ],
    images: [1, 2, 3].map((n) => `/productos/navidad/postales-con-aroma-${n}.webp`),
  },
];

/** Recomendaciones de uso y cuidado (pestaña en cada producto). Se editan en Configuración. */
/** Aromas de Navidad (lista de Mafer, tal cual). Se eligen uno por pieza en 10 Deseos y Postales con aroma. */
export const aromas = [
  "Frutos Rojos y Vainilla",
  "Ciprés Navideño",
  "Festina Navideña",
  "Flor de Nochebuena",
  "Ponche Navideño",
  "Frozen Berries",
  "Bastón de Caramelo",
  "Pino de Navidad y Vainilla",
  "Holly",
  "Galleta de Jengibre",
].join("\n");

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
