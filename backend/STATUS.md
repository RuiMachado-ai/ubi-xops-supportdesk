# Estados e fecho — etapa 7

## Contrato
- GET /tickets/:id/status: autor ou técnico consulta ticketId, status, closedById e closedAt. Outros colaboradores recebem 404.
- PATCH /tickets/:id/status com JSON {"status":"in_progress"} ou {"status":"closed"}: apenas técnico ativo.
- Sequência estrita open -> in_progress -> closed. Não permite salto open -> closed, repetir a mesma transição ou reabrir; devolve 409 quando o estado atual não permite a transição. Destino inválido/campos extra: 400. Pedido inexistente: 404; sem sessão: 401; colaborador a alterar: 403.

Não exige atribuição prévia nem que o técnico seja o responsável atribuído: os técnicos gerem todos os pedidos, conforme o âmbito acordado. A atribuição e a mudança de estado são operações distintas. A atualização testa o estado anterior numa única instrução SQL e guarda o ID do técnico e a data ao fechar. Tentativas repetidas de fecho não alteram esses metadados. Não implementa histórico completo de transições.

O detalhe/listagem geral continua a mostrar status; os metadados de fecho estão no endpoint /status nesta etapa. Datas são serializadas em ISO UTC. Este conjunto também normaliza as datas da listagem de comentários para o mesmo formato usado na criação.

## Migração
006_ticket_closure.sql acrescenta colunas e restrição, preservando os pedidos. Permite manter pedidos legados já fechados sem metadados conhecidos, sem inventar autor ou data. Todos os novos fechos pela API preenchem os dois campos. Não constitui um trigger que impeça alterações diretas arbitrárias por administradores da base.

Aplicar uma vez depois das anteriores, com backup e ON_ERROR_STOP=1. O servidor passa a exigir esquema até 006. A publicação não executa SQL nem provisiona contas. Documentos de etapas anteriores são históricos.

## Validação pendente
Teste HTTP/PostgreSQL com schema isolado e autenticação simulada: sequência, permissões, entrada inválida, duas requisições de fecho concorrentes no HTTP, preservação dos metadados, privacidade e migração de pedido legado fechado. As consultas deste teste usam um único client; não substitui um teste de concorrência com múltiplas ligações PostgreSQL.

Não foi executado na preparação; confirmar CI e integração não ignorada, usando TEST_DATABASE_URL de base dedicada e descartável. Eliminação lógica, validação conjunta, migração e demonstração locais continuam pendentes.
