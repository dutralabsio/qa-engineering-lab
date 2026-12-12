import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const VAULT = path.join(ROOT, "evidence-vault");
const OUT = path.join(ROOT, "pages-dist");

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

const runs = readJson(path.join(VAULT, "runs.json"), []);
const rcas = readJson(path.join(VAULT, "rca-reports.json"), []);
const totalRuns = runs.length;
const passedRuns = runs.filter((r) => r.status === "passed").length;
const passRate = totalRuns ? Math.round((passedRuns / totalRuns) * 100) : 100;
const avgDurationMs = totalRuns ? Math.round(runs.reduce((acc, r) => acc + Number(r.durationMs || 0), 0) / totalRuns) : 0;

const pwSrc = path.join(VAULT, "playwright-report");
const hasPwReport = fs.existsSync(path.join(pwSrc, "index.html"));
if (hasPwReport) {
  fs.cpSync(pwSrc, path.join(OUT, "playwright-report"), { recursive: true });
}

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const rowsHtml = runs.slice(0, 12).map((r) => `<tr><td><code>${esc(r.id)}</code></td><td>${esc(r.suiteLabel)}</td><td><span class="tag ${r.status === "passed" ? "ok" : "err"}">${esc(String(r.status).toUpperCase())}</span></td><td>${Number(r.durationMs || 0)} ms</td></tr>`).join("");
const rcaHtml = rcas.slice(0, 6).map((c) => `<div class="subcard"><div class="row"><strong>${esc(c.id)} · ${esc(c.title)}</strong><span class="tag warn">${esc(c.severity)}</span></div><p class="muted"><strong>Causa Raiz:</strong> ${esc(c.rootCause || "Documentado no Evidence Vault")}</p><p class="muted"><strong>Prevenção (Shift-Left):</strong> ${esc(c.correctiveAction || "Regressão automatizada na CI")}</p></div>`).join("");
const pwButtonHtml = hasPwReport ? `<a class="btn" href="./playwright-report/index.html">↗ Playwright HTML Report</a>` : "";
const repoLinkHtml = `<a class="btn ghost" href="https://github.com/dutralabsio/qa-engineering-lab" target="_blank" rel="noreferrer">↗ Repositório GitHub</a>`;
const runsBlockHtml = rowsHtml ? `<table><thead><tr><th>Run ID</th><th>Suíte</th><th>Status</th><th>Duração</th></tr></thead><tbody>${rowsHtml}</tbody></table>` : `<p class="muted">Execuções registradas na esteira e no cofre local.</p>`;
const rcaBlockHtml = rcaHtml || `<p class="muted">Registros de RCA armazenados em evidence-vault/reports/.</p>`;

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>QA Engineering Lab · Public Quality Audit</title>
  <style>
    :root { --bg:#09090b; --card:#111114; --sub:#16161b; --bdr:#27272a; --txt:#fafafa; --mut:#a1a1aa; --acc:#22d3ee; --ok:#10b981; --err:#f43f5e; --warn:#f59e0b; }
    * { box-sizing:border-box; }
    body { margin:0; background:radial-gradient(circle at top, rgba(34,211,238,.08), transparent 45%), var(--bg); color:var(--txt); font-family:ui-sans-serif,system-ui,-apple-system,sans-serif; padding:32px 18px; }
    .wrap { max-width:1080px; margin:0 auto; display:grid; gap:18px; }
    .card { background:var(--card); border:1px solid var(--bdr); border-radius:14px; padding:22px; }
    .subcard { background:var(--sub); border:1px solid var(--bdr); border-radius:10px; padding:14px; margin-top:10px; }
    .row { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
    .badges { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; }
    .btn { display:inline-flex; align-items:center; gap:8px; height:38px; padding:0 15px; border-radius:9px; border:1px solid rgba(34,211,238,.55); background:rgba(34,211,238,.12); color:var(--txt); text-decoration:none; font-family:ui-monospace,monospace; font-size:12px; font-weight:600; }
    .btn:hover { background:rgba(34,211,238,.22); }
    .btn.ghost { border-color:var(--bdr); background:var(--sub); }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(190px,1fr)); gap:12px; margin-top:18px; }
    .kpi { background:var(--sub); border:1px solid var(--bdr); border-radius:11px; padding:15px; }
    .lbl { font-size:11px; color:var(--mut); text-transform:uppercase; letter-spacing:.08em; }
    .val { font-size:24px; font-weight:700; font-family:ui-monospace,monospace; margin-top:6px; }
    .tag { font-family:ui-monospace,monospace; font-size:11px; padding:3px 8px; border-radius:6px; border:1px solid var(--bdr); color:var(--mut); }
    .tag.ok { border-color:rgba(16,185,129,.5); color:var(--ok); background:rgba(16,185,129,.08); }
    .tag.err { border-color:rgba(244,63,94,.5); color:var(--err); background:rgba(244,63,94,.08); }
    .tag.warn { border-color:rgba(245,158,11,.5); color:var(--warn); background:rgba(245,158,11,.08); }
    table { width:100%; border-collapse:collapse; font-size:13px; margin-top:10px; }
    th, td { text-align:left; padding:10px 8px; border-bottom:1px solid var(--bdr); }
    th { color:var(--mut); font-size:11.5px; text-transform:uppercase; }
    .muted { color:var(--mut); font-size:13px; line-height:1.55; margin:6px 0 0; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <div class="row">
        <div>
          <span class="tag ok">ISOLATED LAB · SANITIZED EVIDENCE · CI/CD VERIFIED</span>
          <h1 style="margin:10px 0 6px;font-size:24px">QA Engineering Lab — Relatório Público de Qualidade</h1>
          <p class="muted">Arquitetura local controlada para automação Web &amp; Mobile, APIs RESTful, BDD/Gherkin, Shift-Left, Chaos Testing, RCA e AI-First QA — sem vínculo com produção.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${pwButtonHtml}
          ${repoLinkHtml}
        </div>
      </div>
      <div class="badges">
        <span class="tag">Playwright (TS + POM · Desktop &amp; Pixel 7)</span>
        <span class="tag">Cypress (cy.intercept)</span>
        <span class="tag">Supertest + Zod</span>
        <span class="tag">Postman / Newman</span>
        <span class="tag">BDD / Gherkin</span>
        <span class="tag">AI-First QA Studio</span>
        <span class="tag">GitFlow + GitHub Actions</span>
      </div>
      <div class="kpis">
        <div class="kpi"><div class="lbl">Execuções Auditadas</div><div class="val">${totalRuns}</div></div>
        <div class="kpi"><div class="lbl">Pass Rate</div><div class="val">${passRate}%</div></div>
        <div class="kpi"><div class="lbl">Duração Média</div><div class="val">${avgDurationMs} ms</div></div>
        <div class="kpi"><div class="lbl">RCAs Documentados</div><div class="val">${rcas.length}</div></div>
      </div>
    </div>
    <div class="card">
      <h2 style="margin:0;font-size:16px">Matriz de Cobertura &amp; Governança</h2>
      <table>
        <thead><tr><th>Camada</th><th>Ferramentas</th><th>Escopo Validado</th></tr></thead>
        <tbody>
          <tr><td><strong>Web &amp; Mobile E2E</strong></td><td>Playwright (POM · Desktop &amp; Pixel 7) + Cypress</td><td>Autenticação, catálogo, cupão QA10, status de pedido e interceptação de rede</td></tr>
          <tr><td><strong>APIs RESTful &amp; Contratos</strong></td><td>Supertest + Zod + Postman / Newman</td><td>Schema JSON, códigos HTTP (200/201/401/422), regras de negócio e SLA</td></tr>
          <tr><td><strong>BDD &amp; Shift-Left</strong></td><td>Gherkin (.feature) + Runner TS</td><td>Critérios de aceite executáveis ligados a fluxos críticos</td></tr>
          <tr><td><strong>AI-First &amp; RCA</strong></td><td>AI-First QA Studio + Chaos Mode + Vault</td><td>Geração de Gherkin, mocks sintéticos, análise de logs e 5 Porquês</td></tr>
        </tbody>
      </table>
    </div>
    <div class="card">
      <h2 style="margin:0;font-size:16px">Histórico Sanitizado de Execuções</h2>
      ${runsBlockHtml}
    </div>
    <div class="card">
      <h2 style="margin:0;font-size:16px">Root Cause Analysis (RCA) &amp; Sessões Exploratórias</h2>
      ${rcaBlockHtml}
    </div>
  </div>
</body>
</html>`;

fs.writeFileSync(path.join(OUT, "index.html"), html, "utf8");
console.log("[PAGES] Portal público atualizado em pages-dist/index.html");
