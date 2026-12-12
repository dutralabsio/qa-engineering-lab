import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { assertLocalSafeUrl } from "../../security/urlGuard.mjs";

const BASE_URL = assertLocalSafeUrl(process.env.SANDBOX_URL || "http://127.0.0.1:4101").replace(/\/$/, "");
const featurePath = path.resolve("tests/bdd/features/checkout.feature");
const lines = fs.readFileSync(featurePath, "utf8").split(/\r?\n/);

interface Ctx { token: string | null; status: number; body: Record<string, unknown>; }
let ctx: Ctx = { token: null, status: 0, body: {} };
let passed = 0;
let failed = 0;

async function runStep(stepText: string) {
  let m: RegExpMatchArray | null;

  if ((m = stepText.match(/^que o utilizador se autentica com "([^"]+)" e "([^"]+)"$/))) {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: m[1], password: m[2] })
    });
    const data = await res.json();
    assert.equal(res.status, 200, `Falha no login BDD (HTTP ${res.status})`);
    ctx.token = String(data.token || "");
    return;
  }

  if (/^que o utilizador não possui token de sessão$/.test(stepText)) {
    ctx.token = null;
    return;
  }

  if ((m = stepText.match(/^cria um pedido para "([^"]+)" do produto "([^"]+)" com quantidade (\d+) e cupão "([^"]*)"$/))) {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (ctx.token) headers.Authorization = `Bearer ${ctx.token}`;
    const res = await fetch(`${BASE_URL}/api/orders`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        customerName: m[1],
        coupon: m[4] || null,
        items: [{ productId: m[2], qty: Number(m[3]) }]
      })
    });
    ctx.status = res.status;
    ctx.body = await res.json();
    return;
  }

  if ((m = stepText.match(/^o código HTTP da resposta deve ser (\d+)$/))) {
    assert.equal(ctx.status, Number(m[1]), `HTTP esperado ${m[1]}, recebido ${ctx.status}`);
    return;
  }

  if ((m = stepText.match(/^o total final do pedido deve ser (\d+(?:\.\d+)?)$/))) {
    assert.equal(ctx.body.total, Number(m[1]), `Total esperado ${m[1]}, recebido ${ctx.body.total}`);
    return;
  }

  throw new Error(`Step Gherkin não mapeado: ${stepText}`);
}

for (const raw of lines) {
  const line = raw.trim();
  if (line.startsWith("Funcionalidade:")) {
    console.log(`\n${line}`);
    continue;
  }
  if (line.startsWith("Cenário:")) {
    ctx = { token: null, status: 0, body: {} };
    console.log(`\n  ${line}`);
    continue;
  }
  const stepMatch = line.match(/^(Dado|Quando|Então|E)\s+(.+)$/);
  if (!stepMatch) continue;
  try {
    await runStep(stepMatch[2]);
    passed++;
    console.log(`    [PASS] ${line}`);
  } catch (err) {
    failed++;
    console.error(`    [FAIL] ${line} -> ${err instanceof Error ? err.message : String(err)}`);
  }
}

console.log(`\nResumo BDD/Gherkin: ${passed} passos aprovados, ${failed} falhos.`);
if (failed > 0) process.exit(1);