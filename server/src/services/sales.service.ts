/**
 * Ventas por WhatsApp: los pedidos se acuerdan por WhatsApp y la administración los registra aquí.
 * Cada venta descuenta existencias (sin dejarlas en negativo), guarda el precio del momento,
 * puede ligarse a un cliente registrado y queda en el historial de movimientos y de auditoría.
 */
import type { Prisma } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "../config/prisma.js";
import { badRequest, notFound } from "../utils/errors.js";
import type * as V from "../validators/admin.validators.js";
import { audit } from "./audit.service.js";
import { storeLocalToUtc, storeToday } from "./settings.service.js";

const effectivePrice = (p: { priceCents: number; salePriceCents: number | null }) => p.salePriceCents ?? p.priceCents;

export async function recordSale(adminId: string, input: z.infer<typeof V.saleSchema>) {
  if (input.customerId) {
    const c = await prisma.user.findFirst({ where: { id: input.customerId, role: "CUSTOMER" }, select: { id: true } });
    if (!c) throw notFound("Cliente no encontrado.");
  }
  // Unifica renglones repetidos del mismo producto.
  const lines = new Map<string, number>();
  for (const it of input.items) lines.set(it.productId, (lines.get(it.productId) ?? 0) + it.quantity);

  const reason = input.note?.trim() || "Venta por WhatsApp";
  return prisma.$transaction(async (tx) => {
    const movements = [];
    let totalCents = 0;
    for (const [productId, quantity] of lines) {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) throw notFound("Producto no encontrado.");
      const unitPriceCents = effectivePrice(product);
      let stockAfter = product.stock;
      if (product.inventoryMode === "TRACKED") {
        // Descuento condicional: si otra venta tomó las últimas piezas, esta falla en lugar de quedar en negativo.
        const { count } = await tx.product.updateMany({ where: { id: productId, stock: { gte: quantity } }, data: { stock: { decrement: quantity }, soldCount: { increment: quantity } } });
        if (count === 0) throw badRequest(`No hay suficientes piezas de «${product.name}» (quedan ${product.stock}).`);
        stockAfter = product.stock - quantity;
      } else {
        await tx.product.update({ where: { id: productId }, data: { soldCount: { increment: quantity } } });
      }
      movements.push(
        await tx.inventoryMovement.create({
          data: { productId, type: "SALE", quantity: -quantity, stockAfter, reason, userId: adminId, customerId: input.customerId ?? null, unitPriceCents },
        }),
      );
      totalCents += unitPriceCents * quantity;
    }
    await audit({ userId: adminId, action: "sale.record", entity: "InventoryMovement", entityId: movements[0]?.id, details: { items: [...lines].map(([productId, quantity]) => ({ productId, quantity })), customerId: input.customerId ?? null, totalCents } }, tx);
    return { totalCents, movements };
  });
}

const saleSelect = {
  id: true, quantity: true, unitPriceCents: true, reason: true, createdAt: true,
  product: { select: { id: true, name: true, slug: true, images: { orderBy: { sortOrder: "asc" as const }, take: 1, select: { url: true } } } },
} satisfies Prisma.InventoryMovementSelect;

const toSale = (m: Prisma.InventoryMovementGetPayload<{ select: typeof saleSelect }>) => ({
  id: m.id,
  quantity: -m.quantity,
  unitPriceCents: m.unitPriceCents ?? 0,
  totalCents: (m.unitPriceCents ?? 0) * -m.quantity,
  note: m.reason,
  createdAt: m.createdAt,
  product: { id: m.product.id, name: m.product.name, slug: m.product.slug, image: m.product.images[0]?.url ?? null },
});

/** Compras registradas de un cliente (para su cuenta y para el panel). */
export async function customerPurchases(customerId: string, take = 50) {
  const rows = await prisma.inventoryMovement.findMany({ where: { customerId, type: "SALE" }, orderBy: { createdAt: "desc" }, take, select: saleSelect });
  return rows.map(toSale);
}

/** Resumen del panel: ventas registradas, inventario y clientes. Todo sale de la base de datos. */
export async function dashboard() {
  const today = storeToday();
  const startToday = storeLocalToUtc(today, "00:00");
  const startMonth = storeLocalToUtc(`${today.slice(0, 7)}-01`, "00:00");
  const start14 = new Date(startToday.getTime() - 13 * 86_400_000);

  const [salesMonth, salesToday, products, customers, newCustomers, lowStock, topRaw, recent, series] = await Promise.all([
    prisma.inventoryMovement.findMany({ where: { type: "SALE", createdAt: { gte: startMonth } }, select: { quantity: true, unitPriceCents: true } }),
    prisma.inventoryMovement.findMany({ where: { type: "SALE", createdAt: { gte: startToday } }, select: { quantity: true, unitPriceCents: true } }),
    prisma.product.findMany({ where: { status: { not: "ARCHIVED" } }, select: { status: true, inventoryMode: true, stock: true, priceCents: true, salePriceCents: true } }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.user.count({ where: { role: "CUSTOMER", createdAt: { gte: startMonth } } }),
    prisma.product.findMany({
      where: { inventoryMode: "TRACKED", status: { not: "ARCHIVED" }, stock: { lte: prisma.product.fields.lowStockThreshold } },
      select: { id: true, name: true, stock: true, lowStockThreshold: true },
      orderBy: { stock: "asc" },
      take: 10,
    }),
    prisma.inventoryMovement.groupBy({ by: ["productId"], where: { type: "SALE", createdAt: { gte: startMonth } }, _sum: { quantity: true }, orderBy: { _sum: { quantity: "asc" } }, take: 5 }),
    prisma.inventoryMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { product: { select: { name: true } }, customer: { select: { id: true, firstName: true, lastName: true } }, user: { select: { firstName: true } } },
    }),
    prisma.inventoryMovement.findMany({ where: { type: "SALE", createdAt: { gte: start14 } }, select: { createdAt: true, quantity: true, unitPriceCents: true } }),
  ]);

  const sum = (rows: { quantity: number; unitPriceCents: number | null }[]) => ({
    cents: rows.reduce((s, r) => s + (r.unitPriceCents ?? 0) * -r.quantity, 0),
    pieces: rows.reduce((s, r) => s + -r.quantity, 0),
  });
  const tracked = products.filter((p) => p.inventoryMode === "TRACKED");
  const names = new Map(
    (await prisma.product.findMany({ where: { id: { in: topRaw.map((t) => t.productId) } }, select: { id: true, name: true } })).map((p) => [p.id, p.name]),
  );

  const byDay = new Map<string, number>();
  for (let i = 0; i < 14; i++) byDay.set(storeToday(new Date(startToday.getTime() - (13 - i) * 86_400_000 + 12 * 3_600_000)), 0);
  for (const r of series) {
    const key = storeToday(r.createdAt);
    if (byDay.has(key)) byDay.set(key, byDay.get(key)! + (r.unitPriceCents ?? 0) * -r.quantity);
  }

  return {
    salesToday: sum(salesToday),
    salesMonth: sum(salesMonth),
    published: products.filter((p) => p.status === "PUBLISHED").length,
    drafts: products.filter((p) => p.status === "DRAFT").length,
    piecesInStock: tracked.reduce((s, p) => s + p.stock, 0),
    stockValueCents: tracked.reduce((s, p) => s + p.stock * (p.salePriceCents ?? p.priceCents), 0),
    customers,
    newCustomers,
    lowStock,
    topProducts: topRaw.map((t) => ({ productId: t.productId, name: names.get(t.productId) ?? "Producto eliminado", quantity: -(t._sum.quantity ?? 0) })),
    salesSeries: [...byDay].map(([date, cents]) => ({ date, cents })),
    recentMovements: recent.map((m) => ({
      id: m.id, type: m.type, quantity: m.quantity, stockAfter: m.stockAfter, reason: m.reason, createdAt: m.createdAt,
      product: m.product.name,
      totalCents: m.type === "SALE" ? (m.unitPriceCents ?? 0) * -m.quantity : null,
      customer: m.customer ? { id: m.customer.id, name: `${m.customer.firstName} ${m.customer.lastName}` } : null,
      by: m.user?.firstName ?? null,
    })),
  };
}
