# Correção do contrato de estados — 11/11/2026

## Evidência e defeito identificado
A captura mais recente da CI apresenta 41 testes, 39 aprovados e 2 falhados, sem ignorados. O teste de estados avançou da linha que esperava 409 para a transição válida que esperava 200, mas recebeu 500. A outra falha ainda não foi apresentada integralmente; não presumir a sua causa.

A revisão confirmou um defeito concreto: o estado in_progress tem 11 caracteres, enquanto a definição inicial usava VARCHAR(10). A primeira correção de tipagem também usou casts varchar(10), que podem truncar o valor e provocar violação do CHECK. Não foi obtido o SQLSTATE da execução; distinguir o defeito confirmado no código da confirmação final do diagnóstico pelos testes.

## Correção
- A definição 001 passa a VARCHAR(20) para instalações novas e suites que criam esquemas do zero. Isto não atualiza bases existentes; não repetir 001 para as corrigir.
- As expressões da consulta de transição passam a casts text explícitos, sem truncagem por comprimento. O CHECK continua a restringir os valores permitidos e as regras de transição não mudam.
- A migração 008 atualiza bases já migradas até 007. Remove temporariamente a vista tickets, alarga a coluna da tabela física ticket_records e recria a mesma vista filtrada, numa transação. Não elimina linhas nem comentários e não usa CASCADE.

## Aplicação local pendente
Não foi executado SQL durante a publicação. Antes da migração: backup, confirmar destino, migrações já aplicadas e janela de manutenção com a API parada. Aplicar apenas as pendentes, por ordem, com ON_ERROR_STOP=1; 008 requer 007. Se existirem vistas dependentes ou permissões personalizadas, rever o plano e preservar os respetivos grants antes de executar: recriar a vista não conserva automaticamente grants personalizados. Não contornar uma falha com DROP CASCADE ou apagar tabelas.

O probe atual do servidor verifica os objetos até 007, mas não a largura da coluna. Não interpretar arranque ou /ready como prova de aplicação de 008.

## Validação
O teste novo recria explicitamente o esquema antigo de dez caracteres num schema isolado, aplica a atualização, verifica a largura, transições completas, preservação de pedido/comentário e filtro de eliminados. Os testes HTTP de estados e eliminação continuam com as mesmas expectativas. A preparação não executou os testes; confirmar a nova CI, sem declarar as duas falhas resolvidas antecipadamente.

Este defeito expõe uma incompatibilidade entre o enum do domínio e a capacidade do armazenamento. Registar no Jira como Architectural Feedback com URL da execução, commit e causa/correção confirmadas quando disponíveis; este documento não cria nem atualiza tarefas Jira.
