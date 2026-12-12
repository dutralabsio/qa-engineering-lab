import test from "node:test";
import assert from "node:assert/strict";
import { assertLocalSafeUrl } from "../../security/urlGuard.mjs";

const BASE_URL = assertLocalSafeUrl(process.env.SANDBOX_URL || "http://127.0.0.1:4101").replace(/\/$/, "");

test("@contract 01 - GET /api/products cumpre schema obrigatório e SLA < 1200ms", async () => {
  const t0 = Date.now();
  const res = await fetch(`${BASE_URL}/api/products`);
  const elapsed = Date.now() - t0;
  assert.equal(res.status, 200);
  assert.ok(elapsed < 1200, `SLA violado: resposta levou ${elapsed}ms (limite 1200ms)`);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.ok(Array.isArray(body.items) && body.items.length >= 4);
  for (const item of body.items) {
    assert.equal(typeof item.id, "string");
    assert.equal(typeof item.sku, "string");
    assert.equal(typeof item.name, "string");
    assert.equal(typeof item.price, "number");
    assert.ok(item.price > 0);
  }
});

test("@contract 02 - POST /api/orders sem token retorna HTTP 401 com código UNAUTHORIZED", async () => {
  const res = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerName: "Sem Auth", items: [{ productId: "PRD-01", qty: 1 }] })
  });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.code, "UNAUTHORIZED");
});

test("@contract 03 - POST /api/orders com payload inválido retorna HTTP 422", async () => {
  const login = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "qa.pleno@lab.local", password: "Qa@2026!" })
  });
  assert.equal(login.status, 200, "Pré-requisito de login falhou");
  const { token } = await login.json();

  const res = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ customerName: "", items: [] })
  });
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.code, "VALIDATION_ERROR");
});