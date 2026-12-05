# Liveness e readiness

GET /health continua a confirmar apenas que a aplicacao responde.

GET /ready executa SELECT id FROM tickets LIMIT 0 no PostgreSQL. Responde 200 com status ready se a consulta terminar, ou 503 com status not_ready se falhar ou exceder o limite de resposta de 3 segundos. Nao altera dados e nao devolve erros internos ou credenciais. A resposta nao deve ser armazenada em cache.

O servidor configura connectionTimeoutMillis=5000, statement_timeout=2500 e query_timeout=3000. O limite HTTP nao cancela sozinho uma operacao do driver; os limites de ligacao e consulta limitam separadamente esse trabalho.

Esta verificacao confirma conectividade e acesso de leitura a coluna id da tabela tickets; nao garante permissoes de escrita, integridade completa do esquema ou seguranca. Criar e consultar um pedido continua a ser necessario para validar o fluxo funcional.

No navegador: http://localhost:3000/ready
No PowerShell: Invoke-RestMethod http://localhost:3000/ready

Aplicar o esquema antes de esperar readiness positiva. Se PostgreSQL falhar durante o arranque, o comportamento existente mantem-se: o processo termina sem abrir o servidor HTTP. Se falhar depois de arrancar, /health pode continuar a responder e /ready devolve 503.

Os tres testes deste commit usam uma funcao de verificacao simulada: sucesso, erro e timeout. Ainda e necessario confirmar a execucao Actions deste commit e verificar o endpoint com PostgreSQL real. O lockfile versionado e npm ci continuam pendentes. Este documento complementa VERIFY-INCREMENT.md e atualiza a pendencia de implementacao de readiness: implementacao preparada, validacao ainda pendente.
