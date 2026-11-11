# SupportDesk API - Sprint 2

API experimental sem autenticação. Não expor publicamente nem usar dados pessoais reais.

## Execução
Requer Node.js >=22 e PostgreSQL. Num terminal, dentro de backend/, executar:

```text
npm ci --no-audit --no-fund
```

O lockfile está versionado. Este comando não executa uma auditoria de vulnerabilidades.

Configurar DATABASE_URL no ambiente do processo, sem guardar credenciais no código. Na primeira instalação, aplicar sql/001_create_tickets.sql com psql, usando host, utilizador e base adequados e a opção -v ON_ERROR_STOP=1. A migração é manual; não recriar a base existente para reiniciar a API.

Executar npm start. PORT é opcional e assume 3000. Consultar VERIFY-INCREMENT.md para os passos Windows e de aceitação.

## Contrato HTTP
- GET /health: liveness; não consulta a base de dados.
- GET /ready: verifica acesso à tabela tickets; devolve 200 com status ready ou 503 com status not_ready, sem detalhes internos.
- POST /tickets: recebe title (1-160 caracteres), description (1-5000), affectedService (1-160), category (hardware/software/access/network) e priority (low/medium/high). Os limites dos textos são aplicados depois de trim. Devolve 201, Location e o pedido com status open.
- GET /tickets: devolve um array, ordenado por id descendente; limit de 1 a 100 (predefinição 50) e offset inteiro não negativo (predefinição 0).
- GET /tickets/:id: devolve o pedido ou 404; identificadores inválidos devolvem 400.

Campos de resposta: id, title, category, description, affectedService, priority, status e createdAt. Pedidos inválidos devolvem 400; JSON acima do limite de 32 kb devolve 413; erros internos não expõem detalhes da base de dados.

## Testes e CI
Executar npm test. Para incluir a integração PostgreSQL, definir TEST_DATABASE_URL para uma base dedicada e descartável. Sem essa variável, a integração é ignorada. Nunca usar a base de demonstração com dados a preservar, produção ou uma base partilhada. Os testes criam o esquema e revertem os registos, mas alterações de esquema e sequência podem persistir.

A CI usa PostgreSQL temporário com autenticação trust apenas para testes; não usar trust em deployment. Instala com npm ci, verifica sintaxe e executa os testes. A execução associada ao commit a675d47, apresentada em 11/11/2026, mostrou 17 testes aprovados e zero falhas, cancelados ou ignorados. Isto não confirma automaticamente execuções de commits posteriores.

## Limites
Não inclui frontend, autenticação, alteração do estado, atribuição a técnicos, comentários ou notificações. A integração com o frontend será validada quando o respetivo código estiver disponível. Segurança SAST/DAST, gates de IA, deploy e observabilidade exigem trabalho e evidências próprios. Não declarar toda a história SCRUM-2 ou a sprint concluídas apenas com a validação do backend.
