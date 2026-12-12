import test from "node:test";
import assert from "node:assert/strict";
import { assertLocalSafeUrl } from "../../security/urlGuard.mjs";

const BASE_URL = assertLocalSafeUrl(process.env.SANDBOX_URL || "http://127.0.0.1:4101").replace(/\/$/, "");

let authToken = null;
let createdOrderId = null;

test("@smoke 01 - Healthcheck e UI do Sandbox respondem HTTP 200", async () => {
  const [healthRes, uiRes] = await Promise.all([
    fetch(`${BASE_URL}/api/health`),
    fetch(`${BASE_URL}/`)
  ]);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.ok, true);
  assert.equal(health.environment, "local-sandbox");
  assert.equal(uiRes.status, 200);
  const html = await uiRes.text();
  assert.match(html, /PulseCommerce QA Sandbox/);
});

test("@functional 02 - Login rejeita credenciais inválidas com HTTP 401", async () => {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "invalido@lab.local", password: "wrong" })
  });
  assert.equal(res.status, 401);
});

test("@smoke 03 - Login válido retorna Bearer token e perfil qa_pleno", async () => {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "qa.pleno@lab.local", password: "Qa@2026!" })
  });
  assert.equal(res.status, 200, `Esperado 200, recebido ${res.status}`);
  const data = await res.json();
  assert.ok(typeof data.token === "string" && data.token.length > 10);
  assert.equal(data.user.role, "qa_pleno");
  authToken = data.token;
});

test("@regression 04 - Criação de pedido com cupom QA10 aplica exatamente 10% de desconto", async () => {
  assert.ok(authToken, "Token de autenticação ausente");
  const res = await fetch(`${BASE_URL}/api/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`
    },
    body: JSON.stringify({
      customerName: "Suite Automatizada QA",
      coupon: "QA10",
      items: [{ productId: "PRD-01", qty: 1 }]
    })
  });
  assert.equal(res.status, 201);
  const order = await res.json();
  assert.equal(typeof order.id, "string", "Contrato quebrado: campo 'id' deve ser string");
  assert.equal(typeof order.total, "number", "Contrato quebrado: campo 'total' obrigatório");
  assert.equal(order.subtotal, 1800);
  assert.equal(order.discount, 180);
  assert.equal(order.total, 1620, `Regra de negócio violada! Esperado R$ 1620, recebido R$ ${order.total}`);
  createdOrderId = order.id;
});

test("@integration 05 - Transição de status do pedido (created -> paid)", async () => {
  assert.ok(authToken && createdOrderId, "Pré-condição ausente: pedido não criado");
  const res = await fetch(`${BASE_URL}/api/orders/${createdOrderId}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`
    },
    body: JSON.stringify({ status: "paid" })
  });
  assert.equal(res.status, 200);
  const updated = await res.json();
  assert.equal(updated.status, "paid");
});