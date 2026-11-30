/**
 * Datos iniciales de Auroma Candles (catálogo en prisma/catalog.ts).
 * Las existencias y la capacidad por horario son ejemplos: ajústalas desde el panel antes de vender.
 *
 * Es seguro ejecutarlo varias veces: no borra usuarios ni pedidos y no modifica productos que ya
 * existan. Los productos de demostraciones anteriores se eliminan (o se archivan si tienen pedidos).
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { mysqlAdapter } from "../src/config/mysql.js";
import { aromas, careGuide, categories, products, retiredCategories, store } from "./catalog.js";

const url = process.env.SEED_DATABASE_URL ?? process.env.DATABASE_URL!;
const prisma = new PrismaClient({ adapter: mysqlAdapter(url) });

/** Quita los productos de demostraciones anteriores (sus fotos venían en el repositorio). */
async function retireOldDemo() {
  const keep = products.map((p) => p.slug);
  const old = await prisma.product.findMany({
    where: {
      slug: { notIn: keep },
      OR: [{ images: { some: { url: { startsWith: "/demo/" } } } }, { images: { some: { url: { startsWith: "/productos/" } } } }, { category: { slug: { in: retiredCategories } } }],
    },
    include: { _count: { select: { orderItems: true } } },
  });
  for (const p of old) {
    if (p._count.orderItems === 0) {
      await prisma.product.delete({ where: { id: p.id } });
    } else if (p.status !== "ARCHIVED") {
      // Tiene pedidos: se archiva y se libera su slug para conservar el historial.
      await prisma.product.update({ where: { id: p.id }, data: { status: "ARCHIVED", isFeatured: false, slug: `${p.slug}-anterior-${p.id.slice(-4)}` } });
    }
  }
  if (old.length) console.info(`− Retirados ${old.length} productos de demostraciones anteriores`);
  await prisma.category.updateMany({ where: { slug: { in: retiredCategories } }, data: { isActive: false } });
}

async function settings() {
  const current = await prisma.storeSettings.findUnique({ where: { id: 1 } });
  if (!current) {
    await prisma.storeSettings.create({ data: { id: 1, closedWeekdays: [], season: "NAVIDAD", careGuide, aromas, ...store } });
    return console.info("✓ Datos de Auroma Candles");
  }
  // Base de datos de una versión anterior: se pasa a la marca Auroma sin tocar lo ya configurado.
  const data: Record<string, unknown> = {};
  if (current.storeName === "Mafer") Object.assign(data, store);
  if (!current.careGuide) data.careGuide = careGuide;
  if (!current.aromas) data.aromas = aromas;
  if (Object.keys(data).length) {
    await prisma.storeSettings.update({ where: { id: 1 }, data });
    console.info("✓ Datos de Auroma Candles actualizados");
  }
}

async function main() {
  // Arranque en producción: solo se cargan los datos iniciales si la base está vacía.
  if (process.argv.includes("--if-empty") && (await prisma.storeSettings.count()) > 0) {
    return console.info("· Base de datos con datos: no se carga el catálogo inicial.");
  }
  await settings();
  await retireOldDemo();

  const catIds = new Map<string, string>();
  for (const c of categories) {
    const cat = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, description: c.description, imageUrl: c.imageUrl, sortOrder: c.sortOrder, isActive: true },
      create: c,
    });
    catIds.set(c.slug, cat.id);
  }

  for (const p of products) {
    if (await prisma.product.findUnique({ where: { slug: p.slug } })) {
      console.info(`· ${p.name}: ya existe (no se modifica)`);
      continue;
    }
    const created = await prisma.product.create({
      data: {
        slug: p.slug,
        name: p.name,
        shortDescription: p.short,
        description: p.description,
        details: p.details ?? null,
        priceCents: p.price * 100,
        salePriceCents: p.sale ? p.sale * 100 : null,
        categoryId: catIds.get(p.category)!,
        isFeatured: p.featured ?? false,
        status: "PUBLISHED",
        inventoryMode: p.mode,
        stock: p.stock ?? 0,
        lowStockThreshold: p.low ?? 5,
        prepTimeHours: p.prep,
        images: { create: p.images.map((url, i) => ({ url, alt: p.name, sortOrder: i })) },
        variants: { create: (p.variants ?? []).map(([name, delta], i) => ({ name, priceDeltaCents: delta * 100, sortOrder: i })) },
      },
    });
    for (const [i, o] of (p.options ?? []).entries()) {
      await prisma.productOption.create({
        data: {
          productId: created.id,
          name: o.name,
          type: o.type,
          isRequired: o.isRequired ?? false,
          maxLength: o.type === "TEXT" ? (o.maxLength ?? 120) : null,
          sortOrder: i,
          values: { create: (o.values ?? []).map(([label, delta], j) => ({ label, priceDeltaCents: delta * 100, sortOrder: j })) },
        },
      });
    }
    if (p.mode === "TRACKED" && p.stock) {
      await prisma.inventoryMovement.create({
        data: { productId: created.id, type: "IN", quantity: p.stock, stockAfter: p.stock, reason: "Inventario inicial" },
      });
    }
    console.info(`✓ ${p.name}`);
  }

  if ((await prisma.deliverySlot.count()) === 0) {
    // Horario de entregas que indicó la clienta; la capacidad es un ejemplo.
    await prisma.deliverySlot.create({ data: { label: "12:30 – 17:30", startTime: "12:30", endTime: "17:30", capacity: 8, sortOrder: 1 } });
    console.info("✓ Horario de entregas");
  }

  console.info(`\nCatálogo listo (${products.length} producto${products.length === 1 ? "" : "s"}). Agrega más desde /admin.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
