import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, MessageCircle, Plus, ShoppingBag } from "lucide-react";
import { MOVE_LABEL } from "./Dashboard";
import { useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Alert, ConfirmDialog, ErrorState, Field, LoadingButton, OrderStatusBadge, Pagination, PaymentStatusBadge, Select, Spinner } from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { errorMessage } from "../../hooks/useShop";
import { PageHeader, Table } from "../../layouts/AdminLayout";
import { money, parseMoney, PAYMENT_STATUS, shortDate, shortDateTime } from "../../lib/format";
import { whatsappLink, whatsappUrl } from "../../lib/whatsapp";
import { adminApi, ApiError } from "../../services/api";
import type { OrderStatus, Paginated, PaymentStatus } from "../../types";

// ───────── Categorías ─────────

interface Cat { id: string; name: string; slug: string; description: string | null; sortOrder: number; isActive: boolean; _count: { products: number } }

export function AdminCategories() {
  const qc = useQueryClient();
  const notify = useToast();
  const { data, isLoading } = useQuery({ queryKey: ["admin", "categories"], queryFn: () => adminApi.get<{ items: Cat[] }>("/categories").then((r) => r.items) });
  const [editing, setEditing] = useState<Partial<Cat> | null>(null);
  const [toDelete, setToDelete] = useState<Cat | null>(null);
  const save = useMutation({
    mutationFn: (c: Partial<Cat>) => {
      const body = { name: c.name, ...(c.slug && { slug: c.slug }), description: c.description || null, sortOrder: Number(c.sortOrder) || 0, isActive: c.isActive ?? true };
      return c.id ? adminApi.send("PUT", `/categories/${c.id}`, body) : adminApi.send("POST", "/categories", body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "categories"] }); qc.invalidateQueries({ queryKey: ["categories"] }); setEditing(null); notify("Categoría guardada."); },
    onError: (e) => notify(errorMessage(e), "error"),
  });
  const del = useMutation({
    mutationFn: (id: string) => adminApi.send("DELETE", `/categories/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "categories"] }); setToDelete(null); notify("Categoría eliminada."); },
    onError: (e) => { notify(errorMessage(e), "error"); setToDelete(null); },
  });

  return (
    <>
      <PageHeader title="Categorías" actions={<button className="btn-primario" onClick={() => setEditing({ isActive: true, sortOrder: (data?.length ?? 0) + 1 })}><Plus className="size-4" /> Nueva categoría</button>} />
      {editing && (
        <form className="tarjeta mb-6 grid gap-4 p-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(editing); }}>
          <Field label="Nombre" required value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
          <Field label="Slug (URL)" placeholder="se genera desde el nombre" value={editing.slug ?? ""} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} />
          <div className="sm:col-span-2"><Field label="Descripción" value={editing.description ?? ""} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
          <Field label="Orden" inputMode="numeric" value={String(editing.sortOrder ?? 0)} onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })} />
          <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold"><input type="checkbox" className="size-5 accent-rosa-600" checked={editing.isActive ?? true} onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })} /> Visible en la tienda</label>
          <div className="flex gap-2 sm:col-span-2"><LoadingButton type="submit" loading={save.isPending}>Guardar</LoadingButton><button type="button" className="btn-fantasma" onClick={() => setEditing(null)}>Cancelar</button></div>
        </form>
      )}
      {isLoading ? <Spinner /> : (
        <Table head={["Nombre", "Slug", "Productos", "Orden", "Estado", ""]} empty={!data?.length}>
          {data?.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3 font-semibold">{c.name}</td>
              <td className="px-4 py-3 text-cafe-500">/{c.slug}</td>
              <td className="px-4 py-3">{c._count.products}</td>
              <td className="px-4 py-3">{c.sortOrder}</td>
              <td className="px-4 py-3">{c.isActive ? "Visible" : <span className="text-cafe-400">Oculta</span>}</td>
              <td className="px-4 py-3 text-right whitespace-nowrap">
                <button className="btn-secundario btn-sm" onClick={() => setEditing(c)}>Editar</button>
                <button className="btn-fantasma btn-sm text-error" onClick={() => setToDelete(c)} disabled={c._count.products > 0} title={c._count.products ? "Tiene productos" : undefined}>Eliminar</button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      <ConfirmDialog open={!!toDelete} title={`¿Eliminar «${toDelete?.name}»?`} danger confirmLabel="Eliminar" loading={del.isPending} onConfirm={() => toDelete && del.mutate(toDelete.id)} onClose={() => setToDelete(null)} />
    </>
  );
}

// ───────── Inventario ─────────

interface InvRow { id: string; name: string; inventoryMode: "TRACKED" | "MADE_TO_ORDER"; stock: number; lowStockThreshold: number; status: string; isAvailable: boolean; priceCents: number; salePriceCents: number | null }
interface Movement {
  id: string; type: string; quantity: number; stockAfter: number; reason: string; createdAt: string; unitPriceCents: number | null;
  product: { name: string }; user: { firstName: string; lastName: string } | null; customer: { id: string; firstName: string; lastName: string } | null; order: { number: number } | null;
}
const priceOf = (p: InvRow) => p.salePriceCents ?? p.priceCents;

/** Buscador de clientes registrados para ligar la venta (opcional). */
function CustomerPicker({ value, onChange }: { value: Customer | null; onChange: (c: Customer | null) => void }) {
  const [q, setQ] = useState("");
  const { data } = useQuery({
    queryKey: ["admin", "customers", "picker", q],
    queryFn: () => adminApi.get<Paginated<Customer>>("/customers", { q: q || undefined, page: 1, pageSize: 6 }),
    enabled: !value && q.trim().length >= 2,
  });
  if (value) {
    return (
      <div>
        <p className="mb-1.5 text-sm font-semibold text-cafe-700">Cliente</p>
        <div className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-crema-300 bg-white px-3">
          <span className="text-sm"><strong>{value.firstName} {value.lastName}</strong>{value.phone && <span className="text-cafe-500"> · {value.phone}</span>}</span>
          <button type="button" className="text-sm font-semibold text-rosa-600 hover:underline" onClick={() => onChange(null)}>Cambiar</button>
        </div>
      </div>
    );
  }
  return (
    <div className="relative">
      <Field label="Cliente (opcional)" placeholder="Busca por nombre, correo o teléfono" value={q} onChange={(e) => setQ(e.target.value)} hint="Si está registrado, la compra aparece en su cuenta." />
      {q.trim().length >= 2 && data && (
        <ul className="absolute inset-x-0 top-[4.6rem] z-20 overflow-hidden rounded-xl border border-crema-300 bg-white shadow-[var(--shadow-elevada)]">
          {data.items.length ? data.items.map((c) => (
            <li key={c.id}>
              <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-rosa-50" onClick={() => { onChange(c); setQ(""); }}>
                <strong>{c.firstName} {c.lastName}</strong> <span className="text-cafe-500">{c.phone ?? c.email}</span>
              </button>
            </li>
          )) : <li className="px-3 py-2 text-sm text-cafe-500">Sin coincidencias. Puedes registrar la venta sin cliente.</li>}
        </ul>
      )}
    </div>
  );
}

/** Registrar una venta cerrada por WhatsApp: descuenta existencias y queda en el historial. */
function SaleForm({ items, initialProductId, onDone }: { items: InvRow[]; initialProductId?: string; onDone: () => void }) {
  const qc = useQueryClient();
  const notify = useToast();
  const sellable = items.filter((p) => p.status !== "ARCHIVED");
  const [lines, setLines] = useState<{ productId: string; quantity: string }[]>([{ productId: initialProductId ?? "", quantity: "1" }]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [note, setNote] = useState("");
  const byId = new Map(sellable.map((p) => [p.id, p]));
  const total = lines.reduce((s, l) => s + (byId.get(l.productId) ? priceOf(byId.get(l.productId)!) * (Number(l.quantity) || 0) : 0), 0);
  const ready = lines.length > 0 && lines.every((l) => l.productId && Number(l.quantity) >= 1);
  const m = useMutation({
    mutationFn: () => adminApi.send<{ totalCents: number }>("POST", "/sales", {
      items: lines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity) })),
      customerId: customer?.id ?? null,
      note: note.trim() || undefined,
    }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["admin"] }); notify(`Venta registrada por ${money(r.totalCents)}.`); onDone(); },
    onError: (e) => notify(errorMessage(e), "error"),
  });
  const set = (i: number, patch: Partial<{ productId: string; quantity: string }>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  return (
    <form className="tarjeta mb-6 p-5 sm:p-6" onSubmit={(e: FormEvent) => { e.preventDefault(); if (ready) m.mutate(); }}>
      <h2 className="text-xl">Registrar venta</h2>
      <p className="mt-1 text-sm text-cafe-500">Cuando cierres un pedido por WhatsApp, regístralo aquí: se descuentan las piezas y queda en el resumen de ventas.</p>
      <div className="mt-5 space-y-3">
        {lines.map((l, i) => {
          const p = byId.get(l.productId);
          const over = p?.inventoryMode === "TRACKED" && Number(l.quantity) > p.stock;
          return (
            <div key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_7rem_8rem_auto]">
              <Select label={i === 0 ? "Producto" : `Producto ${i + 1}`} value={l.productId} onChange={(e) => set(i, { productId: e.target.value })} required>
                <option value="">Elige un producto…</option>
                {sellable.map((o) => (
                  <option key={o.id} value={o.id} disabled={o.inventoryMode === "TRACKED" && o.stock === 0}>
                    {o.name} — {money(priceOf(o))}{o.inventoryMode === "TRACKED" ? ` (${o.stock} disp.)` : " (bajo pedido)"}
                  </option>
                ))}
              </Select>
              <Field label="Piezas" inputMode="numeric" value={l.quantity} onChange={(e) => set(i, { quantity: e.target.value.replace(/\D/g, "") })} error={over ? `Solo hay ${p!.stock}` : undefined} />
              <p className="pb-3 text-right text-sm font-semibold tabular-nums">{p ? money(priceOf(p) * (Number(l.quantity) || 0)) : "—"}</p>
              <button type="button" className="btn-fantasma btn-sm mb-1.5" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label={`Quitar producto ${i + 1}`}>Quitar</button>
            </div>
          );
        })}
        <button type="button" className="btn-secundario btn-sm" onClick={() => setLines([...lines, { productId: "", quantity: "1" }])}><Plus className="size-4" /> Otro producto</button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <CustomerPicker value={customer} onChange={setCustomer} />
        <Field label="Nota (opcional)" placeholder="Ej. Pedido de Ana, entrega el viernes" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-crema-200 pt-4">
        <p className="text-lg">Total: <strong className="tabular-nums">{money(total)}</strong></p>
        <div className="flex gap-2">
          <button type="button" className="btn-fantasma" onClick={onDone}>Cancelar</button>
          <LoadingButton type="submit" loading={m.isPending} disabled={!ready}>Registrar venta</LoadingButton>
        </div>
      </div>
    </form>
  );
}

export function AdminInventory() {
  const qc = useQueryClient();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const { data: items, isLoading } = useQuery({ queryKey: ["admin", "inventory"], queryFn: () => adminApi.get<{ items: InvRow[] }>("/inventory").then((r) => r.items) });
  const { data: moves } = useQuery({ queryKey: ["admin", "movements"], queryFn: () => adminApi.get<{ items: Movement[] }>("/inventory/movements").then((r) => r.items) });
  const [adjust, setAdjust] = useState<{ product: InvRow; type: "IN" | "OUT" | "ADJUSTMENT"; quantity: string; reason: string } | null>(null);
  const [sale, setSale] = useState<{ productId?: string } | null>(params.get("venta") ? {} : null);
  const m = useMutation({
    mutationFn: () => adminApi.send("POST", `/inventory/${adjust!.product.id}/adjust`, { type: adjust!.type, quantity: Number(adjust!.quantity), reason: adjust!.reason }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); setAdjust(null); notify("Inventario actualizado."); },
    onError: (e) => notify(errorMessage(e), "error"),
  });
  const closeSale = () => { setSale(null); if (params.get("venta")) setParams({}); };
  const tracked = items?.filter((i) => i.inventoryMode === "TRACKED") ?? [];
  const onDemand = items?.filter((i) => i.inventoryMode !== "TRACKED") ?? [];

  return (
    <>
      <PageHeader
        title="Inventario y ventas"
        subtitle="Existencias de cada vela. Registra aquí lo que vendes por WhatsApp y lo que produces."
        actions={!sale && <button className="btn-primario" onClick={() => { setAdjust(null); setSale({}); }}><ShoppingBag className="size-4" /> Registrar venta</button>}
      />
      {sale && items && <SaleForm key={sale.productId ?? "nueva"} items={items} initialProductId={sale.productId} onDone={closeSale} />}
      {adjust && (
        <form className="tarjeta mb-6 grid gap-4 p-5 sm:grid-cols-4" onSubmit={(e: FormEvent) => { e.preventDefault(); m.mutate(); }}>
          <p className="font-display text-lg sm:col-span-4">{adjust.product.name} · existencias actuales: {adjust.product.stock}</p>
          <Select label="Movimiento" value={adjust.type} onChange={(e) => setAdjust({ ...adjust, type: e.target.value as "IN" })}>
            <option value="IN">Entrada: producción o compra (+)</option>
            <option value="OUT">Salida: merma, regalo o muestra (−)</option>
            <option value="ADJUSTMENT">Ajuste por conteo (±)</option>
          </Select>
          <Field label="Cantidad" inputMode="numeric" required value={adjust.quantity} onChange={(e) => setAdjust({ ...adjust, quantity: e.target.value })} hint={adjust.type === "ADJUSTMENT" ? "Usa negativo para restar." : undefined} />
          <div className="sm:col-span-2"><Field label="Motivo" required value={adjust.reason} onChange={(e) => setAdjust({ ...adjust, reason: e.target.value })} placeholder="Producción del día, pieza dañada…" /></div>
          <p className="text-xs text-cafe-500 sm:col-span-4">Para ventas usa «Registrar venta»: así cuentan en el resumen y en la cuenta del cliente.</p>
          <div className="flex gap-2 sm:col-span-4"><LoadingButton type="submit" loading={m.isPending}>Guardar movimiento</LoadingButton><button type="button" className="btn-fantasma" onClick={() => setAdjust(null)}>Cancelar</button></div>
        </form>
      )}
      {isLoading ? <Spinner /> : (
        <Table head={["Producto", "Precio", "Existencias", "Mínimo", "Estado", ""]} empty={!tracked.length}>
          {tracked.map((p) => (
            <tr key={p.id}>
              <td className="px-4 py-3 font-semibold"><Link to={`/admin/productos/${p.id}`} className="hover:text-rosa-600">{p.name}</Link></td>
              <td className="px-4 py-3 tabular-nums">{money(priceOf(p))}</td>
              <td className={`px-4 py-3 font-bold tabular-nums ${p.stock <= p.lowStockThreshold ? "text-aviso" : ""}`}>{p.stock}{p.stock === 0 && <span className="ml-1 text-xs text-error">Agotado</span>}</td>
              <td className="px-4 py-3 tabular-nums">{p.lowStockThreshold}</td>
              <td className="px-4 py-3 text-cafe-500">{p.status === "PUBLISHED" ? "Publicado" : p.status === "DRAFT" ? "Borrador" : p.status}</td>
              <td className="px-4 py-3 text-right whitespace-nowrap">
                <button className="btn-secundario btn-sm" disabled={p.stock === 0} onClick={() => { setAdjust(null); setSale({ productId: p.id }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Vender</button>{" "}
                <button className="btn-fantasma btn-sm" onClick={() => { setSale(null); setAdjust({ product: p, type: "IN", quantity: "", reason: "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Entrada / ajuste</button>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {onDemand.length > 0 && <p className="mt-3 text-sm text-cafe-500">Bajo pedido (sin existencias): {onDemand.map((p) => p.name).join(", ")}.</p>}
      <h2 className="mt-8 mb-3 text-xl">Movimientos recientes</h2>
      <Table head={["Fecha", "Producto", "Tipo", "Cantidad", "Quedan", "Cliente", "Importe", "Nota", "Registró"]} empty={!moves?.length}>
        {moves?.map((mv) => (
          <tr key={mv.id}>
            <td className="px-4 py-2 text-cafe-500">{shortDateTime(mv.createdAt)}</td>
            <td className="px-4 py-2">{mv.product.name}</td>
            <td className="px-4 py-2">{mv.type === "SALE" ? <span className="rounded-full bg-rosa-100 px-2 py-0.5 text-xs font-bold text-rosa-700">Venta</span> : MOVE_LABEL[mv.type] ?? mv.type}</td>
            <td className={`px-4 py-2 font-bold ${mv.quantity < 0 ? "text-error" : "text-exito"}`}>{mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity}</td>
            <td className="px-4 py-2 tabular-nums">{mv.stockAfter}</td>
            <td className="px-4 py-2">{mv.customer ? <Link to={`/admin/clientes/${mv.customer.id}`} className="text-rosa-600 hover:underline">{mv.customer.firstName} {mv.customer.lastName}</Link> : "—"}</td>
            <td className="px-4 py-2 tabular-nums">{mv.type === "SALE" && mv.unitPriceCents != null ? money(mv.unitPriceCents * -mv.quantity) : "—"}</td>
            <td className="px-4 py-2">{mv.reason}</td>
            <td className="px-4 py-2 text-cafe-500">{mv.user ? `${mv.user.firstName}` : mv.order ? "Sistema (pedido)" : "Sistema"}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}

// ───────── Clientes ─────────

interface Customer {
  id: string; firstName: string; lastName: string; email: string; phone: string | null; isActive: boolean; emailVerifiedAt: string | null; createdAt: string; lastLoginAt: string | null;
  _count: { orders: number; purchases: number; favorites: number };
}
interface Purchase { id: string; quantity: number; unitPriceCents: number; totalCents: number; note: string; createdAt: string; product: { id: string; name: string; slug: string; image: string | null } }

export function AdminCustomers() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const page = Number(params.get("pagina") ?? 1);
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["admin", "customers", params.toString()], queryFn: () => adminApi.get<Paginated<Customer>>("/customers", { q: params.get("q") ?? undefined, page }) });
  return (
    <>
      <PageHeader title="Clientes" subtitle="Personas con cuenta en la tienda. Liga sus compras al registrar una venta para ver su historial." />
      <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); setParams(q ? { q } : {}); }}>
        <input aria-label="Buscar clientes" className="campo max-w-xs" placeholder="Nombre, correo o teléfono" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-secundario">Buscar</button>
      </form>
      {isLoading ? <Spinner /> : isError || !data ? <ErrorState message="No pudimos cargar los clientes." onRetry={refetch} /> : (
        <>
          <Table head={["Cliente", "WhatsApp", "Correo", "Compras", "Favoritos", "Alta", "Último acceso", "Estado"]} empty={!data.items.length}>
            {data.items.map((c) => (
              <tr key={c.id} className="hover:bg-crema-50">
                <td className="px-4 py-3"><Link to={`/admin/clientes/${c.id}`} className="font-semibold text-rosa-600 hover:underline">{c.firstName} {c.lastName}</Link></td>
                <td className="px-4 py-3 whitespace-nowrap">{c.phone ? <a href={whatsappUrl(c.phone)} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-exito hover:underline"><MessageCircle className="size-3.5" />{c.phone}</a> : <span className="text-cafe-400">—</span>}</td>
                <td className="px-4 py-3">{c.email}</td>
                <td className="px-4 py-3 tabular-nums">{c._count.purchases}</td>
                <td className="px-4 py-3 tabular-nums">{c._count.favorites}</td>
                <td className="px-4 py-3 text-cafe-500">{shortDate(c.createdAt)}</td>
                <td className="px-4 py-3 text-cafe-500">{c.lastLoginAt ? shortDate(c.lastLoginAt) : "—"}</td>
                <td className="px-4 py-3">{c.isActive ? "Activa" : <span className="font-semibold text-error">Desactivada</span>}</td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={(p) => setParams({ ...Object.fromEntries(params), pagina: String(p) })} />
        </>
      )}
    </>
  );
}

/** Enlace de un solo uso para que el cliente cree nueva contraseña; se comparte por WhatsApp. */
function PasswordLink({ c }: { c: Customer }) {
  const notify = useToast();
  const [link, setLink] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => adminApi.send<{ url: string }>("POST", `/customers/${c.id}/password-link`),
    onSuccess: (r) => setLink(r.url),
    onError: (e) => notify(errorMessage(e), "error"),
  });
  const text = `Hola ${c.firstName}, aquí está tu enlace para crear una nueva contraseña en Auroma Candles (vale 24 horas y solo se puede usar una vez):\n${link}`;
  return (
    <section className="tarjeta p-5 text-sm">
      <h2 className="mb-1 text-lg">Acceso a su cuenta</h2>
      <p className="text-cafe-500">Si olvidó su contraseña, genera un enlace y envíaselo por WhatsApp. Solo sirve una vez y vence en 24 horas.</p>
      {link ? (
        <div className="mt-3 space-y-2">
          <input readOnly value={link} aria-label="Enlace para nueva contraseña" className="campo text-xs" onFocus={(e) => e.currentTarget.select()} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secundario btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(link); notify("Enlace copiado."); } catch { notify("Selecciona el enlace y cópialo.", "info"); } }}><Copy className="size-4" /> Copiar</button>
            {c.phone && <a className="btn-primario btn-sm" href={whatsappLink(c.phone, text)} target="_blank" rel="noreferrer noopener"><MessageCircle className="size-4" /> Enviar por WhatsApp</a>}
          </div>
        </div>
      ) : (
        <LoadingButton className="btn-secundario btn-sm mt-3" loading={m.isPending} disabled={!c.isActive} onClick={() => m.mutate()}>Generar enlace para nueva contraseña</LoadingButton>
      )}
    </section>
  );
}

export function AdminCustomerDetail() {
  const { id = "" } = useParams();
  const qc = useQueryClient();
  const notify = useToast();
  const [confirm, setConfirm] = useState(false);
  const { data: c, isLoading } = useQuery({
    queryKey: ["admin", "customer", id],
    queryFn: () => adminApi.get<{ customer: Customer & {
      addresses: { id: string; label: string; street: string; city: string }[];
      favorites: { id: string; name: string; slug: string }[];
      purchases: Purchase[];
      purchasesTotalCents: number;
      orders: { id: string; number: string; totalCents: number; status: OrderStatus; paymentStatus: PaymentStatus; createdAt: string }[];
    } }>(`/customers/${id}`).then((r) => r.customer),
  });
  const toggle = useMutation({
    mutationFn: () => adminApi.send("PATCH", `/customers/${id}/active`, { isActive: !c!.isActive }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "customer", id] }); setConfirm(false); notify("Cuenta actualizada."); },
    onError: (e) => notify(errorMessage(e), "error"),
  });
  if (isLoading || !c) return <Spinner />;
  return (
    <>
      <PageHeader title={`${c.firstName} ${c.lastName}`} subtitle={`Cliente desde ${shortDate(c.createdAt)}${c.lastLoginAt ? ` · último acceso ${shortDate(c.lastLoginAt)}` : ""}`} actions={<>
        <Link to="/admin/clientes" className="btn-fantasma">Volver</Link>
        {c.phone && <a href={whatsappUrl(c.phone)} target="_blank" rel="noreferrer noopener" className="btn-secundario"><MessageCircle className="size-4" /> WhatsApp</a>}
        <button className={c.isActive ? "btn-fantasma text-error" : "btn-secundario"} onClick={() => setConfirm(true)}>{c.isActive ? "Desactivar cuenta" : "Reactivar cuenta"}</button>
      </>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <div className="space-y-6">
          <section className="tarjeta p-5 text-sm">
            <h2 className="mb-2 text-lg">Contacto</h2>
            <p>{c.phone ? <a href={whatsappUrl(c.phone)} target="_blank" rel="noreferrer noopener" className="font-semibold text-exito hover:underline">WhatsApp {c.phone}</a> : <span className="text-cafe-500">Sin teléfono registrado</span>}</p>
            <p className="mt-1"><a href={`mailto:${c.email}`} className="text-rosa-600 hover:underline">{c.email}</a></p>
            <h3 className="mt-4 mb-1 font-sans font-bold">Direcciones</h3>
            {c.addresses.length ? c.addresses.map((a) => <p key={a.id}>{a.label}: {a.street}, {a.city}</p>) : <p className="text-cafe-500">Ninguna</p>}
            <h3 className="mt-4 mb-1 font-sans font-bold">Favoritos</h3>
            {c.favorites.length ? <p>{c.favorites.map((f) => f.name).join(", ")}</p> : <p className="text-cafe-500">Ninguno</p>}
          </section>
          <PasswordLink c={c} />
        </div>
        <section>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 className="text-lg">Compras registradas</h2>
            <p className="text-sm text-cafe-500">Total: <strong className="text-cafe-900">{money(c.purchasesTotalCents)}</strong></p>
          </div>
          <Table head={["Fecha", "Producto", "Piezas", "Importe", "Nota"]} empty={!c.purchases.length}>
            {c.purchases.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 text-cafe-500">{shortDate(p.createdAt)}</td>
                <td className="px-4 py-3 font-semibold">{p.product.name}</td>
                <td className="px-4 py-3 tabular-nums">{p.quantity}</td>
                <td className="px-4 py-3 tabular-nums">{money(p.totalCents)}</td>
                <td className="px-4 py-3 text-cafe-500">{p.note}</td>
              </tr>
            ))}
          </Table>
          {!c.purchases.length && <p className="mt-2 text-sm text-cafe-500">Al registrar una venta en <Link to="/admin/inventario?venta=1" className="font-semibold text-rosa-600 hover:underline">Inventario y ventas</Link>, elige a esta clienta para que aparezca aquí y en su cuenta.</p>}
          {c.orders.length > 0 && (
            <>
              <h2 className="mt-8 mb-3 text-lg">Pedidos en línea</h2>
              <Table head={["Pedido", "Fecha", "Estado", "Pago", "Total"]}>
                {c.orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3"><Link to={`/admin/pedidos/${o.id}`} className="font-bold text-rosa-600 hover:underline">{o.number}</Link></td>
                    <td className="px-4 py-3">{shortDate(o.createdAt)}</td>
                    <td className="px-4 py-3"><OrderStatusBadge status={o.status} /></td>
                    <td className="px-4 py-3"><PaymentStatusBadge status={o.paymentStatus} /></td>
                    <td className="px-4 py-3 font-semibold">{money(o.totalCents)}</td>
                  </tr>
                ))}
              </Table>
            </>
          )}
        </section>
      </div>
      <ConfirmDialog open={confirm} title={c.isActive ? "¿Desactivar esta cuenta?" : "¿Reactivar esta cuenta?"} danger={c.isActive} loading={toggle.isPending} onConfirm={() => toggle.mutate()} onClose={() => setConfirm(false)}>
        {c.isActive ? "La persona no podrá iniciar sesión y se cerrarán sus sesiones abiertas. Su historial se conserva." : undefined}
      </ConfirmDialog>
    </>
  );
}

// ───────── Pagos y reembolsos ─────────

interface PaymentRow { id: string; orderId: string; orderNumber: string; customer: string; amountCents: number; refundedCents: number; currency: string; status: PaymentStatus; stripeRef: string; createdAt: string; refunds: { id: string; amountCents: number; status: string; reason: string | null; createdAt: string }[] }

export function AdminPayments() {
  const qc = useQueryClient();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get("estado") ?? "";
  const page = Number(params.get("pagina") ?? 1);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "payments", params.toString()], queryFn: () => adminApi.get<Paginated<PaymentRow>>("/payments", { status: status || undefined, page }) });
  const [refund, setRefund] = useState<{ p: PaymentRow; amount: string; reason: string } | null>(null);
  const [confirmRefund, setConfirmRefund] = useState(false);
  const m = useMutation({
    mutationFn: () => {
      const cents = parseMoney(refund!.amount);
      if (!cents) throw new ApiError(400, "Indica un monto válido.");
      return adminApi.send("POST", `/payments/${refund!.p.id}/refunds`, { amountCents: cents, reason: refund!.reason || undefined, confirm: true });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin"] }); setRefund(null); setConfirmRefund(false); notify("Reembolso solicitado a Stripe."); },
    onError: (e) => { notify(errorMessage(e), "error"); setConfirmRefund(false); },
  });

  return (
    <>
      <PageHeader title="Pagos" subtitle="Pagos procesados por Stripe. Nunca se muestran datos de tarjetas." />
      <select aria-label="Filtrar por estado" className="campo mb-4 w-auto" value={status} onChange={(e) => setParams(e.target.value ? { estado: e.target.value } : {})}>
        <option value="">Todos</option>
        {Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {refund && (
        <form className="tarjeta mb-6 grid gap-4 p-5 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); setConfirmRefund(true); }}>
          <p className="font-display text-lg sm:col-span-3">Reembolso del pedido {refund.p.orderNumber} · disponible {money(refund.p.amountCents - refund.p.refundedCents)}</p>
          <Field label="Monto (MXN)" inputMode="decimal" required value={refund.amount} onChange={(e) => setRefund({ ...refund, amount: e.target.value })} />
          <div className="sm:col-span-2"><Field label="Motivo" value={refund.reason} onChange={(e) => setRefund({ ...refund, reason: e.target.value })} /></div>
          <p className="text-xs text-cafe-500 sm:col-span-3">El reembolso no devuelve existencias al inventario.</p>
          <div className="flex gap-2 sm:col-span-3"><button className="btn-peligro">Reembolsar</button><button type="button" className="btn-fantasma" onClick={() => setRefund(null)}>Cancelar</button></div>
        </form>
      )}
      {isLoading ? <Spinner /> : (
        <>
          <Table head={["Fecha", "Pedido", "Cliente", "Importe", "Estado", "Referencia Stripe", ""]} empty={!data?.items.length}>
            {data?.items.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 text-cafe-500">{shortDateTime(p.createdAt)}</td>
                <td className="px-4 py-3"><Link to={`/admin/pedidos/${p.orderId}`} className="font-bold text-rosa-600 hover:underline">{p.orderNumber}</Link></td>
                <td className="px-4 py-3">{p.customer}</td>
                <td className="px-4 py-3 font-semibold">{money(p.amountCents)} <span className="text-xs text-cafe-400 uppercase">{p.currency}</span>{p.refundedCents > 0 && <p className="text-xs font-normal">Reembolsado {money(p.refundedCents)}</p>}</td>
                <td className="px-4 py-3"><PaymentStatusBadge status={p.status} /></td>
                <td className="px-4 py-3 font-mono text-xs text-cafe-500">{p.stripeRef}</td>
                <td className="px-4 py-3 text-right">{["PAID", "PARTIALLY_REFUNDED"].includes(p.status) && <button className="btn-secundario btn-sm" onClick={() => setRefund({ p, amount: ((p.amountCents - p.refundedCents) / 100).toFixed(2), reason: "" })}>Reembolsar</button>}</td>
              </tr>
            ))}
          </Table>
          {data && <Pagination page={data.page} totalPages={data.totalPages} onChange={(pg) => setParams({ ...Object.fromEntries(params), pagina: String(pg) })} />}
        </>
      )}
      <ConfirmDialog open={confirmRefund} title="Confirmar reembolso" danger confirmLabel="Sí, reembolsar" loading={m.isPending} onConfirm={() => m.mutate()} onClose={() => setConfirmRefund(false)}>
        Se reembolsarán {refund ? money(parseMoney(refund.amount) ?? 0) : ""} a la tarjeta del cliente mediante Stripe. Esta operación no se puede deshacer.
      </ConfirmDialog>
    </>
  );
}

// ───────── Cupones ─────────

interface Coupon { id: string; code: string; description: string | null; type: "PERCENT" | "FIXED"; value: number; minSubtotalCents: number | null; startsAt: string | null; endsAt: string | null; maxUses: number | null; maxUsesPerUser: number | null; usedCount: number; isActive: boolean }
const toLocalInput = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");

export function AdminCoupons() {
  const qc = useQueryClient();
  const notify = useToast();
  const { data, isLoading } = useQuery({ queryKey: ["admin", "coupons"], queryFn: () => adminApi.get<{ items: Coupon[] }>("/coupons").then((r) => r.items) });
  const empty = { code: "", description: "", type: "PERCENT" as const, value: "", minSubtotal: "", startsAt: "", endsAt: "", maxUses: "", maxUsesPerUser: "", isActive: true };
  const [form, setForm] = useState<(typeof empty & { id?: string }) | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const save = useMutation({
    mutationFn: () => {
      const f = form!;
      const body = {
        code: f.code, description: f.description || null, type: f.type,
        value: f.type === "PERCENT" ? Number(f.value) : parseMoney(f.value) ?? 0,
        minSubtotalCents: f.minSubtotal ? parseMoney(f.minSubtotal) : null,
        startsAt: f.startsAt ? new Date(f.startsAt).toISOString() : null, endsAt: f.endsAt ? new Date(f.endsAt).toISOString() : null,
        maxUses: f.maxUses ? Number(f.maxUses) : null, maxUsesPerUser: f.maxUsesPerUser ? Number(f.maxUsesPerUser) : null, isActive: f.isActive,
      };
      return f.id ? adminApi.send("PUT", `/coupons/${f.id}`, body) : adminApi.send("POST", "/coupons", body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "coupons"] }); setForm(null); setErrors({}); notify("Cupón guardado."); },
    onError: (e) => { setErrors(e instanceof ApiError ? e.fieldErrors : {}); notify(errorMessage(e), "error"); },
  });
  const edit = (c: Coupon) => setForm({
    id: c.id, code: c.code, description: c.description ?? "", type: c.type as "PERCENT", value: c.type === "PERCENT" ? String(c.value) : (c.value / 100).toFixed(2),
    minSubtotal: c.minSubtotalCents ? (c.minSubtotalCents / 100).toFixed(2) : "", startsAt: toLocalInput(c.startsAt), endsAt: toLocalInput(c.endsAt),
    maxUses: c.maxUses ? String(c.maxUses) : "", maxUsesPerUser: c.maxUsesPerUser ? String(c.maxUsesPerUser) : "", isActive: c.isActive,
  });

  return (
    <>
      <PageHeader title="Cupones" subtitle="Descuentos validados siempre en el servidor." actions={<button className="btn-primario" onClick={() => setForm(empty)}><Plus className="size-4" /> Nuevo cupón</button>} />
      {form && (
        <form className="tarjeta mb-6 grid gap-4 p-5 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Field label="Código" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} error={errors.code?.[0]} />
          <Select label="Tipo" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as "PERCENT" })}>
            <option value="PERCENT">Porcentaje</option>
            <option value="FIXED">Importe fijo (MXN)</option>
          </Select>
          <Field label={form.type === "PERCENT" ? "Porcentaje (%)" : "Importe ($)"} inputMode="decimal" required value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} error={errors.value?.[0]} />
          <div className="sm:col-span-3"><Field label="Descripción interna" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <Field label="Compra mínima ($)" inputMode="decimal" value={form.minSubtotal} onChange={(e) => setForm({ ...form, minSubtotal: e.target.value })} />
          <Field label="Inicio" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} />
          <Field label="Vencimiento" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} />
          <Field label="Usos máximos" inputMode="numeric" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} />
          <Field label="Usos por cliente" inputMode="numeric" value={form.maxUsesPerUser} onChange={(e) => setForm({ ...form, maxUsesPerUser: e.target.value })} />
          <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold"><input type="checkbox" className="size-5 accent-rosa-600" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Activo</label>
          {save.error && <div className="sm:col-span-3"><Alert kind="error">{(save.error as Error).message}</Alert></div>}
          <div className="flex gap-2 sm:col-span-3"><LoadingButton type="submit" loading={save.isPending}>Guardar</LoadingButton><button type="button" className="btn-fantasma" onClick={() => setForm(null)}>Cancelar</button></div>
        </form>
      )}
      {isLoading ? <Spinner /> : (
        <Table head={["Código", "Descuento", "Vigencia", "Usos", "Estado", ""]} empty={!data?.length}>
          {data?.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-3 font-mono font-bold">{c.code}</td>
              <td className="px-4 py-3">{c.type === "PERCENT" ? `${c.value}%` : money(c.value)}{c.minSubtotalCents ? <p className="text-xs text-cafe-400">Mínimo {money(c.minSubtotalCents)}</p> : null}</td>
              <td className="px-4 py-3 text-xs">{c.startsAt ? shortDate(c.startsAt) : "Inmediata"} – {c.endsAt ? shortDate(c.endsAt) : "Sin vencimiento"}</td>
              <td className="px-4 py-3">{c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ""}</td>
              <td className="px-4 py-3">{c.isActive ? "Activo" : <span className="text-cafe-400">Inactivo</span>}</td>
              <td className="px-4 py-3 text-right"><button className="btn-secundario btn-sm" onClick={() => edit(c)}>Editar</button></td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
