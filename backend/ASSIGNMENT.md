# Atribuição de pedidos — etapa 5

## Rotas montadas no servidor
- GET /tickets/:id/assignment: autor ou técnico consulta ticketId, assignedToId, assignedById e assignedAt. Sem atribuição, os três últimos campos são null. Outros colaboradores recebem 404.
- PATCH /tickets/:id/assignment com JSON {"assignedToId": 3}: apenas técnico; o destino deve ser um técnico ativo. Para assumir o pedido, enviar o próprio ID. Não aceita outros campos nem remoção de atribuição nesta etapa.
- Sem sessão: 401; colaborador a tentar atribuir: 403; identificadores inválidos: 400; pedido inexistente: 404; destino inválido/inativo: 422; pedido fechado: 409.

A operação guarda o responsável atual, quem atribuiu e a data. Reatribuição de pedido não fechado substitui esses metadados; não constitui um histórico completo. A atribuição não muda automaticamente o estado. Neste conjunto o detalhe/listagem geral ainda não inclui estes metadados: consultar o endpoint de assignment.

## Migração e segurança
004_ticket_assignment.sql acrescenta colunas anuláveis, referências a utilizadores e índice, preservando todos os pedidos. Aplicar uma vez, depois de 002/003, com backup e ON_ERROR_STOP=1. A publicação não aplica SQL. O arranque passa a exigir 004. Não recriar tabelas ou remover autenticação para contornar erros de migração.

A verificação do destino e a atualização ocorrem numa única instrução SQL parametrizada, que também verifica o técnico autor ativo e o pedido não fechado. O perfil do técnico vem da sessão, não do corpo enviado. Atualizações simultâneas válidas usam a última escrita; controlo de versão otimista não está implementado.

## Evidências pendentes
O novo teste PostgreSQL/HTTP aplica 001 a 004 num schema aleatório isolado, usa autenticação simulada e o repositório SQL real. Verifica permissões, destino inativo/não técnico, campos inválidos, metadados, isolamento entre colaboradores, inexistência e pedido fechado. Não comprova login real; esse fluxo tem teste próprio. Só executar com TEST_DATABASE_URL para base descartável com permissão de criar schemas.

Não executado durante a preparação; confirmar resultado real de CI e que o teste não foi ignorado. Migração e demonstração locais ainda pendentes. Os documentos das etapas anteriores são históricos; o esquema exigido pelo arranque agora vai até 004. Comentários, transições/fecho e eliminação lógica continuam pendentes.
