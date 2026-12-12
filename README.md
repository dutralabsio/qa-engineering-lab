# QA Engineering Lab — End-to-End Quality Automation & Audit Control Plane

Laboratório isolado de **Engenharia de Qualidade (QA Pleno/Sénior)** concebido para demonstrar práticas modernas de automação **Web, Mobile, APIs RESTful, BDD/Gherkin, Shift-Left, Chaos Testing, RCA e AI-First QA**, com esteira completa em **GitHub Actions** e publicação automática de evidências auditáveis.

## Arquitetura & Segurança
- **100% Isolado (Zero Produção):** o módulo `security/urlGuard.mjs` impede qualquer chamada fora de `localhost`/`127.0.0.1` e sanitiza automaticamente tokens, segredos e códigos ANSI antes de gravar no `evidence-vault/`.
- **PulseCommerce QA Sandbox (`:4101`):** aplicação Web + API REST controlada com *Chaos Mode* para testar regressão e RCA de forma determinística.
- **Control Plane Local (`:4100`):** painel monocromático (Dark/Light) com streaming SSE de logs em tempo real, bancada manual/exploratória com gerador de RCA (`.md` + `.json`), leitor de registos do *Evidence Vault* e **AI-First QA Studio** local.

## Matriz de Cobertura & Stack Técnica

| Camada | Ferramentas | Ficheiros Principais |
| :--- | :--- | :--- |
| **Web & Mobile E2E** | Playwright (TypeScript + POM · Desktop & Pixel 7) | `playwright.config.ts`, `tests/playwright/` |
| **E2E & Network Intercept** | Cypress 16 (`cy.intercept`) | `cypress.config.cjs`, `tests/cypress/e2e/` |
| **API REST & Contratos** | Supertest + Zod + Postman / Newman | `tests/api/orders.contract.test.ts`, `tests/api/postman/` |
| **BDD & Shift-Left** | Gherkin (`.feature` em PT) + Runner TS | `tests/bdd/features/checkout.feature`, `tests/bdd/run-bdd.ts` |
| **AI-First QA** | Prompts versionados + Studio local (Gherkin, Mocks, Pré-RCA) | `ai-qa-toolkit/` |
| **CI/CD & Governança** | GitFlow (`feature/*` -> `develop` -> `main`) + GitHub Actions + Pages | `.github/workflows/qa-pipeline.yml`, `docs/QA_STRATEGY.md` |

## Como Executar Localmente

~~~bash
npm install
npx playwright install chromium
npm run dev
~~~

- **Control Plane (QA Lab UI):** `http://127.0.0.1:4100`
- **Alvo Controlado (Sandbox Web + API):** `http://127.0.0.1:4101`

### Execução por Linha de Comandos (CI / Terminal)

~~~bash
npm run test:smoke          # Smoke & Regras de negócio
npm run test:api:contract   # Contratos REST & SLA (< 1200ms)
npm run test:api:supertest  # Supertest + Zod Schema Validation
npm run test:api:newman     # Coleção Postman via Newman CLI
npm run test:bdd            # Cenários BDD / Gherkin
npm run test:pw:web         # Playwright E2E Desktop Chromium
npm run test:pw:mobile      # Playwright E2E Mobile (Pixel 7)
npm run test:cypress        # Cypress E2E com interceptação de rede
npm run build:pages         # Gera o portal estático de evidências (pages-dist/)
~~~
