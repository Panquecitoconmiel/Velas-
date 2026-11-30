/**
 * MODO VITRINA — API simulada en el navegador.
 *
 * Se activa al compilar con VITE_DEMO_MODE=true (pnpm --filter ./client build:demo).
 * Reproduce las respuestas del servidor real con datos de demostración incluidos en la página
 * y guarda carrito, cuentas, direcciones, favoritos y pedidos en el almacenamiento del navegador.
 * No hay base de datos, no se envían correos y no se procesan pagos.
 */
import { ApiError } from "../api";
import data from "./data.json";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const BASE = import.meta.env.BASE_URL; // "/" o "/Mafer-Bake/"
/** Las imágenes de demostración viven en /demo/: se ajustan a la ruta base del sitio. */
const asset = (url: string | null | undefined) => (url && url.startsWith("/") ? BASE + url.slice(1) : url ?? null);
const withAssets = <T extends Json>(p: T): T => ({ ...p, images: p.images?.map((i: Json) => ({ ...i, url: asset(i.url) })) });

/**
 * Acceso al panel en la vitrina. El correo y la huella SHA-256 de la contraseña se definen al compilar
 * (variables de Cloudflare Pages); la contraseña nunca está escrita en el código. Sin ellas, el panel
 * de la vitrina no acepta inicios de sesión.
 */
export const DEMO_ADMIN = {
  email: String(import.meta.env.VITE_DEMO_ADMIN_EMAIL ?? "").replace(/["'\s]/g, "").toLowerCase(),
  sha256: String(import.meta.env.VITE_DEMO_ADMIN_SHA256 ?? "").replace(/["'\s]/g, "").toLowerCase(),
};
async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ───────── Almacenamiento local seguro ─────────
const KEY = "auroma-demo-v2";
interface State {
  users: (Json & { password: string })[];
  sessionUserId: string | null;
  /** Carrito de quien no ha iniciado sesión. */
  cart: Json[];
  /** Carrito de cada cuenta (como en la tienda real). */
  carts: Record<string, Json[]>;
  addresses: Record<string, Json[]>;
  favorites: Record<string, string[]>;
  orders: Json[];
  orderSeq: number;
  /** Temporada elegida desde el panel de la demostración. */
  season?: string;
  /** Ventas registradas en la demostración (solo en este navegador). */
  sales: { id: string; productId: string; quantity: number; unitPriceCents: number; customerId: string | null; note: string; createdAt: string }[];
  /** Existencias después de las ventas de la demostración. */
  stock: Record<string, number>;
}
const fresh = (): State => ({ users: [], sessionUserId: null, cart: [], carts: {}, addresses: {}, favorites: {}, orders: [], orderSeq: 0, sales: [], stock: {} });
let memory: State | null = null;
function load(): State {
  if (memory) return memory;
  try {
    memory = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    memory = fresh();
  }
  return memory!;
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    /* almacenamiento no disponible: se conserva solo en memoria */
  }
}
/** Carrito de la sesión actual: cada cuenta tiene el suyo; sin sesión, el de invitado. */
function cartOf(s: State): Json[] {
  s.carts ??= {};
  return s.sessionUserId ? (s.carts[s.sessionUserId] ??= []) : (s.cart ??= []);
}
function setCart(s: State, items: Json[]) {
  s.carts ??= {};
  if (s.sessionUserId) s.carts[s.sessionUserId] = items;
  else s.cart = items;
}
/** Al iniciar sesión, lo que había en el carrito de invitado pasa a la cuenta (igual que en la tienda real). */
function mergeGuestCart(s: State) {
  if (!s.sessionUserId || !s.cart?.length) return;
  const mine = cartOf(s);
  for (const it of s.cart) {
    const same = mine.find((x) => x.key === it.key);
    if (same) same.quantity += it.quantity;
    else mine.push(it);
  }
  s.cart = [];
}
const uid = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);

// ───────── Datos de demostración ─────────
const products = data.products.map((p) => withAssets(p as Json));
const bySlug = new Map(products.map((p) => [p.slug, p]));
const byId = new Map(products.map((p) => [p.id, p]));

const ADMIN_USER = { id: "demo-admin", email: DEMO_ADMIN.email, firstName: "Auroma", lastName: "Candles", phone: null, role: "ADMIN", emailVerified: true, createdAt: new Date().toISOString() };

function currentUser(): Json | null {
  const s = load();
  if (s.sessionUserId === ADMIN_USER.id) return ADMIN_USER;
  const u = s.users.find((x) => x.id === s.sessionUserId);
  if (!u) return null;
  const { password: _p, ...pub } = u;
  return pub;
}
function requireUser() {
  const u = currentUser();
  if (!u) throw new ApiError(401, "Debes iniciar sesión.", "UNAUTHORIZED");
  return u;
}
function requireAdmin() {
  const u = requireUser();
  if (u.role !== "ADMIN") throw new ApiError(403, "No tienes permiso para realizar esta acción.", "FORBIDDEN");
  return u;
}
const readOnly = () => {
  throw new ApiError(403, "Esta es una demostración del diseño: el panel es de solo lectura.", "DEMO");
};

// ───────── Precios (misma lógica que el servidor) ─────────
type Sel = Record<string, string | string[]>;
function resolveLine(p: Json, variantId: string | null, sel: Sel) {
  let unit = p.effectivePriceCents;
  let variantName: string | null = null;
  if (p.variants.length) {
    const v = p.variants.find((x: Json) => x.id === variantId);
    if (!v) throw new ApiError(400, `Selecciona una presentación válida para «${p.name}».`);
    unit += v.priceDeltaCents;
    variantName = v.name;
  }
  const customizations: Json[] = [];
  const normalized: Sel = {};
  for (const o of p.options) {
    const raw = sel[o.id];
    const empty = raw == null || (Array.isArray(raw) ? raw.length === 0 : !String(raw).trim());
    if (empty) {
      if (o.isRequired) throw new ApiError(400, `Elige «${o.name}».`);
      continue;
    }
    if (o.type === "TEXT") {
      const text = String(raw).trim();
      if (text.length > (o.maxLength ?? 120)) throw new ApiError(400, `«${o.name}» admite máximo ${o.maxLength} caracteres.`);
      customizations.push({ optionName: o.name, value: text, priceDeltaCents: 0 });
      normalized[o.id] = text;
      continue;
    }
    const ids = [...new Set(Array.isArray(raw) ? raw : [raw])];
    for (const id of ids) {
      const v = o.values.find((x: Json) => x.id === id);
      if (!v) throw new ApiError(400, `Una opción de «${o.name}» ya no está disponible.`);
      unit += v.priceDeltaCents;
      customizations.push({ optionName: o.name, value: v.label, priceDeltaCents: v.priceDeltaCents });
    }
    normalized[o.id] = o.type === "SINGLE" ? ids[0] : ids.sort();
  }
  return { unit, variantName, customizations, normalized };
}

function cartView() {
  const s = load();
  const items = cartOf(s).map((it) => {
    const p = byId.get(it.productId)!;
    const r = resolveLine(p, it.variantId, it.selections);
    return {
      id: it.id,
      productId: p.id,
      product: { id: p.id, name: p.name, slug: p.slug, image: p.images[0]?.url ?? null, inventoryMode: p.inventoryMode, prepTimeHours: p.prepTimeHours },
      variantId: it.variantId,
      variantName: r.variantName,
      customizations: r.customizations,
      quantity: it.quantity,
      maxQuantity: p.maxQuantity,
      unitPriceCents: r.unit,
      lineTotalCents: r.unit * it.quantity,
      issue: null,
    };
  });
  return {
    id: "demo",
    itemCount: items.reduce((n, i) => n + i.quantity, 0),
    subtotalCents: items.reduce((n, i) => n + i.lineTotalCents, 0),
    hasIssues: false,
    items,
    maxPrep: items.reduce((m, i) => Math.max(m, i.product.prepTimeHours), 0),
  };
}
const publicCart = () => {
  const { maxPrep: _m, ...c } = cartView();
  return { cart: c };
};

function quote(body: Json) {
  const c = cartView();
  const st = data.store;
  const shipping = body.deliveryMethod === "DELIVERY" ? (st.deliveryFeeCents ?? 0) : 0;
  return {
    subtotalCents: c.subtotalCents,
    discountCents: 0,
    shippingCents: shipping,
    taxCents: 0,
    totalCents: c.subtotalCents + shipping,
    couponCode: null,
    couponError: body.couponCode ? "En la demostración no hay cupones activos." : null,
    pricesIncludeTax: true,
    leadHours: Math.max(st.minLeadHours, c.maxPrep),
    hasIssues: false,
    itemCount: c.itemCount,
  };
}

// ───────── Catálogo ─────────
function listProducts(q: URLSearchParams) {
  let items = products.slice();
  const text = q.get("q")?.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  if (text) items = items.filter((p) => norm(p.name).includes(text) || norm(p.shortDescription).includes(text));
  if (q.get("category")) items = items.filter((p) => p.category.slug === q.get("category"));
  if (q.get("featured") === "true") items = items.filter((p) => p.isFeatured);
  if (q.get("onSale") === "true") items = items.filter((p) => p.salePriceCents != null);
  if (q.get("available") === "true") items = items.filter((p) => p.inStock);
  if (q.get("bestSellers") === "true") items = []; // sin ventas reales en la demostración
  const min = q.get("minPrice") ? Number(q.get("minPrice")) * 100 : null;
  const max = q.get("maxPrice") ? Number(q.get("maxPrice")) * 100 : null;
  if (min != null) items = items.filter((p) => p.effectivePriceCents >= min);
  if (max != null) items = items.filter((p) => p.effectivePriceCents <= max);
  const sort = q.get("sort") ?? "popular";
  const cmp: Record<string, (a: Json, b: Json) => number> = {
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    price_asc: (a, b) => a.effectivePriceCents - b.effectivePriceCents,
    price_desc: (a, b) => b.effectivePriceCents - a.effectivePriceCents,
    name: (a, b) => a.name.localeCompare(b.name, "es"),
    popular: (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.createdAt.localeCompare(a.createdAt),
  };
  items.sort(cmp[sort] ?? cmp.popular);
  const page = Math.max(1, Number(q.get("page") ?? 1));
  const pageSize = Math.min(48, Math.max(1, Number(q.get("pageSize") ?? 12)));
  return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize, totalPages: Math.max(1, Math.ceil(items.length / pageSize)) };
}

function availability(date: string) {
  const lead = Math.max(data.store.minLeadHours, cartView().maxPrep);
  const earliest = Date.now() + lead * 3_600_000;
  return {
    date,
    closedReason: null,
    leadHours: lead,
    slots: data.delivery.slots
      .filter((s: Json) => s.isActive)
      .map((s: Json) => {
        const ok = new Date(`${date}T${s.startTime}:00`).getTime() >= earliest;
        return { id: s.id, label: s.label, remaining: s.capacity, available: ok, reason: ok ? null : "Requiere más tiempo de anticipación." };
      }),
  };
}

// ───────── Pedidos de demostración ─────────
const orderNumber = (n: number) => `AC-${String(n).padStart(6, "0")}`;
function myOrders() {
  const u = requireUser();
  return load().orders.filter((o) => o.userId === u.id);
}
const strip = ({ userId: _u, ...o }: Json) => o;

// ───────── Enrutador ─────────
export async function demoHttp<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  await new Promise((r) => setTimeout(r, 120)); // simula la latencia de la red
  const method = (init.method ?? "GET").toUpperCase();
  const url = new URL(path, "http://demo");
  const p = url.pathname;
  const q = url.searchParams;
  const body = (init.json ?? {}) as Json;
  const s = load();
  const m = (re: RegExp) => p.match(re);
  let r: RegExpMatchArray | null;

  // Tienda
  if (method === "GET" && p === "/store") return { settings: { ...data.store, season: s.season ?? data.store.season, paymentsEnabled: false, emailEnabled: false, aromas: String((data.store as Json).aromasText ?? "").split("\n").map((x: string) => x.trim()).filter(Boolean), deliveryHours: (data.delivery.slots ?? []).filter((x: Json) => x.isActive !== false).map((x: Json) => x.label) } } as T;
  if (method === "GET" && p === "/categories") return { items: data.categories.map((c) => ({ ...c, imageUrl: asset(c.imageUrl) })) } as T;
  if (method === "GET" && p === "/products") return listProducts(q) as T;
  if (method === "GET" && (r = m(/^\/products\/([^/]+)$/))) {
    const prod = bySlug.get(decodeURIComponent(r[1]));
    if (!prod) throw new ApiError(404, "Producto no encontrado.", "NOT_FOUND");
    return { product: prod } as T;
  }
  if (method === "GET" && p === "/availability") return availability(q.get("date") ?? "") as T;

  // Autenticación
  if (p === "/auth/me") return { user: currentUser() } as T;
  if (p === "/auth/login") {
    const email = String(body.email ?? "").trim().toLowerCase();
    if (DEMO_ADMIN.email && DEMO_ADMIN.sha256 && email === DEMO_ADMIN.email && (await sha256(String(body.password ?? ""))) === DEMO_ADMIN.sha256) {
      s.sessionUserId = ADMIN_USER.id;
      mergeGuestCart(s);
      save();
      return { user: ADMIN_USER } as T;
    }
    const given = await sha256(`${email}:${String(body.password ?? "")}`);
    const u = s.users.find((x) => x.email === email && (x.password === given || x.password === body.password));
    if (u && u.password === body.password) u.password = given; // cuentas antiguas: se reemplaza la contraseña por su huella
    if (!u && (!DEMO_ADMIN.email || !DEMO_ADMIN.sha256)) {
      // Ayuda para configurar la vitrina: sin las variables de Cloudflare nadie puede entrar al panel.
      throw new ApiError(401, "Correo o contraseña incorrectos. (Aviso para la administración: el acceso al panel de esta página aún no está configurado en Cloudflare.)", "UNAUTHORIZED");
    }
    if (!u) throw new ApiError(401, "Correo o contraseña incorrectos.", "UNAUTHORIZED");
    u.lastLoginAt = new Date().toISOString();
    s.sessionUserId = u.id;
    mergeGuestCart(s);
    save();
    return { user: currentUser() } as T;
  }
  if (p === "/auth/register") {
    const email = String(body.email ?? "").trim().toLowerCase();
    if (s.users.some((x) => x.email === email) || (DEMO_ADMIN.email && email === DEMO_ADMIN.email)) throw new ApiError(409, "Ya existe una cuenta con ese correo.", "CONFLICT");
    const phone = String(body.phone ?? "").trim();
    if (phone && phone.replace(/\D/g, "").length < 10) throw new ApiError(400, "Revisa los datos.", "VALIDATION", { phone: ["Escribe tu número a 10 dígitos."] });
    const now = new Date().toISOString();
    const u = { id: uid(), email, firstName: body.firstName, lastName: body.lastName, phone: phone || null, role: "CUSTOMER", emailVerified: false, createdAt: now, lastLoginAt: now, password: await sha256(`${email}:${String(body.password)}`) };
    s.users.push(u);
    s.sessionUserId = u.id;
    mergeGuestCart(s);
    save();
    return { user: currentUser() } as T;
  }
  if (p === "/auth/logout") {
    s.sessionUserId = null;
    save();
    return { ok: true } as T;
  }
  if (p.startsWith("/auth/")) return { message: "En la demostración no se envían correos." } as T;

  // Cuenta
  if (p === "/account/profile") {
    const u = requireUser();
    if (u.role === "ADMIN") readOnly();
    Object.assign(s.users.find((x) => x.id === u.id)!, { firstName: body.firstName, lastName: body.lastName, phone: body.phone || null });
    save();
    return { user: currentUser() } as T;
  }
  if (p === "/account/password") return { message: "En la demostración la contraseña no se modifica." } as T;
  if (p.startsWith("/account/addresses")) {
    const u = requireUser();
    const list = (s.addresses[u.id] ??= []);
    const id = p.split("/")[3];
    if (method === "GET") return { items: list } as T;
    if (method === "DELETE") s.addresses[u.id] = list.filter((a) => a.id !== id);
    else {
      const isDefault = body.isDefault || list.length === 0;
      if (isDefault) list.forEach((a) => (a.isDefault = false));
      const a = { ...body, id: id ?? uid(), isDefault };
      s.addresses[u.id] = id ? list.map((x) => (x.id === id ? a : x)) : [...list, a];
      save();
      return { address: a } as T;
    }
    save();
    return { ok: true } as T;
  }
  if (p === "/account/purchases") {
    const u = requireUser();
    return { items: s.sales.filter((x) => x.customerId === u.id).map(saleView) } as T;
  }
  if (p.startsWith("/account/favorites")) {
    const u = requireUser();
    const favs = (s.favorites[u.id] ??= []);
    const pid = p.split("/")[3];
    if (method === "PUT" && !favs.includes(pid)) favs.push(pid);
    if (method === "DELETE") s.favorites[u.id] = favs.filter((x) => x !== pid);
    save();
    if (method === "GET") {
      return { items: favs.map((id) => byId.get(id)).filter(Boolean).map((x) => ({ productId: x!.id, name: x!.name, slug: x!.slug, image: x!.images[0]?.url ?? null, priceCents: x!.effectivePriceCents })) } as T;
    }
    return { ok: true } as T;
  }

  // Carrito
  if (p === "/cart" && method === "GET") return publicCart() as T;
  if (p === "/cart/items" && method === "POST") {
    const prod = byId.get(body.productId);
    if (!prod) throw new ApiError(404, "Producto no encontrado.", "NOT_FOUND");
    const res = resolveLine(prod, body.variantId ?? null, body.selections ?? {});
    const key = JSON.stringify([prod.id, body.variantId ?? null, Object.entries(res.normalized).sort()]);
    const existing = cartOf(s).find((x) => x.key === key);
    const qty = (existing?.quantity ?? 0) + body.quantity;
    if (qty > prod.maxQuantity) throw new ApiError(400, `Solo hay ${prod.maxQuantity} piezas disponibles de «${prod.name}».`);
    if (existing) existing.quantity = qty;
    else cartOf(s).push({ id: uid(), key, productId: prod.id, variantId: body.variantId ?? null, selections: res.normalized, quantity: body.quantity });
    save();
    return publicCart() as T;
  }
  if ((r = m(/^\/cart\/items\/([^/]+)$/))) {
    const id = r[1];
    if (method === "DELETE") setCart(s, cartOf(s).filter((x) => x.id !== id));
    else {
      const it = cartOf(s).find((x) => x.id === id);
      if (it) it.quantity = body.quantity;
    }
    save();
    return publicCart() as T;
  }

  // Pedidos (se guardan solo en este navegador)
  if (p === "/orders/quote") {
    requireUser();
    return { quote: quote(body) } as T;
  }
  if (p === "/orders" && method === "POST") {
    const u = requireUser();
    const c = cartView();
    if (!c.items.length) throw new ApiError(400, "Tu carrito está vacío.");
    const qt = quote(body);
    const slot = data.delivery.slots.find((x: Json) => x.id === body.slotId);
    const address = body.addressId ? (s.addresses[u.id] ?? []).find((a) => a.id === body.addressId) ?? null : null;
    const order = {
      id: uid(), userId: u.id, number: orderNumber(++s.orderSeq), status: "PENDING_PAYMENT", paymentStatus: "PENDING",
      deliveryMethod: body.deliveryMethod, address, requestedDate: body.requestedDate, requestedSlot: slot?.label ?? "",
      confirmedDate: null, ...qt, currency: "mxn", couponCode: null, customerNotes: body.notes || null,
      paidAt: null, cancelledAt: null, createdAt: new Date().toISOString(), payments: [],
      items: c.items.map((i) => ({ id: uid(), productId: i.productId, productName: i.product.name, variantName: i.variantName, imageUrl: i.product.image, unitPriceCents: i.unitPriceCents, quantity: i.quantity, lineTotalCents: i.lineTotalCents, customizations: i.customizations })),
    };
    s.orders.unshift(order);
    setCart(s, []);
    save();
    return { order: strip(order) } as T;
  }
  if (p === "/orders" && method === "GET") return { items: myOrders().map(strip) } as T;
  if ((r = m(/^\/orders\/([^/]+)(\/cancel)?$/))) {
    const o = myOrders().find((x) => x.id === r![1]);
    if (!o) throw new ApiError(404, "Pedido no encontrado.", "NOT_FOUND");
    if (r[2]) {
      Object.assign(o, { status: "CANCELLED", paymentStatus: "CANCELLED", cancelledAt: new Date().toISOString() });
      save();
    }
    return { order: strip(o) } as T;
  }
  if (p.startsWith("/payments")) {
    throw new ApiError(503, "Esta es una demostración del diseño: no se procesan pagos. Tu pedido de prueba quedó guardado en «Mis pedidos».", "DEMO");
  }

  // Panel administrativo (solo lectura)
  if (p.startsWith("/admin")) {
    requireAdmin();
    const sub = p.slice("/admin".length);
    // En la demostración, lo único que se puede cambiar es la temporada (se guarda en este navegador).
    if (method === "PUT" && sub === "/settings/season") {
      const season = String((body as Json)?.season ?? "");
      if (!["BASE", "NAVIDAD", "MUERTOS", "AMOR"].includes(season)) throw new ApiError(400, "Temporada no válida.", "VALIDATION");
      s.season = season;
      save();
      return { settings: { ...data.settings, season } } as T;
    }
    // Ventas: se guardan en este navegador para mostrar el flujo completo.
    if (method === "POST" && sub === "/sales") {
      const b = body as { items: { productId: string; quantity: number }[]; customerId?: string | null; note?: string };
      if (!b?.items?.length) throw new ApiError(400, "Agrega al menos un producto.", "VALIDATION");
      const lines = new Map<string, number>();
      for (const it of b.items) lines.set(it.productId, (lines.get(it.productId) ?? 0) + Number(it.quantity));
      for (const [pid, qty] of lines) {
        const inv = inventory().find((i) => i.id === pid);
        if (!inv) throw new ApiError(404, "Producto no encontrado.", "NOT_FOUND");
        if (inv.inventoryMode === "TRACKED" && qty > inv.stock) throw new ApiError(400, `No hay suficientes piezas de «${inv.name}» (quedan ${inv.stock}).`, "BAD_REQUEST");
      }
      let totalCents = 0;
      for (const [pid, qty] of lines) {
        const inv = inventory().find((i) => i.id === pid)!;
        const unit = inv.salePriceCents ?? inv.priceCents;
        if (inv.inventoryMode === "TRACKED") s.stock[pid] = inv.stock - qty;
        s.sales.unshift({ id: uid(), productId: pid, quantity: qty, unitPriceCents: unit, customerId: b.customerId ?? null, note: b.note?.trim() || "Venta por WhatsApp", createdAt: new Date().toISOString() });
        totalCents += unit * qty;
      }
      save();
      return { totalCents } as T;
    }
    if (method === "POST" && (r = sub.match(/^\/customers\/([^/]+)\/password-link$/))) {
      return { url: `${location.origin}${asset("/restablecer-contrasena")}?token=demostracion`, expiresInHours: 24 } as T;
    }
    if (method !== "GET") readOnly();
    const page = (items: Json[]) => ({ items, total: items.length, page: 1, pageSize: items.length || 20, totalPages: 1 });
    const allOrders = s.orders;
    if (sub === "/dashboard") {
      const now = new Date();
      const day = (d: Date) => d.toISOString().slice(0, 10);
      const month = day(now).slice(0, 7);
      const sum = (rows: State["sales"]) => ({ cents: rows.reduce((a, x) => a + x.unitPriceCents * x.quantity, 0), pieces: rows.reduce((a, x) => a + x.quantity, 0) });
      const inMonth = s.sales.filter((x) => x.createdAt.slice(0, 7) === month);
      const series = Array.from({ length: 14 }, (_, i) => {
        const d = day(new Date(now.getTime() - (13 - i) * 86_400_000));
        return { date: d, cents: s.sales.filter((x) => x.createdAt.slice(0, 10) === d).reduce((a, x) => a + x.unitPriceCents * x.quantity, 0) };
      });
      const top = new Map<string, number>();
      for (const x of inMonth) top.set(x.productId, (top.get(x.productId) ?? 0) + x.quantity);
      const inv = inventory();
      const tracked = inv.filter((i) => i.inventoryMode === "TRACKED" && i.status !== "ARCHIVED");
      return {
        salesToday: sum(s.sales.filter((x) => x.createdAt.slice(0, 10) === day(now))),
        salesMonth: sum(inMonth),
        published: inv.filter((i) => i.status === "PUBLISHED").length,
        drafts: inv.filter((i) => i.status === "DRAFT").length,
        piecesInStock: tracked.reduce((a, i) => a + i.stock, 0),
        stockValueCents: tracked.reduce((a, i) => a + i.stock * (i.salePriceCents ?? i.priceCents), 0),
        customers: s.users.length,
        newCustomers: s.users.filter((u) => String(u.createdAt).slice(0, 7) === month).length,
        lowStock: tracked.filter((i) => i.stock <= i.lowStockThreshold),
        topProducts: [...top].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([productId, quantity]) => ({ productId, name: inv.find((i) => i.id === productId)?.name ?? "Producto", quantity })),
        salesSeries: series,
        recentMovements: s.sales.slice(0, 8).map((x) => ({ id: x.id, type: "SALE", quantity: -x.quantity, stockAfter: 0, reason: x.note, createdAt: x.createdAt, product: inv.find((i) => i.id === x.productId)?.name ?? "Producto", totalCents: x.unitPriceCents * x.quantity, customer: x.customerId ? { id: x.customerId, name: customerName(x.customerId) } : null, by: "Auroma" })),
      } as T;
    }
    if (sub === "/categories") return { items: data.adminCategories } as T;
    if (sub === "/products") {
      const text = q.get("q")?.toLowerCase();
      const status = q.get("status");
      const items = data.adminProducts
        .filter((x: Json) => (!text || x.name.toLowerCase().includes(text)) && (!status || x.status === status))
        .map((x: Json) => ({ ...withAssets(x), images: withAssets(x).images.slice(0, 1) }));
      return page(items) as T;
    }
    if ((r = sub.match(/^\/products\/([^/]+)$/))) {
      const x = data.adminProducts.find((y: Json) => y.id === r![1]);
      if (!x) throw new ApiError(404, "Producto no encontrado.", "NOT_FOUND");
      return { product: withAssets(x) } as T;
    }
    if (sub === "/inventory") return { items: inventory() } as T;
    if (sub === "/inventory/movements") {
      return { items: s.sales.map((x) => {
        const u = x.customerId ? s.users.find((y) => y.id === x.customerId) : null;
        return { id: x.id, type: "SALE", quantity: -x.quantity, stockAfter: s.stock[x.productId] ?? 0, reason: x.note, createdAt: x.createdAt, unitPriceCents: x.unitPriceCents, product: { name: inventory().find((i) => i.id === x.productId)?.name ?? "Producto" }, user: { firstName: "Auroma", lastName: "Demo" }, customer: u ? { id: u.id, firstName: u.firstName, lastName: u.lastName } : null, order: null };
      }) } as T;
    }
    if (sub === "/orders") {
      return page(allOrders.map((o) => ({ id: o.id, number: o.number, customer: { name: customerName(o.userId), email: customerEmail(o.userId) }, itemCount: o.items.length, totalCents: o.totalCents, status: o.status, paymentStatus: o.paymentStatus, deliveryMethod: o.deliveryMethod, requestedDate: o.requestedDate, requestedSlot: o.requestedSlot, createdAt: o.createdAt }))) as T;
    }
    if ((r = sub.match(/^\/orders\/([^/]+)$/))) {
      const o = allOrders.find((x) => x.id === r![1]);
      if (!o) throw new ApiError(404, "Pedido no encontrado.", "NOT_FOUND");
      const u = s.users.find((x) => x.id === o.userId);
      return { order: { ...strip(o), adminNotes: null, customer: { id: o.userId, firstName: u?.firstName ?? "", lastName: u?.lastName ?? "", email: u?.email ?? "", phone: null }, history: [] } } as T;
    }
    if (sub === "/customers") {
      const text = q.get("q")?.toLowerCase();
      const list = s.users.filter((u) => !text || `${u.firstName} ${u.lastName} ${u.email} ${u.phone ?? ""}`.toLowerCase().includes(text));
      return page(list.map((u) => ({ id: u.id, firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone ?? null, isActive: true, emailVerifiedAt: null, createdAt: u.createdAt, lastLoginAt: u.lastLoginAt ?? null, _count: { orders: 0, purchases: s.sales.filter((x) => x.customerId === u.id).length, favorites: (s.favorites[u.id] ?? []).length } }))) as T;
    }
    if ((r = sub.match(/^\/customers\/([^/]+)$/))) {
      const u = s.users.find((x) => x.id === r![1]);
      if (!u) throw new ApiError(404, "Cliente no encontrado.", "NOT_FOUND");
      const { password: _p, ...pub } = u;
      const purchases = s.sales.filter((x) => x.customerId === u.id).map(saleView);
      return { customer: {
        ...pub, isActive: true, emailVerifiedAt: null, lastLoginAt: u.lastLoginAt ?? null, addresses: s.addresses[u.id] ?? [], orders: [],
        favorites: (s.favorites[u.id] ?? []).map((id) => byId.get(id)).filter(Boolean).map((x) => ({ id: x!.id, name: x!.name, slug: x!.slug })),
        purchases, purchasesTotalCents: purchases.reduce((a, x) => a + x.totalCents, 0),
        _count: { orders: 0, purchases: purchases.length, favorites: (s.favorites[u.id] ?? []).length },
      } } as T;
    }
    if (sub === "/payments") return page([]) as T;
    if (sub === "/coupons") return { items: [] } as T;
    if (sub === "/settings") return { settings: { ...data.settings, season: s.season ?? data.settings.season } } as T;
    if (sub === "/delivery") return data.delivery as T;
    if (sub === "/audit") return { items: [] } as T;
  }

  throw new ApiError(404, "Ruta no encontrada.", "NOT_FOUND");

  function inventory(): Json[] {
    return data.inventory.map((i: Json) => {
      const prod = data.adminProducts.find((x: Json) => x.id === i.id);
      return { ...i, priceCents: prod?.priceCents ?? 0, salePriceCents: prod?.salePriceCents ?? null, stock: s.stock[i.id] ?? i.stock };
    });
  }
  function saleView(x: State["sales"][number]) {
    const prod = byId.get(x.productId);
    return { id: x.id, quantity: x.quantity, unitPriceCents: x.unitPriceCents, totalCents: x.unitPriceCents * x.quantity, note: x.note, createdAt: x.createdAt, product: { id: x.productId, name: prod?.name ?? "Producto", slug: prod?.slug ?? "", image: prod?.images[0]?.url ?? null } };
  }
  function customerName(id: string) {
    const u = s.users.find((x) => x.id === id);
    return u ? `${u.firstName} ${u.lastName}` : "Cliente";
  }
  function customerEmail(id: string) {
    return s.users.find((x) => x.id === id)?.email ?? "";
  }
}
