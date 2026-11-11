# Serviço de autenticação — etapa 2

## Implementado neste conjunto
- Repositório SQL parametrizado de utilizadores e sessões, sobre a migração 002_auth_foundation.sql.
- Serviço login/authenticate/logout, independente do HTTP.
- Tokens aleatórios de 32 bytes, devolvidos uma vez no login; apenas o hash SHA-256 é enviado à persistência.
- Sessões de oito horas, verificadas na base a cada autenticação; sessões revogadas, expiradas ou de contas inativas não são aceites.
- Utilizadores inexistentes também passam por verificação scrypt com hash fictício para reduzir diferenças de tempo nessa etapa. Isto não garante tempo idêntico de toda a resposta.
- Limite de duas verificações de login simultâneas por instância do serviço, sem fila ilimitada. Não substitui limitação de tentativas por origem/conta.
- Respostas do serviço não incluem passwordHash ou outros dados de credenciais.

## Limites e validação pendente
Os seis testes novos usam repositório e verificador simulados. O hash real tem testes próprios em passwords.test.js. A execução da nova suite e a validação SQL contra PostgreSQL ainda não foram confirmadas; um teste simulado de sessão expirada não comprova a condição SQL de expiração.

O repositório createUser é um mecanismo interno, não uma rota de registo público. O chamador de provisionamento deve normalizar e validar email, nome, perfil e palavra-passe antes de o usar. Não criar contas nem aplicar migrações automaticamente ao arrancar.

Este conjunto não modifica server.js, não monta rotas HTTP e não protege ainda /tickets. Mantém a API experimental apenas local. A etapa 1 documentada em AUTH-IMPLEMENTATION.md continua como histórico; este ficheiro regista o avanço do serviço, não a conclusão da autenticação.

## Próxima integração
Provisionamento controlado; POST /auth/login, POST /auth/logout e GET /auth/me; limitação de tentativas; tratamento seguro de erros e tokens; testes HTTP e PostgreSQL. Antes de ativar o conjunto para utilização, ligar autorização dos pedidos e definir transporte seguro e gestão de sessão no frontend. Nunca colocar tokens em URLs nem guardá-los em logs. Para ambiente não local, exigir HTTPS.
