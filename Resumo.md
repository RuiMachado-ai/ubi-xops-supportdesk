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
- `src/app.js`: factory da aplicação HTTP, validação do input e tratamento de erros; recebe as dependências por injeção.
- `src/ticket-repository.js`: acesso a dados com SQL parametrizado; recebe o pool ou client injetado.
- `src/server.js`: arranque com `DATABASE_URL`, verificação inicial da BD e *graceful shutdown*.
- `sql/001_create_tickets.sql`: schema de `tickets`, com CHECKs para categoria, prioridade e estado. A migração é manual.

**Endpoints:**
- `GET /health` (liveness)
- `GET /ready` (readiness)
- `POST /tickets`
- `GET /tickets?limit&offset`
- `GET /tickets/:id`

**Testes:**
- Na execução de CI validada em 11 de novembro de 2026: 17 testes aprovados, zero falhas, cancelados ou ignorados.
- O teste `PostgreSQL ticket API` foi executado com sucesso.
- Os logs apresentados incluem testes de readiness em situações de falha e de probe que não termina.
- A CI fornece `TEST_DATABASE_URL` para os testes com PostgreSQL.

**Estilo arquitetural atual:** API em camadas (HTTP → repositório → BD), com injeção de dependências.

## 3. A pipeline atual
O ficheiro é `.github/workflows/ci.yml`, no GitHub Actions. Corre em push para `main` e `sprint-2`, em PRs para `main` e manualmente.

- Usa Node.js 22 e um serviço PostgreSQL 17.
- Instala dependências com `npm ci --no-audit --no-fund`, usando o lockfile.
- Verifica a sintaxe com `node --check`.
- Corre `npm test`.

A instalação, a verificação de sintaxe e os testes passaram na execução associada à alteração de CI do commit `a675d47`. O parâmetro `--no-audit` significa que esta instalação não realiza uma auditoria de vulnerabilidades. Uma CI aprovada nestes passos não comprova SAST, DAST, deploy ou gates de IA.

## 4. Validação local de 11 de novembro de 2026
- API iniciada com a mensagem `SupportDesk API listening on port 3000`.
- `GET /ready` respondeu com `{"status":"ready","service":"supportdesk-api"}`.
- Ligação à base local `supportdesk_demo`, com a tabela `tickets` existente.
- Pedido de demonstração de ID 1 consultado antes e depois do reinício do backend, mantendo os dados.
- O reinício do backend e a nova resposta de prontidão foram confirmados manualmente pelo autor durante a validação.

**Limites da evidência:** a leitura posterior do pedido foi feita diretamente no PostgreSQL com `SELECT * FROM tickets WHERE id = 1;`. Não comprova, por si só, a leitura desse pedido através da API após reinício, nem um reinício do servidor PostgreSQL. As capturas foram partilhadas durante a validação e não estão anexadas a este ficheiro. Não publicar credenciais.

## 5. Pendências e pontos a rever face ao enunciado
A lacuna anterior de ausência de lockfile foi resolvida no âmbito validado: a CI instala com `npm ci`. A prontidão tem agora um endpoint próprio, `/ready`; `/health` mantém a função de liveness.

As restantes lacunas anteriormente identificadas não foram dadas como resolvidas nesta validação. Confirmar o estado atual e o âmbito de cada sprint antes de as encerrar:

1. **SAST e dependências:** verificar análise estática e controlo de vulnerabilidades; não confundir a instalação com uma auditoria.
2. **DAST:** verificar um gate contra a API em execução, por exemplo OWASP ZAP.
3. **Gates de IA:** revisão de código ou geração de testes, com configuração versionada e evidências exigidas pelo P2.
4. **Deploy:** verificar a estratégia e um ambiente de staging, por exemplo com Docker.
5. **Observabilidade:** métricas, logs, dashboard e alerta ou vista com *insight arquitetural*.
6. **Autenticação:** a ausência de autenticação estava identificada; não expor publicamente sem rever os controlos de acesso.
7. **Estado dos tickets:** estava identificada a ausência de endpoint para alterar o estado; confirmar a implementação atual antes de planear ou encerrar trabalho.
8. **Migrações:** permanecem descritas como manuais; rever a automatização separadamente do readiness.
9. **Processo:** rever o Architectural Feedback Log no Jira, causa raiz e correção estrutural das falhas da pipeline, registo do PO e evidências SCRUM.
10. **Encerramento:** rever o backlog, as evidências e as alterações da `sprint-2` antes de preparar integração em `main`. A validação técnica descrita não equivale ao encerramento de toda a sprint.
