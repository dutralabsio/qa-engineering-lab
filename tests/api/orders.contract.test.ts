import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { z } from "zod";
import { assertLocalSafeUrl } from "../../security/urlGuard.mjs";

const BASE_URL = assertLocalSafeUrl(process.env.SANDBOX_URL || "http://127.0.0.1:4101").replace(/\/$/, "");
const api = request(BASE_URL);

const ProductSchema = z.object({
  id: z.string().regex(/^PRD-\d+$/),
  sku: z.string().min(4),
  name: z.string().min(3),
  price: z.number().positive(),
  stock: z.number().int().nonnegative(),
  category: z.string().min(2)
});

const OrderSchema = z.object({
  id: z.string().regex(/^ORD-\d+$/),
  customerName: z.string().min(2),
  items: z.array(
    z.object({
      productId: z.string(),
      qty: z.number().int().positive(),
      unitPrice: z.number().positive()
    })
  ).min(1),
  coupon: z.string().nullable(),
  subtotal: z.number().positive(),
  discount: z.number().nonnegative(),
  total: z.number().positive(),
  status: z.enum(["created", "paid", "shipped", "cancelled"]),
  createdAt: z.string().datetime()
});

let token = "";

test("@api @contract GET /api/products cumpre o schema Zod completo", async () => {
  const res = await api.get("/api/products").expect(200);
  assert.equal(res.body.ok, true);
  const parsed = z.array(ProductSchema).min(4).safeParse(res.body.items);
  assert.equal(parsed.success, true, parsed.success ? "" : JSON.stringify(parsed.error.issues));
});

test("@api @auth POST /api/auth/login devolve Bearer token válido", async () => {
  const res = await api
    .post("/api/auth/login")
    .send({ email: "qa.pleno@lab.local", password: "Qa@2026!" })
    .expect(200);

  const schema = z.object({
    ok: z.literal(true),
    token: z.string().min(10),
    user: z.object({ email: z.string().email(), role: z.literal("qa_pleno") })
  });
  const parsed = schema.safeParse(res.body);
  assert.equal(parsed.success, true);
  token = res.body.token;
});

test("@api @contract POST /api/orders valida contrato Zod e regra de desconto QA10", async () => {
  const res = await api
    .post("/api/orders")
    .set("Authorization", `Bearer ${token}`)
    .send({
      customerName: "Supertest Contract Suite",
      coupon: "QA10",
      items: [{ productId: "PRD-04", qty: 2 }]
    })
    .expect(201);

  const parsed = OrderSchema.safeParse(res.body);
  assert.equal(parsed.success, true, parsed.success ? "" : JSON.stringify(parsed.error.issues));
  assert.equal(res.body.subtotal, 1960);
  assert.equal(res.body.discount, 196);
  assert.equal(res.body.total, 1764);
});

test("@api @negative PATCH /api/orders/:id/status rejeita estado inválido com HTTP 422", async () => {
  const res = await api
    .patch("/api/orders/ORD-1001/status")
    .set("Authorization", `Bearer ${token}`)
    .send({ status: "estado_inexistente" })
    .expect(422);

  assert.equal(res.body.ok, false);
});