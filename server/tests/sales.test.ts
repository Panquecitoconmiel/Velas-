import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/config/prisma.js";
import { app, createUser, login, resetDb, seedCatalog } from "./helpers.js";

beforeEach(async () => {
  await resetDb();
});

async function setup() {
  const fx = await seedCatalog(); // galleta: TRACKED con 5 piezas a $25
  await createUser("admin@example.com", "ADMIN");
  const ana = await createUser("ana@example.com");
  const admin = await login("admin@example.com");
  return { fx, ana, admin };
}

describe("ventas por WhatsApp", () => {
  it("registra la venta: descuenta existencias, guarda precio y cliente, y aparece en el resumen", async () => {
    const { fx, ana, admin } = await setup();
    const res = await admin.post("/api/v1/admin/sales").send({
      items: [{ productId: fx.cookie.id, quantity: 2 }, { productId: fx.cookie.id, quantity: 1 }, { productId: fx.cake.id, quantity: 1 }],
      customerId: ana.id,
      note: "Pedido de Ana por WhatsApp",
    });
    expect(res.status).toBe(201);
    expect(res.body.totalCents).toBe(3 * 2500 + 50000);

    const cookie = await prisma.product.findUniqueOrThrow({ where: { id: fx.cookie.id } });
    expect(cookie.stock).toBe(2);
    expect(cookie.soldCount).toBe(3);
    const moves = await prisma.inventoryMovement.findMany({ where: { type: "SALE" } });
    expect(moves).toHaveLength(2); // renglones del mismo producto se unen
    expect(moves.every((m) => m.customerId === ana.id && m.reason === "Pedido de Ana por WhatsApp")).toBe(true);

    const dash = await admin.get("/api/v1/admin/dashboard");
    expect(dash.status).toBe(200);
    expect(dash.body.salesToday).toEqual({ cents: 57500, pieces: 4 });
    expect(dash.body.customers).toBe(1);
    expect(dash.body.piecesInStock).toBe(2);
    expect(dash.body.topProducts[0]).toMatchObject({ name: "Galleta de prueba", quantity: 3 });
    expect(dash.body.recentMovements[0].customer.name).toBe("Ana Prueba");
  });

  it("no vende más piezas de las que hay y no deja cambios a medias", async () => {
    const { fx, admin } = await setup();
    const res = await admin.post("/api/v1/admin/sales").send({ items: [{ productId: fx.cake.id, quantity: 1 }, { productId: fx.cookie.id, quantity: 6 }] });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toContain("quedan 5");
    expect((await prisma.product.findUniqueOrThrow({ where: { id: fx.cookie.id } })).stock).toBe(5);
    expect(await prisma.inventoryMovement.count({ where: { type: "SALE" } })).toBe(0);
  });

  it("dos ventas simultáneas no pueden llevarse las mismas últimas piezas", async () => {
    const { fx, admin } = await setup();
    const sale = () => admin.post("/api/v1/admin/sales").send({ items: [{ productId: fx.cookie.id, quantity: 3 }] });
    const results = await Promise.all([sale(), sale()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: fx.cookie.id } })).stock).toBe(2);
  });

  it("solo la administración registra ventas", async () => {
    const { fx } = await setup();
    const ana = await login("ana@example.com");
    expect((await ana.post("/api/v1/admin/sales").send({ items: [{ productId: fx.cookie.id, quantity: 1 }] })).status).toBe(403);
    expect((await request(app).post("/api/v1/admin/sales").send({ items: [{ productId: fx.cookie.id, quantity: 1 }] })).status).toBe(401);
  });

  it("cada cliente ve solo sus compras registradas", async () => {
    const { fx, ana, admin } = await setup();
    const beto = await createUser("beto@example.com");
    await admin.post("/api/v1/admin/sales").send({ items: [{ productId: fx.cookie.id, quantity: 1 }], customerId: ana.id }).expect(201);
    await admin.post("/api/v1/admin/sales").send({ items: [{ productId: fx.cookie.id, quantity: 2 }], customerId: beto.id }).expect(201);

    const anaAgent = await login("ana@example.com");
    const mine = await anaAgent.get("/api/v1/account/purchases");
    expect(mine.status).toBe(200);
    expect(mine.body.items).toHaveLength(1);
    expect(mine.body.items[0]).toMatchObject({ quantity: 1, totalCents: 2500, product: { name: "Galleta de prueba" } });

    const detail = await admin.get(`/api/v1/admin/customers/${beto.id}`);
    expect(detail.body.customer.purchasesTotalCents).toBe(5000);
    const list = await admin.get("/api/v1/admin/customers");
    expect(list.body.items.find((c: { id: string }) => c.id === ana.id)._count.purchases).toBe(1);
  });
});

describe("accesos", () => {
  it("la administración genera un enlace de un solo uso para que el cliente cree nueva contraseña", async () => {
    const { ana, admin } = await setup();
    const res = await admin.post(`/api/v1/admin/customers/${ana.id}/password-link`);
    expect(res.status).toBe(201);
    const token = new URL(res.body.url).searchParams.get("token")!;
    expect(res.body.expiresInHours).toBe(24);

    await request(app).post("/api/v1/auth/reset-password").send({ token, password: "nueva12345", confirmPassword: "nueva12345" }).expect(200);
    expect((await request(app).post("/api/v1/auth/reset-password").send({ token, password: "otra12345", confirmPassword: "otra12345" })).status).toBe(400);
    await login("ana@example.com", "nueva12345");

    const anaAgent = await login("ana@example.com", "nueva12345");
    expect((await anaAgent.post(`/api/v1/admin/customers/${ana.id}/password-link`)).status).toBe(403);
    const audit = await prisma.auditLog.findFirst({ where: { action: "customer.password_link" } });
    expect(audit?.entityId).toBe(ana.id);
  });

  it("no genera enlaces para administradores ni para cuentas desactivadas", async () => {
    const { ana, admin } = await setup();
    const otherAdmin = await createUser("otra@example.com", "ADMIN");
    expect((await admin.post(`/api/v1/admin/customers/${otherAdmin.id}/password-link`)).status).toBe(404);
    await admin.patch(`/api/v1/admin/customers/${ana.id}/active`).send({ isActive: false }).expect(200);
    expect((await admin.post(`/api/v1/admin/customers/${ana.id}/password-link`)).status).toBe(400);
  });

  it("el registro guarda el WhatsApp y valida que tenga 10 dígitos", async () => {
    await seedCatalog();
    const base = { firstName: "Luz", lastName: "Mar", email: "luz@example.com", password: "secreto123", confirmPassword: "secreto123", acceptTerms: true };
    const bad = await request(app).post("/api/v1/auth/register").send({ ...base, phone: "5512" });
    expect(bad.status).toBe(400);
    const ok = await request(app).post("/api/v1/auth/register").send({ ...base, phone: "55 1234 5678" });
    expect(ok.status).toBe(201);
    expect((await prisma.user.findUniqueOrThrow({ where: { email: "luz@example.com" } })).phone).toBe("55 1234 5678");
  });

  it("guarda la fecha del último inicio de sesión", async () => {
    await setup();
    const u = await prisma.user.findUniqueOrThrow({ where: { email: "admin@example.com" } });
    expect(u.lastLoginAt).toBeInstanceOf(Date);
  });
});
