import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ErrorState, Spinner } from "../../components/ui";
import { PageHeader, Table } from "../../layouts/AdminLayout";
import { money, shortDateTime } from "../../lib/format";
import { adminApi } from "../../services/api";

interface Dashboard {
  salesToday: { cents: number; pieces: number };
  salesMonth: { cents: number; pieces: number };
  published: number; drafts: number; piecesInStock: number; stockValueCents: number;
  customers: number; newCustomers: number;
  lowStock: { id: string; name: string; stock: number; lowStockThreshold: number }[];
  topProducts: { productId: string; name: string; quantity: number }[];
  salesSeries: { date: string; cents: number }[];
  recentMovements: { id: string; type: string; quantity: number; stockAfter: number; reason: string; createdAt: string; product: string; totalCents: number | null; customer: { id: string; name: string } | null; by: string | null }[];
}

export const MOVE_LABEL: Record<string, string> = { IN: "Entrada", OUT: "Salida", ADJUSTMENT: "Ajuste", RESERVATION: "Apartado", RELEASE: "Liberado", SALE: "Venta" };

function Stat({ label, value, hint, to }: { label: string; value: string | number; hint?: string; to?: string }) {
  const body = (
    <>
      <p className="text-sm font-semibold text-cafe-500">{label}</p>
      <p className="mt-2 font-display text-3xl text-cafe-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-cafe-400">{hint}</p>}
    </>
  );
  return to ? <Link to={to} className="tarjeta block p-5 transition hover:bg-rosa-50">{body}</Link> : <div className="tarjeta p-5">{body}</div>;
}

const dayLabel = (d: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

/** Barras de una sola serie (ventas registradas por día), con tooltip por barra y tabla accesible. */
function SalesChart({ series }: { series: Dashboard["salesSeries"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...series.map((s) => s.cents), 1);
  const total = series.reduce((s, x) => s + x.cents, 0);
  return (
    <figure className="tarjeta p-5">
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-display text-lg text-cafe-900">Ventas registradas · últimos 14 días</span>
        <span className="text-sm text-cafe-500">Total {money(total)}</span>
      </figcaption>
      {total === 0 ? (
        <p className="py-10 text-center text-sm text-cafe-500">Aún no hay ventas registradas en este periodo. Regístralas en <Link to="/admin/inventario" className="font-semibold text-rosa-600 hover:underline">Inventario y ventas</Link> cuando cierres un pedido por WhatsApp.</p>
      ) : (
        <div className="relative">
          <div className="flex h-44 items-end gap-[2px] border-b border-crema-300" aria-hidden="true">
            {series.map((s, i) => (
              <div key={s.date} className="flex h-full flex-1 items-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <div className={`w-full rounded-t-[4px] transition-colors ${hover === i ? "bg-rosa-700" : "bg-rosa-600"}`} style={{ height: `${s.cents ? Math.max(2, (s.cents / max) * 100) : 0}%` }} />
              </div>
            ))}
          </div>
          {hover !== null && (
            <div className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-lg bg-cafe-900 px-3 py-1.5 text-xs whitespace-nowrap text-crema-50 shadow-lg" style={{ left: `${((hover + 0.5) / series.length) * 100}%` }}>
              {dayLabel(series[hover].date)} · <strong>{money(series[hover].cents)}</strong>
            </div>
          )}
          <div className="mt-2 flex justify-between text-[11px] text-cafe-400" aria-hidden="true">
            <span>{dayLabel(series[0].date)}</span>
            <span>{dayLabel(series[series.length - 1].date)}</span>
          </div>
        </div>
      )}
      <details className="mt-3 text-xs text-cafe-500">
        <summary className="cursor-pointer font-semibold">Ver como tabla</summary>
        <table className="mt-2 w-full">
          <tbody>{series.map((s) => <tr key={s.date}><td className="py-0.5">{dayLabel(s.date)}</td><td className="text-right">{money(s.cents)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

export default function AdminDashboard() {
  const { data: d, isLoading, isError, refetch } = useQuery({ queryKey: ["admin", "dashboard"], queryFn: () => adminApi.get<Dashboard>("/dashboard"), refetchInterval: 60_000 });
  if (isLoading) return <Spinner />;
  if (isError || !d) return <ErrorState message="No pudimos cargar el resumen." onRetry={refetch} />;

  return (
    <>
      <PageHeader
        title="Resumen"
        subtitle="Ventas que registras desde el panel, inventario y clientes. Los pedidos se acuerdan por WhatsApp."
        actions={<Link to="/admin/inventario?venta=1" className="btn-primario"><ShoppingBag className="size-4" /> Registrar venta</Link>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Ventas de hoy" value={money(d.salesToday.cents)} hint={`${d.salesToday.pieces} pieza(s)`} />
        <Stat label="Ventas del mes" value={money(d.salesMonth.cents)} hint={`${d.salesMonth.pieces} pieza(s)`} />
        <Stat label="Piezas en existencia" value={d.piecesInStock} hint={`Valor a precio de venta: ${money(d.stockValueCents)}`} to="/admin/inventario" />
        <Stat label="Clientes registrados" value={d.customers} hint={`${d.newCustomers} nuevo(s) este mes`} to="/admin/clientes" />
        <Stat label="Productos publicados" value={d.published} hint={d.drafts ? `${d.drafts} en borrador` : "Visibles en la tienda"} to="/admin/productos" />
        <Stat label="Inventario bajo" value={d.lowStock.length} hint={d.lowStock.length ? "Revisa y registra producción" : "Todo en orden"} to="/admin/inventario" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <SalesChart series={d.salesSeries} />
        <div className="tarjeta p-5">
          <h2 className="mb-3 text-lg">Más vendidas del mes</h2>
          {d.topProducts.length ? (
            <ol className="space-y-2 text-sm">
              {d.topProducts.map((p, i) => (
                <li key={p.productId} className="flex items-center gap-3">
                  <span className="grid size-6 place-items-center rounded-full bg-rosa-100 text-xs font-bold text-rosa-700">{i + 1}</span>
                  <span className="flex-1">{p.name}</span>
                  <span className="font-semibold">{p.quantity} pzs</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-cafe-500">Sin ventas registradas este mes.</p>}
          {d.lowStock.length > 0 && (
            <>
              <h2 className="mt-6 mb-3 flex items-center gap-2 text-lg"><AlertTriangle className="size-4 text-aviso" /> Inventario bajo</h2>
              <ul className="space-y-1.5 text-sm">
                {d.lowStock.map((p) => <li key={p.id} className="flex justify-between"><span>{p.name}</span><span className={`font-bold ${p.stock === 0 ? "text-error" : "text-aviso"}`}>{p.stock === 0 ? "Agotado" : `${p.stock} / mín. ${p.lowStockThreshold}`}</span></li>)}
              </ul>
            </>
          )}
        </div>
      </div>

      <h2 className="mt-8 mb-3 text-xl">Últimos movimientos</h2>
      <Table head={["Fecha", "Producto", "Tipo", "Cantidad", "Cliente", "Importe", "Nota"]} empty={!d.recentMovements.length}>
        {d.recentMovements.map((m) => (
          <tr key={m.id} className="hover:bg-crema-50">
            <td className="px-4 py-3 text-cafe-500">{shortDateTime(m.createdAt)}</td>
            <td className="px-4 py-3 font-semibold">{m.product}</td>
            <td className="px-4 py-3">{MOVE_LABEL[m.type] ?? m.type}</td>
            <td className={`px-4 py-3 font-bold ${m.quantity < 0 ? "text-error" : "text-exito"}`}>{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
            <td className="px-4 py-3">{m.customer ? <Link className="text-rosa-600 hover:underline" to={`/admin/clientes/${m.customer.id}`}>{m.customer.name}</Link> : "—"}</td>
            <td className="px-4 py-3">{m.totalCents != null ? money(m.totalCents) : "—"}</td>
            <td className="px-4 py-3 text-cafe-500">{m.reason}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
