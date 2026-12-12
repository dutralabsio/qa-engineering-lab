import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { assertLocalSafeUrl, sanitizeEvidenceText } from "../security/urlGuard.mjs";
import {
  generateGherkinFromStory,
  generateMockDataFromSchema,
  analyzeLogForRca
} from "../ai-qa-toolkit/studioEngine.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VAULT = path.join(ROOT, "evidence-vault");
const RUNS_FILE = path.join(VAULT, "runs.json");
const RCA_FILE = path.join(VAULT, "rca-reports.json");

const PORT = Number(process.env.LAB_PORT || 4100);
const SANDBOX_URL = assertLocalSafeUrl(process.env.SANDBOX_URL || "http://127.0.0.1:4101").replace(/\/$/, "");

const SUITES = {
  smoke: { id: "smoke", label: "Smoke & Regras", cmd: "npm run test:smoke" },
  contract: { id: "contract", label: "API Contratos (SLA)", cmd: "npm run test:api:contract" },
  supertest: { id: "supertest", label: "API Supertest + Zod", cmd: "npm run test:api:supertest" },
  newman: { id: "newman", label: "Postman / Newman", cmd: "npm run test:api:newman" },
  bdd: { id: "bdd", label: "BDD / Gherkin", cmd: "npm run test:bdd" },
  pwweb: { id: "pwweb", label: "Playwright Web (POM)", cmd: "npm run test:pw:web" },
  pwmobile: { id: "pwmobile", label: "Playwright Mobile (Pixel 7)", cmd: "npm run test:pw:mobile" },
  cypress: { id: "cypress", label: "Cypress E2E", cmd: "npm run test:cypress" }
};

const MIME_MAP = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".zip": "application/zip"
};

function readJsonArray(filePath) {
  try {
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function buildMetrics(runs, rcas) {
  const totalRuns = runs.length;
  const passedRuns = runs.filter((r) => r.status === "passed").length;
  const avgDurationMs = totalRuns
    ? Math.round(runs.reduce((acc, r) => acc + Number(r.durationMs || 0), 0) / totalRuns)
    : 0;
  return {
    totalRuns,
    passedRuns,
    failedRuns: totalRuns - passedRuns,
    passRate: totalRuns ? Math.round((passedRuns / totalRuns) * 100) : 0,
    avgDurationMs,
    rcaCount: rcas.length,
    updatedAt: new Date().toISOString()
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const p = url.pathname;

  if (req.method === "GET" && p === "/") {
    const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
  }

  if (req.method === "GET" && (p === "/playwright-report" || p.startsWith("/playwright-report/"))) {
    const reportBase = path.join(VAULT, "playwright-report");
    const rel = p.replace(/^\/playwright-report\/?/, "") || "index.html";
    const target = path.resolve(reportBase, rel);
    if (!target.startsWith(reportBase) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Relatório Playwright ainda não gerado. Execute Playwright Web ou Mobile primeiro.");
    }
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_MAP[ext] || "application/octet-stream" });
    return fs.createReadStream(target).pipe(res);
  }

  const logMatch = p.match(/^\/api\/logs\/([A-Za-z0-9_.-]+\.log)$/);
  if (req.method === "GET" && logMatch) {
    const target = path.join(VAULT, "logs", logMatch[1]);
    if (!fs.existsSync(target)) return sendJson(res, 404, { ok: false, error: "Log não encontrado" });
    const content = sanitizeEvidenceText(fs.readFileSync(target, "utf8"));
    return sendJson(res, 200, { ok: true, filename: logMatch[1], content });
  }

  if (req.method === "POST" && p === "/api/ai-studio/generate") {
    const body = await readBody(req);
    const mode = String(body.mode || "gherkin");
    let output = "";
    if (mode === "gherkin") {
      output = generateGherkinFromStory(body.input);
    } else if (mode === "mock") {
      output = generateMockDataFromSchema(body.input);
    } else if (mode === "rca") {
      let logText = String(body.input || "");
      if (body.logFile && /^[A-Za-z0-9_.-]+\.log$/.test(String(body.logFile))) {
        const logPath = path.join(VAULT, "logs", String(body.logFile));
        if (fs.existsSync(logPath)) logText = fs.readFileSync(logPath, "utf8");
      }
      output = analyzeLogForRca(logText);
    } else {
      return sendJson(res, 400, { ok: false, error: "Modo inválido" });
    }
    return sendJson(res, 200, { ok: true, mode, output });
  }

  if (req.method === "GET" && p === "/api/overview") {
    let sandbox = { ok: false, chaos: {} };
    try {
      const r = await fetch(`${SANDBOX_URL}/api/health`);
      if (r.ok) sandbox = await r.json();
    } catch {
      sandbox = { ok: false, chaos: {} };
    }
    const runs = readJsonArray(RUNS_FILE);
    const rcas = readJsonArray(RCA_FILE);
    const hasPwReport = fs.existsSync(path.join(VAULT, "playwright-report", "index.html"));
    return sendJson(res, 200, {
      ok: true,
      sandboxUrl: SANDBOX_URL,
      hasPwReport,
      sandbox,
      metrics: buildMetrics(runs, rcas),
      runs: runs.slice(0, 25),
      rcas: rcas.slice(0, 20)
    });
  }

  if (req.method === "POST" && p === "/api/chaos") {
    const body = await readBody(req);
    const r = await fetch(`${SANDBOX_URL}/api/chaos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    return sendJson(res, r.status, await r.json());
  }

  if (req.method === "POST" && p === "/api/sandbox/reset") {
    const r = await fetch(`${SANDBOX_URL}/api/reset`, { method: "POST" });
    return sendJson(res, r.status, await r.json());
  }

  const runMatch = p.match(/^\/api\/run\/([a-z0-9-]+)$/i);
  if (req.method === "GET" && runMatch) {
    const suite = SUITES[runMatch[1]];
    if (!suite) return sendJson(res, 404, { ok: false, error: "Suíte não encontrada" });

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    });

    const runId = `RUN-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const startedAt = Date.now();
    const lines = [];

    const pushLine = (stream, text) => {
      const clean = sanitizeEvidenceText(text);
      if (!clean.trim()) return;
      lines.push(`[${stream}] ${clean}`);
      res.write(`data: ${JSON.stringify({ type: "log", stream, text: clean })}\n\n`);
    };

    pushLine("SYS", `Iniciando ${suite.label} (${runId}) contra ${SANDBOX_URL}`);

    const child = spawn(suite.cmd, {
      cwd: ROOT,
      shell: true,
      env: { ...process.env, SANDBOX_URL, NO_COLOR: "1" }
    });

    child.stdout.on("data", (buf) => {
      for (const line of buf.toString("utf8").split(/\r?\n/)) {
        if (line.trim()) pushLine("OUT", line);
      }
    });
    child.stderr.on("data", (buf) => {
      for (const line of buf.toString("utf8").split(/\r?\n/)) {
        if (line.trim()) pushLine("ERR", line);
      }
    });

    child.on("close", (code) => {
      const durationMs = Date.now() - startedAt;
      const status = code === 0 ? "passed" : "failed";
      const logRelPath = `evidence-vault/logs/${runId}.log`;
      fs.mkdirSync(path.join(VAULT, "logs"), { recursive: true });
      fs.writeFileSync(path.join(ROOT, logRelPath), lines.join("\n") + "\n", "utf8");

      const runs = readJsonArray(RUNS_FILE);
      const record = {
        id: runId,
        suiteId: suite.id,
        suiteLabel: suite.label,
        status,
        exitCode: code,
        durationMs,
        logPath: logRelPath,
        executedAt: new Date().toISOString()
      };
      runs.unshift(record);
      writeJson(RUNS_FILE, runs.slice(0, 100));

      res.write(`event: done\ndata: ${JSON.stringify(record)}\n\n`);
      res.end();
    });
    return;
  }

  if (req.method === "POST" && p === "/api/manual-rca") {
    const body = await readBody(req);
    const id = `RCA-${Date.now().toString().slice(-6)}`;
    const record = {
      id,
      title: sanitizeEvidenceText(body.title || "Sessão Exploratória Sem Título"),
      type: sanitizeEvidenceText(body.type || "Exploratório"),
      severity: sanitizeEvidenceText(body.severity || "Alta"),
      outcome: sanitizeEvidenceText(body.outcome || "Fail"),
      steps: sanitizeEvidenceText(body.steps || ""),
      expected: sanitizeEvidenceText(body.expected || ""),
      actual: sanitizeEvidenceText(body.actual || ""),
      rootCause: sanitizeEvidenceText(body.rootCause || ""),
      correctiveAction: sanitizeEvidenceText(body.correctiveAction || ""),
      createdAt: new Date().toISOString()
    };

    const rcas = readJsonArray(RCA_FILE);
    rcas.unshift(record);
    writeJson(RCA_FILE, rcas);

    const md = [
      `# ${record.id} — ${record.title}`,
      ``,
      `- **Tipo:** ${record.type}`,
      `- **Severidade:** ${record.severity}`,
      `- **Resultado:** ${record.outcome}`,
      `- **Data (UTC):** ${record.createdAt}`,
      ``,
      `## Passos de Reprodução`,
      record.steps || "_Não informado_",
      ``,
      `## Comportamento Esperado`,
      record.expected || "_Não informado_",
      ``,
      `## Comportamento Obtido (Evidência)`,
      record.actual || "_Não informado_",
      ``,
      `## Root Cause Analysis (RCA)`,
      record.rootCause || "_Em investigação_",
      ``,
      `## Ação Corretiva / Prevenção (Shift-Left)`,
      record.correctiveAction || "_A definir_"
    ].join("\n");

    fs.mkdirSync(path.join(VAULT, "reports"), { recursive: true });
    const mdRelPath = `evidence-vault/reports/${id}.md`;
    fs.writeFileSync(path.join(ROOT, mdRelPath), md, "utf8");

    return sendJson(res, 201, { ok: true, record, mdRelPath });
  }

  if (req.method === "POST" && p === "/api/export-portfolio") {
    const runs = readJsonArray(RUNS_FILE);
    const rcas = readJsonArray(RCA_FILE);
    const metrics = buildMetrics(runs, rcas);

    writeJson(path.join(VAULT, "metrics.json"), metrics);

    const summaryMd = [
      `# QA Engineering Lab — Relatório Auditável de Evidências`,
      ``,
      `> Gerado automaticamente em modo local controlado (dados sanitizados, zero vínculo com produção).`,
      ``,
      `## Indicadores de Qualidade`,
      `| Métrica | Valor |`,
      `| :--- | :--- |`,
      `| Execuções Registradas | ${metrics.totalRuns} |`,
      `| Taxa de Aprovação (Pass Rate) | ${metrics.passRate}% |`,
      `| Execuções Aprovadas / Falhas | ${metrics.passedRuns} / ${metrics.failedRuns} |`,
      `| Duração Média | ${metrics.avgDurationMs} ms |`,
      `| RCAs & Sessões Exploratórias Documentadas | ${metrics.rcaCount} |`,
      ``,
      `## Últimas Execuções Automatizadas`,
      ...runs.slice(0, 15).map(
        (r) => `- **${r.id}** · ${r.suiteLabel} · \`${r.status.toUpperCase()}\` · ${r.durationMs}ms · Log: \`${r.logPath}\``
      ),
      ``,
      `## Relatórios de Causa Raiz (RCA) & Exploratórios`,
      ...(rcas.length
        ? rcas.slice(0, 10).map((c) => `- **${c.id}** (${c.severity} · ${c.outcome}) — ${c.title}`)
        : ["- _Nenhum RCA registrado até o momento._"])
    ].join("\n");

    const outRel = "evidence-vault/PORTFOLIO_SUMMARY.md";
    fs.writeFileSync(path.join(ROOT, outRel), summaryMd, "utf8");
    return sendJson(res, 200, { ok: true, outRel, metrics });
  }

  return sendJson(res, 404, { ok: false, error: "Rota não encontrada" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[QA-LAB] Painel Local ativo em http://127.0.0.1:${PORT}`);
});