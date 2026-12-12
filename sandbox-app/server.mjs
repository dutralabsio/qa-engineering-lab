import http from "node:http";
import crypto from "node:crypto";

const PORT = Number(process.env.SANDBOX_PORT || 4101);
const VALID_TOKEN = "qa-sandbox-token-2026";

const INITIAL_PRODUCTS = [
  { id: "PRD-01", sku: "QA-MON-27", name: "Monitor Ultrawide 27\" Dev", price: 1800, stock: 12, category: "Hardware" },
  { id: "PRD-02", sku: "QA-KEY-MEC", name: "Teclado Mecânico Low-Profile", price: 650, stock: 25, category: "Periféricos" },
  { id: "PRD-03", sku: "QA-HUB-USB", name: "Dock Station USB-C Pro", price: 420, stock: 8, category: "Acessórios" },
  { id: "PRD-04", sku: "QA-HDS-ANC", name: "Headset Noise Cancelling", price: 980, stock: 15, category: "Áudio" }
];

let chaos = {
  pricingDrift: false,
  slowApi: false,
  contractBreak: false,
  authFlake: false
};

let orders = [
  {
    id: "ORD-1001",
    customerName: "Ana QA Lead",
    items: [{ productId: "PRD-02", qty: 1, unitPrice: 650 }],
    coupon: null,
    subtotal: 650,
    discount: 0,
    total: 650,
    status: "paid",
    createdAt: new Date(Date.now() - 3600_000).toISOString()
  }
];

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS"
  });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function renderSandboxHtml() {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>PulseCommerce · QA Sandbox Local</title>
  <style>
    :root { --bg:#09090b; --surface:#111114; --border:#27272a; --text:#fafafa; --muted:#a1a1aa; --accent:#06b6d4; --ok:#10b981; --err:#f43f5e; }
    * { box-sizing:border-box; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
    body { margin:0; background:var(--bg); color:var(--text); padding:24px; }
    .wrap { max-width:980px; margin:0 auto; display:grid; gap:18px; }
    .card { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:18px; }
    .row { display:flex; flex-wrap:wrap; gap:12px; align-items:center; justify-content:space-between; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px; }
    .badge { font-family: ui-monospace, monospace; font-size:11px; padding:4px 8px; border-radius:6px; border:1px solid var(--border); }
    input, select, button { font-size:13px; border-radius:8px; border:1px solid var(--border); padding:9px 12px; background:#18181b; color:var(--text); }
    button { cursor:pointer; font-weight:600; }
    button.primary { border-color:var(--accent); background:rgba(6,182,212,.14); }
    button.primary:hover { background:rgba(6,182,212,.25); }
    .muted { color:var(--muted); font-size:12.5px; }
    .ok { color:var(--ok); }
    .err { color:var(--err); }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th, td { text-align:left; padding:10px 8px; border-bottom:1px solid var(--border); }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card row">
      <div>
        <div class="badge" style="display:inline-block;border-color:#06b6d4;color:#67e8f9">SANDBOX CONTROLADO · LOCALHOST ONLY</div>
        <h1 style="margin:8px 0 4px;font-size:20px" data-testid="app-title">PulseCommerce QA Sandbox</h1>
        <div class="muted">Aplicação alvo isolada para automação Web, Mobile, API REST, BDD e testes exploratórios.</div>
      </div>
      <div id="auth-pill" class="badge" data-testid="auth-status">Não autenticado</div>
    </div>

    <div class="card" id="login-card">
      <h2 style="margin:0 0 10px;font-size:15px">1. Autenticação de Teste</h2>
      <div class="row" style="justify-content:flex-start">
        <input id="email" data-testid="login-email" value="qa.pleno@lab.local" placeholder="E-mail" />
        <input id="password" data-testid="login-password" type="password" value="Qa@2026!" placeholder="Senha" />
        <button class="primary" id="btn-login" data-testid="login-submit">Entrar</button>
        <span id="login-msg" class="muted" data-testid="login-feedback"></span>
      </div>
    </div>

    <div class="card">
      <div class="row" style="margin-bottom:12px">
        <h2 style="margin:0;font-size:15px">2. Catálogo & Novo Pedido</h2>
        <div class="row">
          <input id="customer" data-testid="checkout-customer" value="Cliente Sandbox" placeholder="Nome do cliente" />
          <input id="coupon" data-testid="checkout-coupon" placeholder="Cupom (ex: QA10)" style="width:150px" />
        </div>
      </div>
      <div class="grid" id="products" data-testid="product-list"></div>
      <div id="order-msg" class="muted" style="margin-top:10px" data-testid="order-feedback"></div>
    </div>

    <div class="card">
      <div class="row" style="margin-bottom:10px">
        <h2 style="margin:0;font-size:15px">3. Pedidos Registrados</h2>
        <button id="btn-refresh" data-testid="orders-refresh">Atualizar</button>
      </div>
      <table>
        <thead><tr><th>ID</th><th>Cliente</th><th>Cupom</th><th>Total</th><th>Status</th><th>Ação</th></tr></thead>
        <tbody id="orders-body" data-testid="orders-table-body"></tbody>
      </table>
    </div>
  </div>

  <script>
    let token = null;
    const $ = (id) => document.getElementById(id);

    async function loadProducts() {
      const res = await fetch('/api/products');
      const data = await res.json();
      $('products').innerHTML = (data.items || []).map(p => \`
        <div class="card" style="padding:12px" data-testid="product-card-\${p.id}">
          <div class="badge">\${p.sku}</div>
          <div style="font-weight:600;margin:8px 0 4px">\${p.name}</div>
          <div class="muted" style="margin-bottom:10px">R$ \${Number(p.price).toFixed(2)} · Estoque: \${p.stock}</div>
          <button class="primary" data-testid="buy-\${p.id}" onclick="createOrder('\${p.id}')">Criar Pedido (1x)</button>
        </div>
      \`).join('');
    }

    async function loadOrders() {
      const res = await fetch('/api/orders');
      const data = await res.json();
      $('orders-body').innerHTML = (data.items || []).map(o => \`
        <tr data-testid="order-row-\${o.id}">
          <td><code>\${o.id}</code></td>
          <td>\${o.customerName}</td>
          <td>\${o.coupon || '—'}</td>
          <td data-testid="order-total-\${o.id}">R$ \${Number(o.total ?? 0).toFixed(2)}</td>
          <td><span class="badge" data-testid="order-status-\${o.id}">\${o.status}</span></td>
          <td>
            <button data-testid="mark-paid-\${o.id}" onclick="advanceStatus('\${o.id}','paid')">Pagar</button>
          </td>
        </tr>
      \`).join('');
    }

    $('btn-login').onclick = async () => {
      $('login-msg').textContent = 'Autenticando...';
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: $('email').value, password: $('password').value })
      });
      const data = await res.json();
      if (!res.ok) {
        $('login-msg').className = 'err';
        $('login-msg').textContent = data.error || 'Falha no login';
        return;
      }
      token = data.token;
      $('auth-pill').textContent = 'Autenticado: ' + data.user.email;
      $('auth-pill').style.borderColor = '#10b981';
      $('login-msg').className = 'ok';
      $('login-msg').textContent = 'Sessão iniciada com sucesso.';
    };

    window.createOrder = async (productId) => {
      if (!token) {
        $('order-msg').className = 'err';
        $('order-msg').textContent = 'Faça login antes de criar um pedido.';
        return;
      }
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({
          customerName: $('customer').value,
          coupon: $('coupon').value.trim() || null,
          items: [{ productId, qty: 1 }]
        })
      });
      const data = await res.json();
      if (!res.ok) {
        $('order-msg').className = 'err';
        $('order-msg').textContent = data.error || 'Erro ao criar pedido';
        return;
      }
      $('order-msg').className = 'ok';
      $('order-msg').textContent = 'Pedido criado: ' + (data.id || data.orderId) + ' · Total R$ ' + Number(data.total ?? 0).toFixed(2);
      loadOrders();
    };

    window.advanceStatus = async (id, status) => {
      if (!token) return;
      await fetch('/api/orders/' + id + '/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ status })
      });
      loadOrders();
    };

    $('btn-refresh').onclick = loadOrders;
    loadProducts();
    loadOrders();
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS"
    });
    return res.end();
  }

  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const path = url.pathname;

  if (chaos.slowApi && path.startsWith("/api/") && path !== "/api/chaos" && path !== "/api/health") {
    await new Promise((r) => setTimeout(r, 1800));
  }

  if (req.method === "GET" && path === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(renderSandboxHtml());
  }

  if (req.method === "GET" && path === "/api/health") {
    return sendJson(res, 200, {
      ok: true,
      service: "pulsecommerce-qa-sandbox",
      environment: "local-sandbox",
      chaos,
      ordersCount: orders.length,
      timestamp: new Date().toISOString()
    });
  }

  if (req.method === "GET" && path === "/api/chaos") {
    return sendJson(res, 200, { ok: true, chaos });
  }

  if (req.method === "POST" && path === "/api/chaos") {
    const body = await readBody(req);
    if (!body) return sendJson(res, 400, { ok: false, error: "JSON inválido" });
    for (const key of Object.keys(chaos)) {
      if (typeof body[key] === "boolean") chaos[key] = body[key];
    }
    return sendJson(res, 200, { ok: true, chaos });
  }

  if (req.method === "POST" && path === "/api/reset") {
    chaos = { pricingDrift: false, slowApi: false, contractBreak: false, authFlake: false };
    orders = orders.slice(0, 1);
    return sendJson(res, 200, { ok: true, message: "Sandbox restaurado ao estado limpo.", chaos });
  }

  if (req.method === "POST" && path === "/api/auth/login") {
    if (chaos.authFlake) {
      return sendJson(res, 500, { ok: false, code: "AUTH_SERVICE_UNAVAILABLE", error: "Falha simulada (Chaos: authFlake ativo)" });
    }
    const body = await readBody(req);
    if (!body) return sendJson(res, 400, { ok: false, error: "Payload inválido" });
    if (body.email === "qa.pleno@lab.local" && body.password === "Qa@2026!") {
      return sendJson(res, 200, {
        ok: true,
        token: VALID_TOKEN,
        user: { email: body.email, name: "QA Engineer", role: "qa_pleno" }
      });
    }
    return sendJson(res, 401, { ok: false, code: "INVALID_CREDENTIALS", error: "Credenciais inválidas" });
  }

  if (req.method === "GET" && path === "/api/products") {
    return sendJson(res, 200, { ok: true, count: INITIAL_PRODUCTS.length, items: INITIAL_PRODUCTS });
  }

  if (req.method === "GET" && path === "/api/orders") {
    return sendJson(res, 200, { ok: true, count: orders.length, items: orders });
  }

  if (req.method === "POST" && path === "/api/orders") {
    const auth = req.headers.authorization || "";
    if (auth !== `Bearer ${VALID_TOKEN}`) {
      return sendJson(res, 401, { ok: false, code: "UNAUTHORIZED", error: "Token Bearer obrigatório" });
    }
    const body = await readBody(req);
    if (!body || !Array.isArray(body.items) || body.items.length === 0 || !body.customerName) {
      return sendJson(res, 422, { ok: false, code: "VALIDATION_ERROR", error: "Informe customerName e ao menos 1 item." });
    }

    let subtotal = 0;
    const resolvedItems = [];
    for (const it of body.items) {
      const prod = INITIAL_PRODUCTS.find((p) => p.id === it.productId);
      const qty = Number(it.qty || 0);
      if (!prod || qty <= 0) {
        return sendJson(res, 422, { ok: false, code: "INVALID_ITEM", error: `Item inválido: ${it.productId}` });
      }
      subtotal += prod.price * qty;
      resolvedItems.push({ productId: prod.id, qty, unitPrice: prod.price });
    }

    const coupon = body.coupon ? String(body.coupon).trim().toUpperCase() : null;
    const discount = coupon === "QA10" ? Math.round(subtotal * 0.1 * 100) / 100 : 0;
    let total = Math.round((subtotal - discount) * 100) / 100;

    if (chaos.pricingDrift) {
      total += 50; // Bug intencional para demonstrar regressão / RCA
    }

    const order = {
      id: `ORD-${crypto.randomInt(2000, 9999)}`,
      customerName: String(body.customerName).trim(),
      items: resolvedItems,
      coupon,
      subtotal,
      discount,
      total,
      status: "created",
      createdAt: new Date().toISOString()
    };
    orders.unshift(order);

    if (chaos.contractBreak) {
      // Quebra intencional de contrato JSON (remove campo obrigatório 'total' e muda tipo de 'id')
      return sendJson(res, 201, { orderId: 99999, customerName: order.customerName, status: order.status });
    }
    return sendJson(res, 201, order);
  }

  const patchMatch = path.match(/^\/api\/orders\/([A-Z0-9-]+)\/status$/i);
  if (req.method === "PATCH" && patchMatch) {
    const auth = req.headers.authorization || "";
    if (auth !== `Bearer ${VALID_TOKEN}`) {
      return sendJson(res, 401, { ok: false, error: "Token Bearer obrigatório" });
    }
    const body = await readBody(req);
    const allowed = new Set(["created", "paid", "shipped", "cancelled"]);
    if (!body || !allowed.has(body.status)) {
      return sendJson(res, 422, { ok: false, error: "Status inválido" });
    }
    const found = orders.find((o) => o.id === patchMatch[1]);
    if (!found) return sendJson(res, 404, { ok: false, error: "Pedido não encontrado" });
    found.status = body.status;
    return sendJson(res, 200, found);
  }

  return sendJson(res, 404, { ok: false, error: "Endpoint não encontrado" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[SANDBOX] PulseCommerce QA Sandbox ativo em http://127.0.0.1:${PORT}`);
});