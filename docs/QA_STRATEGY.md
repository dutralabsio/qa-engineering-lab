# Estratégia de Engenharia de Qualidade (Test Plan & Shift-Left)

## 1. Pirâmide e Camadas de Validação
1. **API & Contrato (Base Rápida):** Supertest + Zod e Postman/Newman validam contratos JSON, autenticação Bearer, regras de negócio (desconto QA10), respostas negativas (HTTP 401/422) e SLA (< 1200 ms).
2. **Aceitação BDD / Gherkin (Shift-Left):** ficheiros `.feature` escritos em linguagem de negócio garantem alinhamento entre Produto, Desenvolvimento e QA antes da implementação.
3. **End-to-End Web & Mobile:** Playwright (TypeScript + Page Object Model em Desktop Chromium e Mobile Pixel 7) e Cypress (`cy.intercept`) validam jornadas críticas de utilizador.
4. **Exploratório, Chaos Mode & RCA:** injeção controlada de defeitos (`pricingDrift`, `contractBreak`, `slowApi`, `authFlake`) para validar deteção de regressões, recolha de evidências sanitizadas e análise dos 5 Porquês.

## 2. Segurança e Isolamento
- O guardião `security/urlGuard.mjs` bloqueia estritamente qualquer destino fora de `localhost` / `127.0.0.1`.
- Todos os registos de execução passam por limpeza de códigos ANSI e mascaramento automático de credenciais (`[REDACTED_TOKEN]`).

## 3. Evolução Planeada (Diferenciais)
- Performance/Carga (k6), Acessibilidade (axe-core), Regressão Visual (Playwright Snapshots) e Avaliação de Consistência de LLMs.
