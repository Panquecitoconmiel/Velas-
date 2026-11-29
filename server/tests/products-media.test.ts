import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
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
  it("guarda la foto tal cual cuando se pide conservar el fondo", async () => {
    await createUser("admin@example.com", "ADMIN");
    const admin = await login("admin@example.com");
    const res = await admin.post("/api/v1/admin/uploads?fondo=conservar").attach("image", await photo(), "vela.jpg");
    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^\/uploads\/.+\.jpg$/);
    expect(res.body.backgroundRemoved).toBe(false);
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
});
