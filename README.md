# QA Engineering Lab · Local Control Plane & Automation Portfolio

Laboratório isolado de Engenharia de Qualidade para validação controlada (**Web, Mobile, APIs RESTful, BDD/Gherkin, Exploratório, RCA e AI-First**), com geração automática de evidências e logs auditáveis.

## Segurança & Isolamento
- Execução **100% local controlada** (`localhost`/`127.0.0.1`) protegida por `security/urlGuard.mjs`.
- Nenhuma dependência ou apontamento para ambientes de produção.
- Logs e relatórios passam por sanitização automática antes de irem para `evidence-vault/`.

## Como Executar Localmente
```bash
npm run dev
QA Lab Control Plane: http://127.0.0.1:4100

PulseCommerce QA Sandbox: http://127.0.0.1:4101