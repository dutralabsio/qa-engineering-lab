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

const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>QA Engineering Lab · Audit Portal</title><style>body{margin:0;background:#09090b;color:#fafafa;font-family:ui-sans-serif,system-ui,sans-serif;padding:24px}.wrap{max-width:1040px;margin:0 auto}.card{background:#111114;border:1px solid #27272a;border-radius:12px;padding:20px;margin-bottom:16px}.muted{color:#a1a1aa;font-size:13px}a{color:#22d3ee}</style></head><body><div class="wrap"><div class="card"><h1>QA Engineering Lab — Relatório Público de Qualidade</h1><p class="muted">Execuções: ${totalRuns} · Pass Rate: ${passRate}% · Duração média: ${avgDurationMs} ms · RCAs: ${rcas.length}</p>${hasPwReport ? "<p><a href=\"./playwright-report/index.html\">Abrir Playwright HTML Report</a></p>" : ""}</div></div></body></html>`;
fs.writeFileSync(path.join(OUT, "index.html"), html, "utf8");
console.log("[PAGES] Portal gerado em pages-dist/index.html");
