import { sanitizeEvidenceText } from "../security/urlGuard.mjs";

export function generateGherkinFromStory(rawStory) {
  const story = sanitizeEvidenceText(rawStory || "").trim() || "Checkout de pedido com aplicação de cupom promocional";
  const featureTitle = story.split(/\r?\n/)[0].slice(0, 90);
  return [
    "# language: pt",
    `Funcionalidade: ${featureTitle}`,
    "  Como Engenheiro de QA em cultura Shift-Left",
    "  Quero validar os critérios de aceite antes da entrega",
    "  Para prevenir regressões funcionais e de contrato",
    "",
    "  @smoke @e2e",
    "  Cenário: Execução do fluxo principal com dados válidos",
    "    Dado que o usuário possui sessão autenticada válida",
    "    Quando executa a ação principal descrita na história com dados válidos",
    "    Então o sistema processa o pedido com HTTP 200/201",
    "    E apresenta confirmação consistente na interface",
    "",
    "  @negative @security",
    "  Cenário: Bloqueio de acesso sem credenciais válidas",
    "    Dado que o usuário não envia token de autenticação",
    "    Quando tenta executar a operação protegida",
    "    Então a API deve responder com HTTP 401 e código UNAUTHORIZED",
    "",
    "  @regression @boundary",
    "  Esquema do Cenário: Validação de fronteira e payloads inválidos",
    "    Dado que o usuário está autenticado",
    "    Quando envia o payload com <campo> igual a <valor>",
    "    Então a API deve devolver HTTP <status_esperado>",
    "",
    "    Exemplos:",
    "      | campo        | valor | status_esperado |",
    "      | quantidade   | 0     | 422             |",
    "      | customerName | \"\"    | 422             |",
    "      | cupom        | QA10  | 201             |"
  ].join("\n");
}

export function generateMockDataFromSchema(rawInput) {
  const context = sanitizeEvidenceText(rawInput || "POST /api/orders").trim();
  return JSON.stringify(
    {
      meta: {
        generator: "QA Lab AI-First Mock Studio (Synthetic Data Only)",
        targetContext: context,
        generatedAt: new Date().toISOString()
      },
      happyPath: {
        customerName: "Mariana Silva (Synthetic QA)",
        coupon: "QA10",
        items: [{ productId: "PRD-01", qty: 1 }]
      },
      boundaryMaxQuantity: {
        customerName: "Boundary Test User",
        coupon: "QA10",
        items: [
          { productId: "PRD-01", qty: 5 },
          { productId: "PRD-04", qty: 3 }
        ]
      },
      negativeCases: [
        { case: "empty_items_422", expectedStatus: 422, body: { customerName: "Sem Itens", items: [] } },
        { case: "invalid_product_422", expectedStatus: 422, body: { customerName: "Produto Inexistente", items: [{ productId: "PRD-999", qty: 1 }] } },
        { case: "zero_quantity_422", expectedStatus: 422, body: { customerName: "Quantidade Zero", items: [{ productId: "PRD-02", qty: 0 }] } }
      ]
    },
    null,
    2
  );
}

export function analyzeLogForRca(rawLog) {
  const text = sanitizeEvidenceText(rawLog || "");
  const findings = [];

  if (/500\s*!==\s*(200|401)|AUTH_SERVICE_UNAVAILABLE|status.*500/i.test(text)) {
    findings.push({
      category: "Disponibilidade / Autenticação (HTTP 500)",
      probableCause: "Falha interna no serviço de autenticação retornou HTTP 500 e bloqueou em cascata os testes dependentes de token.",
      action: "Adicionar teste de healthcheck dedicado de auth e isolar pré-condições de sessão."
    });
  }
  if (/SLA violado|limite 1200ms/i.test(text)) {
    findings.push({
      category: "Performance / Quebra de SLA",
      probableCause: "Tempo de resposta excedeu o limite de 1200ms (latência induzida ou gargalo em /api/products).",
      action: "Manter asserção de SLA na esteira CI/CD e monitorar percentis p95/p99."
    });
  }
  if (/Regra de negócio violada|Esperado R\$\s*1620/i.test(text)) {
    findings.push({
      category: "Regra de Negócio / Precificação",
      probableCause: "Desvio aritmético no cálculo do total após aplicação do cupom QA10.",
      action: "Bloquear merge via teste regressivo de cálculo e contrato na pipeline."
    });
  }
  if (/Contrato quebrado|Zod|invalid_type|Required/i.test(text)) {
    findings.push({
      category: "Quebra de Contrato REST (Schema)",
      probableCause: "Payload JSON incompatível com o contrato esperado (campo obrigatório ausente ou tipo alterado).",
      action: "Executar suíte Supertest + Zod obrigatoriamente em cada Pull Request."
    });
  }
  if (findings.length === 0) {
    findings.push({
      category: "Auditoria Geral de Execução",
      probableCause: "Nenhuma assinatura crítica de erro conhecido foi detectada automaticamente no trecho informado.",
      action: "Inspecionar o stack trace completo e registrar o RCA na bancada manual."
    });
  }

  return [
    "# Diagnóstico Assistido AI-First · Pré-RCA",
    "",
    ...findings.flatMap((f, i) => [
      `## Achado ${i + 1}: ${f.category}`,
      `- **Causa Raiz Provável:** ${f.probableCause}`,
      `- **Ação Preventiva (Shift-Left):** ${f.action}`,
      ""
    ]),
    "## Próximos Passos (5 Porquês)",
    "1. Confirmar em ambiente local controlado se o defeito é determinístico.",
    "2. Anexar o arquivo .log sanitizado do Evidence Vault ao ticket.",
    "3. Garantir que o teste automatizado que reproduz o bug falha antes da correção e passa depois."
  ].join("\n");
}