# Integração de autenticação e autoria — etapa 4

## Mudança de comportamento
Este conjunto monta /auth/login, /auth/logout e /auth/me no servidor e exige sessão em todas as rotas /tickets. Colaboradores consultam apenas pedidos próprios; técnicos consultam todos, incluindo pedidos legados sem autor. A identidade vem da sessão, nunca de creatorId ou role enviados pelo cliente. Pedidos de outro colaborador devolvem 404 para não revelar a sua existência.

Os documentos AUTH-IMPLEMENTATION.md, AUTH-SERVICE.md e AUTH-HTTP.md descrevem etapas anteriores; as notas de rotas ainda não montadas são históricas. Esta etapa ativa a montagem no código, mas ainda requer migração e validação antes de uso local.

## Base de dados e arranque
A nova migração 003_ticket_creator.sql acrescenta creator_id anulável e índice. Não apaga nem atribui automaticamente os pedidos antigos. Aplicar 001 apenas numa instalação nova; depois 002 e 003 uma única vez, por ordem, com backup e ON_ERROR_STOP=1. Não executar novamente migrações já aplicadas. A publicação não executa SQL.

O arranque verifica tabelas e colunas necessárias. Sem 002/003, falha de forma explícita; não contornar removendo autenticação. Após as migrações, provisionar contas com o comando documentado em AUTH-HTTP.md, sem passwords em claro no histórico ou capturas.

O servidor escuta apenas em 127.0.0.1. Esta decisão mantém a utilização local enquanto transporte, frontend e deployment não são validados. Para aceder manualmente, preferir http://127.0.0.1:3000. /health e /ready continuam públicos; /tickets exige Authorization: Bearer TOKEN.

## Implementação e limites
scoped-ticket-repository.js é o repositório usado pelo servidor, com filtros SQL por utilizador autenticado. ticket-repository.js e createApp continuam como componentes de baixo nível para os testes legados; não os montar diretamente num servidor de utilização, pois não fornecem autenticação. createService falha fechado se auth não estiver configurado.

Foi acrescentado creatorId às respostas. O servidor associa novos pedidos ao utilizador autenticado, incluindo quando o pedido é criado por um técnico. Não existe neste conjunto operação de criar em nome de outro utilizador ou atribuir autor a pedidos legados.

Quatro testes de autorização HTTP e um teste PostgreSQL/HTTP integrado foram acrescentados. Este último aplica 001/002/003 num schema aleatório isolado e verifica login, autoria, isolamento entre colaboradores, visibilidade dos técnicos, pedido legado e logout. TEST_DATABASE_URL deve apontar exclusivamente para base dedicada e descartável com permissão para criar schemas. Não executar contra dados a preservar.

A suite nova ainda não foi executada na preparação deste conjunto; confirmar CI e integrações não ignoradas. Resultados anteriores não validam automaticamente este código. Teste manual de provisionamento e migração local ainda pendentes.

Atribuição a técnicos, comentários, transições de estado, fecho e eliminação lógica continuam por implementar. O backend completo ainda não está concluído.
