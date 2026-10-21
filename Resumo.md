# Contexto do projeto: UBI X-Ops SupportDesk

## 1. A disciplina e o que o projeto pede
**Plataformas e Serviços X-Ops, UBI 2026/27** (Prof. Nuno Pombo). O projeto vale 60% da nota final (Final = A1 × 12/20).

O objetivo é construir uma **pipeline CI/CD inteligente** com *quality gates* aumentados por IA. A pipeline faz build, testes e deploy, e inclui:
- **SAST e DAST** como gates de segurança.
- **Gates de IA**: revisão de código com LLM, geração de testes, deteção de *code smells* ou anomalias.
- **Observabilidade**: dashboards, monitorização e alertas com IA. Pelo menos um alerta ou vista tem de mostrar um *insight arquitetural*, por exemplo um gargalo ou uma dependência inesperada entre componentes.

**Restrições obrigatórias:**
- O relatório final segue o template IEEE e tem no máximo 10 páginas.
- A arquitetura tem de ser bem justificada.
- O Jira tem de estar atualizado, com acesso dado a `ngpombo@ubi.pt`.
- A equipa tem de usar pelo menos uma ferramenta de IA para programar.
- O Product Owner roda a cada sprint e cada membro é PO pelo menos uma vez. Isto tem de ficar documentado.

**Ops Patterns** (pesam muito no C3):
- **P1, desde o Sprint 2:** cada falha da pipeline (build, teste ou gate de segurança) é registada no Jira com a label **"Architectural Feedback"**. O registo inclui a causa raiz, a decisão arquitetural que a falha expõe (acoplamento, dependência ou contrato de interface) e a correção estrutural aplicada.
- **P2, desde o Sprint 3:** a configuração de cada gate de IA (prompt, versão do modelo, parâmetros e limiares) fica versionada no repositório. Cada gate corre 2× com a mesma configuração e documenta-se se a decisão é estável, explicando qualquer instabilidade e a mitigação aplicada.

**Avaliação:**

| Critério | Peso |
|---|---|
| C1: SCRUM (backlogs, cerimónias, evidências, rotação do PO) | 15% |
| C2: Participação e apresentações intermédias | 30% |
| C3: Aplicação de XOps (qualidade, segurança, automação, uso crítico de IA, P1/P2) | 55% |

**Entregáveis finais:**
- Pipeline funcional
- Gates de IA
- Camada de observabilidade
- Documentação (arquitetura, logs dos sprints, reflexão sobre o uso de IA)
- Demo ao vivo
- Relatório IEEE
- Architectural Feedback Log
- Documento de reprodutibilidade dos gates de IA

## 2. A aplicação: SupportDesk
É uma API de gestão de pedidos de suporte informático (tickets). A equipa é Rui Machado e João Vitor.

**Stack:** Node.js ≥22 (ESM), Express 5.1, `pg` 8.16 e PostgreSQL. Os testes usam `node:test`, sem frameworks extra.

**Estrutura** (`backend/`):
- `src/app.js`: a factory `createApp({ tickets })`. Recebe o repositório por injeção de dependência, valida o input e trata os erros (400, 404, 413, 500 e 503 se não houver storage).
- `src/ticket-repository.js`: o acesso a dados com SQL parametrizado. Recebe o pool ou client injetado.
- `src/server.js`: o arranque. Exige `DATABASE_URL`, verifica a BD com `SELECT 1` e faz *graceful shutdown*.
- `sql/001_create_tickets.sql`: o schema da tabela `tickets`, com CHECKs para categoria, prioridade e estado. A migração é manual.

**Endpoints:**
- `GET /health` (só liveness)
- `POST /tickets`
- `GET /tickets?limit&offset`
- `GET /tickets/:id`

**Testes:**
- Um teste unitário do `/health`.
- Um teste de integração com PostgreSQL. Só corre quando `TEST_DATABASE_URL` está definida, e faz rollback no fim.

**Estilo arquitetural atual:** uma API em camadas (HTTP → repositório → BD) com injeção de dependências.

## 3. A pipeline atual
O ficheiro é `.github/workflows/ci.yml`, no GitHub Actions. Corre em push para `main` e `sprint-2`, em PRs para `main` e manualmente. Faz o seguinte:
- Arranca um serviço Postgres 17.
- Faz `npm install`.
- Verifica a sintaxe com `node --check`.
- Corre `npm test`.

## 4. O que ainda falta (lacunas face ao enunciado)
1. **Reprodutibilidade:** não há lockfile, por isso a CI usa `npm install` em vez de `npm ci`.
2. **SAST:** CodeQL, Semgrep ou `npm audit` / Dependabot.
3. **DAST:** por exemplo OWASP ZAP contra a API a correr na CI.
4. **Gates de IA:** um LLM a rever PRs ou a gerar testes, com o prompt, o modelo e os limiares versionados (necessário para o P2).
5. **Deploy:** por exemplo Docker mais um ambiente de staging.
6. **Observabilidade:** métricas e logs, um dashboard e um alerta com *insight arquitetural*.
7. **Autenticação:** a API não tem nenhuma e está marcada como "não expor publicamente".
8. **Estado dos tickets:** não há endpoint para mudar o estado (o campo `status` existe mas só toma o valor `open`).
9. **Migrações:** são manuais. `/health` também não verifica se a BD está pronta.
10. **Processo:** o Architectural Feedback Log no Jira, o registo do PO de cada sprint e as evidências SCRUM.
