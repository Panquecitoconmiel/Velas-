import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/prisma.js";
import { UPLOAD_DIR } from "../src/controllers/admin.controller.js";
import { MODEL_PATH } from "../src/services/background.service.js";
import { app, createUser, login, resetDb, seedCatalog } from "./helpers.js";

beforeEach(async () => {
  await resetDb();
});

/** Foto de prueba: un círculo café sobre un fondo gris claro. */
async function photo() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#e8e8e8"/><circle cx="300" cy="320" r="170" fill="#7a4d3a"/></svg>`;
  return sharp(Buffer.from(svg)).jpeg().toBuffer();
}

describe("fotos de producto", () => {
  it("conserva el fondo si se pide, y quita los metadatos de la foto (ubicación GPS, teléfono)", async () => {
    await createUser("admin@example.com", "ADMIN");
    const admin = await login("admin@example.com");
    const withGps = await sharp(await photo()).withExif({ IFD0: { Make: "Telefono", Model: "Casa de Mafer" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "19/1 20/1 0/1" } }).jpeg().toBuffer();
    expect((await sharp(withGps).metadata()).exif).toBeDefined();
    const res = await admin.post("/api/v1/admin/uploads?fondo=conservar").attach("image", withGps, "vela.jpg");
    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^\/uploads\/.+\.webp$/);
    expect(res.body.backgroundRemoved).toBe(false);
    const saved = await readFile(path.join(UPLOAD_DIR, path.basename(res.body.url)));
    const meta = await sharp(saved).metadata();
    expect(meta.exif).toBeUndefined();
    expect(saved.includes(Buffer.from("Casa de Mafer"))).toBe(false);
    await rm(path.join(UPLOAD_DIR, path.basename(res.body.url)));
  });

  it("solo la administradora puede subir fotos y se rechazan archivos que no son imagen", async () => {
    await createUser("cliente@example.com");
    const customer = await login("cliente@example.com");
    expect((await customer.post("/api/v1/admin/uploads").attach("image", await photo(), "vela.jpg")).status).toBe(403);
    await createUser("admin@example.com", "ADMIN");
    const admin = await login("admin@example.com");
    const res = await admin.post("/api/v1/admin/uploads").attach("image", Buffer.from("<html>no soy una foto</html>"), "vela.jpg");
    expect(res.status).toBe(400);
  });

  it.skipIf(!existsSync(MODEL_PATH))("quita el fondo: devuelve un WEBP transparente recortado a la vela", { timeout: 60_000 }, async () => {
    await createUser("admin@example.com", "ADMIN");
    const admin = await login("admin@example.com");
    const res = await admin.post("/api/v1/admin/uploads").attach("image", await photo(), "vela.jpg");
    expect(res.status).toBe(201);
    expect(res.body.backgroundRemoved).toBe(true);
    expect(res.body.url).toMatch(/\.webp$/);
    const file = path.join(UPLOAD_DIR, path.basename(res.body.url));
    const img = sharp(await readFile(file));
    const meta = await img.metadata();
    expect(meta.format).toBe("webp");
    expect(meta.hasAlpha).toBe(true);
    // La esquina (antes fondo gris) queda transparente y el centro (la «vela») opaco.
    const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const alphaAt = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
    expect(alphaAt(2, 2)).toBe(0);
    expect(alphaAt(Math.floor(info.width / 2), Math.floor(info.height / 2))).toBeGreaterThan(200);
    await rm(file);
  });

  it("acepta hasta 4 fotos y guarda los detalles del producto", async () => {
    const { cat } = await seedCatalog();
    await createUser("admin@example.com", "ADMIN");
    const admin = await login("admin@example.com");
    const base = { name: "Vela", shortDescription: "Corta", description: "Larga", details: "Peso: 365 g\nDuración: 55 horas", priceCents: 42000, categoryId: cat.id, status: "PUBLISHED" };
    const img = (n: number) => Array.from({ length: n }, (_, i) => ({ url: `/uploads/foto-${i}.webp`, alt: "" }));
    const five = await admin.post("/api/v1/admin/products").send({ ...base, images: img(5) });
    expect(five.status).toBe(400);
    const four = await admin.post("/api/v1/admin/products").send({ ...base, images: img(4) });
    expect(four.status).toBe(201);
    const pub = await request(app).get(`/api/v1/products/${four.body.product.slug}`);
    expect(pub.body.product.images).toHaveLength(4);
    expect(pub.body.product.details).toBe("Peso: 365 g\nDuración: 55 horas");
  });

  it("publica las recomendaciones de uso y cuidado de la tienda", async () => {
    await seedCatalog();
    await createUser("admin@example.com", "ADMIN");
    const admin = await login("admin@example.com");
    const current = (await admin.get("/api/v1/admin/settings")).body.settings;
    const { storeName, slogan, minLeadHours, maxAdvanceDays, closedWeekdays, pricesIncludeTax, pickupEnabled, deliveryEnabled } = current;
    const res = await admin.put("/api/v1/admin/settings").send({ storeName, slogan, minLeadHours, maxAdvanceDays, closedWeekdays, pricesIncludeTax, pickupEnabled, deliveryEnabled, careGuide: "Primer encendido: deja que se derrita parejo." });
    expect(res.status).toBe(200);
    expect((await request(app).get("/api/v1/store")).body.settings.careGuide).toBe("Primer encendido: deja que se derrita parejo.");
  });

  it("publica la lista de aromas y acepta un aroma por pieza en el carrito", async () => {
    const fx = await seedCatalog();
    await createUser("admin@example.com", "ADMIN");
    const admin = await login("admin@example.com");
    const current = (await admin.get("/api/v1/admin/settings")).body.settings;
    const { storeName, slogan, minLeadHours, maxAdvanceDays, closedWeekdays, pricesIncludeTax, pickupEnabled, deliveryEnabled } = current;
    expect((await request(app).get("/api/v1/store")).body.settings.aromas).toEqual([]);
    await admin.put("/api/v1/admin/settings").send({ storeName, slogan, minLeadHours, maxAdvanceDays, closedWeekdays, pricesIncludeTax, pickupEnabled, deliveryEnabled, aromas: "Vainilla\n  Canela \n\nPino" }).expect(200);
    expect((await request(app).get("/api/v1/store")).body.settings.aromas).toEqual(["Vainilla", "Canela", "Pino"]);

    const option = await prisma.productOption.create({ data: { productId: fx.cookie.id, name: "Aroma", type: "TEXT", maxLength: 600 } });
    const cliente = await (async () => { await createUser("ana@example.com"); return login("ana@example.com"); })();
    const value = "Pieza 1: Vainilla, Pieza 2: Canela, Pieza 3: Pino";
    const res = await cliente.post("/api/v1/cart/items").send({ productId: fx.cookie.id, quantity: 3, selections: { [option.id]: value } });
    expect(res.status).toBe(201);
    const cart = (await cliente.get("/api/v1/cart")).body.cart;
    expect(cart.items[0].quantity).toBe(3);
    expect(cart.items[0].customizations).toEqual([expect.objectContaining({ optionName: "Aroma", value })]);
  });
});

describe("archivos subidos", () => {
  it("una foto inexistente o una ruta con «..» responde 404, sin detalles", async () => {
    for (const url of ["/uploads/no-existe.webp", "/uploads/..%2f..%2fpackage.json"]) {
      const res = await request(app).get(url);
      expect(res.status).toBe(404);
      expect(JSON.stringify(res.body)).not.toMatch(/node_modules|\/home\/|at /);
    }
  });
});
