# Comentários dos pedidos — etapa 6

## Rotas autenticadas
- POST /tickets/:id/comments com JSON {"body":"Mensagem"}: autor do pedido ou técnico cria comentário; resposta 201 com id, ticketId, authorId, body e createdAt.
- GET /tickets/:id/comments?limit=50&offset=0: devolve array por id ascendente. limit de 1 a 100 e offset inteiro não negativo. Lista vazia só para pedido acessível sem comentários ou página sem resultados.
- Outros colaboradores e pedidos inexistentes: 404. Sem sessão: 401. Campos/identificadores/paginação inválidos: 400. JSON acima de 32 kb: 413. Erros internos não expõem SQL ou credenciais.

O autor vem da sessão e a data da base. O corpo é aparado nas extremidades e limitado a 1-5000 unidades de comprimento JavaScript na API; a base também impõe um limite de 5000 caracteres. Não aceita campos adicionais, incluindo authorId. Apenas texto: o frontend deve renderizar como texto, não como HTML.

Os comentários são visíveis ao autor do pedido e aos técnicos, sem notas internas. Este conjunto não acrescenta edição, remoção, anexos ou notificações. Não bloqueia comentários apenas por o pedido estar fechado; essa restrição não foi acordada. A eliminação lógica futura deverá ocultar também os comentários nas consultas normais, sem apagar os registos.

## Migração e arranque
005_ticket_comments.sql cria tabela e índice, sem alterar ou apagar pedidos existentes. Aplicar uma vez depois das migrações anteriores, com backup e ON_ERROR_STOP=1. O arranque passa a exigir esquema até 005. A publicação não executa SQL e não provisiona contas.

## Teste e limites
O teste integrado aplica 001 a 005 num schema aleatório, com autenticação simulada e SQL real. Verifica autor, data, paginação, leitura/escrita por perfis, conteúdo inválido, tentativa de falsificar autor e ausência de gravações indevidas. Não substitui o teste de login real. Requer TEST_DATABASE_URL para base dedicada descartável com permissão para criar schemas; nunca usar dados a preservar.

Testes não executados durante a preparação; confirmar CI e integração não ignorada. Documentos das etapas anteriores são históricos. Transições de estado/fecho e eliminação lógica continuam pendentes, assim como validação conjunta e migrações locais.
