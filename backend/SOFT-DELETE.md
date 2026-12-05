# Eliminação lógica — etapa 8

## Regra acordada e rota
DELETE /tickets/:id exige sessão. Colaborador elimina apenas pedido seu em open e sem técnico atribuído; técnico pode eliminar qualquer pedido visível, incluindo fechado ou legado sem autor. Sucesso: 204 sem corpo. Outro autor, inexistente ou já eliminado: 404. Pedido próprio não elegível: 409. ID inválido: 400. Conta entretanto inativa ou sem o perfil da sessão: 403.

A operação só guarda deleted_by_id e deleted_at; não apaga registos, comentários, atribuição ou dados de fecho. Repetir após sucesso devolve 404 e não substitui a autoria/data da eliminação. Não há recuperação ou purga pública nesta etapa.

## Decisão de persistência e impacto da migração 007
007_ticket_soft_delete.sql renomeia a tabela física tickets para ticket_records e cria tickets como vista simples atualizável com filtro deleted_at IS NULL e CHECK OPTION. Todos os repositórios normais continuam a usar tickets: listagem, detalhe, autoria, atribuição, comentários e estados deixam de encontrar pedidos eliminados. Apenas o repositório de eliminação usa ticket_records para marcar o registo.

As chaves estrangeiras existentes dos comentários continuam a referenciar a mesma tabela física renomeada, preservando relações. A criação de pedidos e as atualizações normais passam pela vista. Migrações futuras que precisem de ALTER TABLE ou novas referências físicas devem usar ticket_records, não a vista tickets. O objeto tickets deixa de ser uma tabela: atualizar procedimentos de administração que dependam desse tipo de objeto. Não repetir 001 nem migrações anteriores numa instalação já migrada.

A vista centraliza o filtro, mas não é uma barreira contra acesso SQL privilegiado. A API não fornece DELETE físico nem rota de acesso a eliminados; uma conta administrativa da base pode consultar/alterar a tabela física. Privilégios mínimos e retenção/purga para produção exigem revisão separada. Comentários permanecem na base mas não são devolvidos pelas rotas normais quando o pedido está eliminado.

## Aplicação e teste
Aplicar 007 uma única vez após 001-006, com backup e ON_ERROR_STOP=1. A publicação não executa SQL. O servidor passa a exigir o esquema até 007; manter apenas uso local até validação. Não recriar tabelas para resolver erros e não tentar rollback destrutivo sem plano de restauro.

O teste integrado aplica 001-006, cria pedido e comentário, aplica 007 e verifica preservação dos dados, permissões, ausência em todas as leituras normais, bloqueio de novas operações sobre eliminados, autoria/data, repetição e criação/atribuição/fecho através da vista. Usa SQL real e autenticação simulada; não substitui teste de login real. Requer TEST_DATABASE_URL de base dedicada descartável com permissão de criar schemas.

Não executado na preparação; confirmar CI e integrações não ignoradas. A implementação das funcionalidades acordadas fica sujeita à revisão e validação conjunta, testes de login real com o fluxo completo, migrações/provisionamento locais e contrato consolidado para o frontend. Não declarar o backend completo validado só por publicar este conjunto.
