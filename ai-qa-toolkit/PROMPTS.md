# AI-First QA Toolkit — Prompts Versionados

## 01. Geração de Cenários BDD / Gherkin (Shift-Left)
- Papel: Engenheiro de QA Sênior (Shift-Left)
- Entrada: User Story + Critérios de Aceite
- Saída: Cenários em Gherkin (# language: pt) cobrindo caminho feliz (@smoke @e2e), fronteira (@regression), negativos/segurança (@negative @security) e Esquema do Cenário.

## 02. Massa de Dados & Mocks de API REST
- Papel: QA Automation Engineer especialista em APIs RESTful
- Saída: JSON sintético com happyPath, boundaryMaxQuantity e negativeCases (HTTP 400, 401 e 422).

## 03. Investigação de Falhas & Root Cause Analysis (5 Porquês)
- Entrada: Log sanitizado do Evidence Vault
- Saída: Resumo de impacto, diagnóstico técnico, 5 Porquês (RCA) e ação preventiva Shift-Left no CI/CD.

## 04. Acelerador de Scripts Playwright (TypeScript + POM)
- Entrada: Roteiro manual
- Saída: Page Object + spec em TypeScript com seletores data-testid, asserções explícitas e suporte a Desktop + Mobile Emulation.