# ubi-xops-supportdesk

Projeto académico UBI Plataformas e Serviços X-Ops 2026/27. Aplicação de gestão de pedidos de suporte informático.

Equipa: Rui Machado e João Vitor.

## Links

- Site em produção: [https://ubi-xops-supportdesk.onrender.com/login](https://ubi-xops-supportdesk.onrender.com/login)
- API em produção: [https://supportdesk-api-k6r0.onrender.com](https://supportdesk-api-k6r0.onrender.com) (estado em `/ready`)

## Evolução

- Sprint 1: aplicação inicial, arquitetura, testes e pipeline básica.
- Sprint 2 (branch `sprint-2`): API com PostgreSQL, verificações de liveness e readiness, instalação reprodutível de dependências e validação automática e local. Estas verificações não equivalem ao encerramento de toda a sprint.
- Frontend (PR 10 a 12, integrados em `main`): aplicação React ligada à API, CI própria, publicação no Render e login com email e password.

## Backend

API Node.js/Express com PostgreSQL. O código encontra-se em `backend/`.

- `GET /health`: liveness.
- `GET /ready`: readiness. Na validação local respondeu com `status: ready` e `service: supportdesk-api`.
- `POST /tickets`: criação de pedidos.
- `GET /tickets?limit&offset`: listagem de pedidos.
- `GET /tickets/:id`: consulta de um pedido.

A configuração de arranque usa `DATABASE_URL` e `PORT`. O servidor PostgreSQL deve estar disponível; o pgAdmin e o SQL Shell são clientes e não precisam de permanecer abertos para a API funcionar. Não guardar credenciais no repositório, em capturas ou em logs.

Os comandos `npm` são executados num terminal, como o PowerShell, dentro de `backend/`, e não no SQL Shell (`psql`).

## Frontend

Aplicação React (Vite) em `frontend/`, para criar e consultar pedidos e, no lado do suporte, mudar o estado e responder.

- O browser fala só com a própria origem, em `/api/...`. Em desenvolvimento, o servidor do Vite encaminha para o backend; no Render, uma regra de rewrite faz o mesmo. Por isso o backend não precisa de CORS.
- O login pede email e password e chama `POST /auth/login`. O token devolvido segue em `Authorization: Bearer`. As contas são criadas no backend, com `backend/scripts/provision-user.js`; o frontend não contém credenciais.
- Instruções para correr localmente: `frontend/README.md`.

## CI

Workflow: `.github/workflows/ci.yml`.

- Executa em push para `main` e `sprint-2`, em pull requests para `main` e manualmente.
- Usa Node.js 22 e um serviço PostgreSQL 17.
- Instala dependências com `npm ci --no-audit --no-fund`, usando o lockfile. Esta instalação não executa uma auditoria de vulnerabilidades.
- Verifica a sintaxe e executa `npm test`.

## CI do frontend

Workflow: `.github/workflows/frontend-ci.yml`.

- Usa Node.js 22 e corre dentro de `frontend/`: `npm ci`, `npm run lint`, `npm test` (Vitest) e `npm run build`.
- Os testes cobrem a sessão, o cliente da API e a validação do formulário.
- Limite: o Semgrep (`security-gates.yml`) analisa apenas `backend/src`. O código do frontend não tem SAST próprio.

## Deploy do frontend

O frontend é um Static Site no Render, separado do serviço da API.

- Root Directory: `frontend`. Build: `npm ci && npm run build`. Publicação: `dist`.
- Regras de rewrite: `/api/*` para o backend (a API recebe o caminho sem o prefixo `/api`) e `/*` para `/index.html`, para as páginas internas sobreviverem a um refresh.
- Não há variáveis de ambiente do frontend no Render e nenhuma credencial vai para o JavaScript publicado.
- Limite: o deploy do frontend é feito pelo Render e não passa por um workflow do repositório. Não há verificação automática do site publicado depois do deploy.

## Validação de 11 de novembro de 2026

### Automática

Capturas da execução associada à alteração de CI do commit `a675d47` mostraram:

- Instalação com `npm ci` aprovada.
- Verificação de sintaxe aprovada.
- 17 testes aprovados; zero falhas, cancelados ou ignorados.
- Teste `PostgreSQL ticket API` executado com sucesso.

### Local

- Arranque com a mensagem `SupportDesk API listening on port 3000`.
- `GET /ready` respondeu com `status: ready` e `service: supportdesk-api`.
- A base `supportdesk_demo` contém a tabela `tickets`.
- O pedido de demonstração de ID 1 foi consultado antes e depois do reinício do backend, mantendo os dados. O reinício e a nova resposta de prontidão foram confirmados manualmente pelo autor durante a validação.

Limite da evidência: a consulta posterior do pedido foi feita diretamente no PostgreSQL com `SELECT * FROM tickets WHERE id = 1;`. Não se apresenta esta consulta como evidência de leitura do pedido através da API após o reinício, nem como teste de reinício do próprio PostgreSQL. As capturas foram partilhadas durante a validação e não estão anexadas a este ficheiro.

## Próximas revisões

- Atualizar `Resumo.md`, que ainda contém referências antigas ao lockfile, à CI e aos testes.
- Confirmar as evidências SCRUM e os registos de Architectural Feedback no Jira antes de encerrar a sprint.
- Rever o restante backlog e as alterações antes de preparar a integração em `main`.
- Segurança, gates de IA, deploy e observabilidade continuam a exigir verificação própria; os resultados acima não comprovam a sua implementação.
