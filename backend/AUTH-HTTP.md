# Autenticação HTTP e provisionamento — etapa 3

## Estado
Módulo createAuthRouter pronto para montagem em /auth, mas ainda NÃO montado em server.js. As rotas de pedidos continuam sem proteção nesta etapa; apenas uso local. Não declarar login utilizável no servidor principal ou autenticação completa.

## Contrato implementado no módulo
- POST /auth/login com JSON email/password: 200 com token, expiresAt e user; credenciais recusadas: 401 genérico; campos inválidos: 400.
- GET /auth/me com Authorization: Bearer TOKEN: 200 com user ou 401. Tokens em URLs não são aceites.
- POST /auth/logout com o mesmo cabeçalho: revoga a sessão; 204 idempotente mesmo sem sessão válida.
- Cache-Control: no-store; JSON limitado a 4 kb; erro interno genérico; serviço ocupado: 503 com Retry-After.
- Limite de cinco tentativas por IP e por email em quinze minutos, incluindo sucessos. Memória limitada a 2048 chaves; saturação recusa novas tentativas. O limite é por instância, reinicia com o processo e não substitui um controlo partilhado em produção. Não ativar trust proxy indiscriminadamente.

O middleware requireAuthentication exportado pode proteger rotas futuras. Falhas da base propagam para o tratamento de erros da aplicação, não são convertidas em acesso autorizado.

## Provisionamento local controlado
Depois de backup e aplicação explícita da migração 002 na base correta, executar node scripts/provision-user.js a partir de backend/. Requer DATABASE_URL e variáveis PROVISION_EMAIL, PROVISION_NAME, PROVISION_ROLE (collaborator/technician) e PROVISION_PASSWORD. Nunca colocar a senha em argumentos, código, capturas ou comandos literais guardados no histórico. Introduzir de forma mascarada e transferir apenas para o ambiente temporário do processo; limpar PROVISION_PASSWORD no terminal num bloco finally após execução, inclusive em caso de falha. O script elimina a variável da sua própria cópia do ambiente, não da janela PowerShell que o iniciou.

Não há registo público, contas predefinidas ou criação automática ao arrancar. O comando cria uma conta; não atualiza uma conta existente. Email duplicado falha sem expor detalhes de credenciais. O acesso à base e à máquina de provisionamento deve ficar restrito. Não executar o comando antes da fase de integração local.

## Testes e próximas etapas
Quatro testes HTTP novos usam serviço simulado. O teste PostgreSQL novo aplica 002 num schema aleatório isolado, usa o hash real e verifica login, revogação, expiração e conta inativa. Só executa com TEST_DATABASE_URL; requer permissão para criar/apagar schemas e elimina apenas o schema de teste gerado. Usar exclusivamente base dedicada e descartável, nunca a base de demonstração nem produção.

A preparação destes ficheiros não executou os testes. Confirmar a CI e se a integração não foi ignorada. Provisionamento CLI ainda exige teste manual controlado. Próximo conjunto: associação de autores e autorização de tickets, integração no servidor principal e testes do fluxo completo. Atribuição, comentários, transições e eliminação lógica seguem pendentes.
