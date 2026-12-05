# Autenticação e expansão funcional — implementação por etapas

## Âmbito confirmado por Rui em 11/11/2026
- Contas de colaboradores e técnicos, provisionadas de forma controlada, sem registo público.
- Login e logout; colaborador consulta apenas os seus pedidos; técnicos gerem todos.
- Criar/guardar, listar e consultar pedidos com autor autenticado.
- Atribuição de pedidos a técnicos; comentários com autor e data.
- Evolução open -> in_progress -> closed, registando quem fechou e quando.
- Eliminação lógica com autor e data: colaborador elimina apenas pedido seu ainda aberto e não atribuído; técnico pode eliminar qualquer pedido. Pedidos eliminados não aparecem nas consultas normais; conservar registos e comentários.
- Não apagar os pedidos existentes na migração. Pedidos legados sem autor exigem tratamento explícito, nunca atribuição automática a um colaborador arbitrário.

## Etapa 1 — fundação, ainda sem login HTTP
Este conjunto acrescenta passwords.js, testes e a migração 002_auth_foundation.sql. Não muda as rotas existentes, que continuam sem autenticação. Não expor a API publicamente.

As palavras-passe usam scrypt assíncrono com N=131072, r=8, p=1, salt aleatório de 16 bytes e chave de 64 bytes. O identificador scrypt-v1 fixa os parâmetros; os hashes não aceitam parâmetros arbitrários. A comparação usa timingSafeEqual. Novas palavras-passe têm pelo menos 12 caracteres e no máximo 1024 bytes UTF-8, sem trim nem truncagem.

A tabela users prevê email normalizado, nome, hash, perfil e estado ativo. user_sessions prevê apenas hash SHA-256 do token aleatório, validade e revogação. A geração e validação de tokens ainda não estão implementadas nesta etapa; nunca guardar tokens de sessão em claro na base.

## Aplicação da migração
A publicação deste ficheiro não executa SQL. Antes de aplicar, fazer backup e confirmar a base de destino. Aplicar 001_create_tickets.sql numa instalação nova e depois 002_auth_foundation.sql uma única vez, usando psql com ON_ERROR_STOP=1. A segunda migração é transacional e não altera nem elimina tickets. Não é idempotente: se users ou user_sessions já existirem, parar e rever o esquema; não apagar tabelas para contornar o erro.

Não aplicar na base de demonstração até ser necessário para a etapa integrada. A CI atual não executa automaticamente esta nova migração; a validação PostgreSQL desta etapa está pendente.

## Validação e etapas seguintes
Os quatro novos testes de palavras-passe são executados por npm test. Não foram executados durante a preparação deste conjunto; aguardar o resultado real da CI, sem reutilizar a contagem anterior de 17 testes como resultado atual.

Próximos conjuntos: repositório de utilizadores e sessões; provisionamento local sem senhas no código; login/logout e consulta da sessão; limitação de tentativas e regras de transporte; autorização nas rotas; associação de autores; atribuição, comentários, estados e eliminação lógica; migrações e testes PostgreSQL; integração com frontend.

Não considerar autenticação, autorização ou o backend completo concluídos apenas pela existência desta fundação.
