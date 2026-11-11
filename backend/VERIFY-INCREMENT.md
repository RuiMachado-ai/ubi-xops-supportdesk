# Verificar o incremento SupportDesk

## Ambito
Criar, listar e consultar pedidos com PostgreSQL, validacao e testes. Sem frontend, autenticacao, deployment ou certificacao de seguranca. Usar apenas dados ficticios e acesso local. Nao fechar SCRUM-2/SCRUM-3 apenas por existir este documento.

## Arranque Windows
Requer Node.js >=22, PostgreSQL e a branch sprint-2. Na pasta backend executar npm install. O lockfile e a migracao para npm ci continuam pendentes; nao apresentar instalacoes como integralmente reproduziveis.

Na primeira instalacao, criar uma base de demonstracao e aplicar sql/001_create_tickets.sql com psql -v ON_ERROR_STOP=1 -f sql/001_create_tickets.sql, indicando host, utilizador e base. O esquema nao e aplicado automaticamente pelo servidor. Nao eliminar a base existente nem executar testes sobre dados reais.

No PowerShell, na pasta backend, executar primeiro esta linha isolada e introduzir a senha quando pedido:

```powershell
$securePassword = Read-Host 'Senha PostgreSQL' -AsSecureString
```

Depois executar o bloco completo:

```powershell
& {
  $credential = New-Object System.Management.Automation.PSCredential('postgres', $securePassword)
  $password = $credential.GetNetworkCredential().Password
  if ([string]::IsNullOrEmpty($password)) { throw 'Senha vazia' }
  $encoded = [uri]::EscapeDataString($password)
  $env:DATABASE_URL = "postgresql://postgres:${encoded}@localhost:5432/supportdesk_demo"
  npm start
}
```

Adaptar host, porta, utilizador e base a instalacao. Nao imprimir DATABASE_URL nem publicar senhas. A variavel existe apenas nessa sessao. Manter este terminal aberto.

## Demonstracao em segundo PowerShell
Pode estar em qualquer pasta.

```powershell
Invoke-RestMethod http://localhost:3000/health
$body = @{ title='Demo'; description='Pedido ficticio'; affectedService='Rede'; category='network'; priority='medium' } | ConvertTo-Json
$ticket = Invoke-RestMethod -Method Post -Uri http://localhost:3000/tickets -ContentType 'application/json' -Body $body
$ticket | ConvertTo-Json
Invoke-RestMethod http://localhost:3000/tickets | ConvertTo-Json -Depth 5
Invoke-RestMethod "http://localhost:3000/tickets/$($ticket.id)" | ConvertTo-Json
```

Esperado: health 200; criacao 201, id e status open; listagem e detalhe 200. Health confirma liveness, nao consulta PostgreSQL. A criacao e consulta verificam o fluxo de armazenamento.

Validacao: enviar POST /tickets com {} deve devolver 400; GET /tickets/abc devolve 400; um id valido inexistente devolve 404. Nao assumir que o id 1 esta livre ou e o pedido acabado de criar.

Persistencia: guardar o id, parar apenas o servidor Node com Ctrl+C, iniciar novamente no mesmo terminal com npm start e consultar o mesmo id. Registar o resultado observado, nao presumir que foi verificado.

## Testes
Executar npm test. Os testes de API com repositorio simulado nao comprovam integracao PostgreSQL. Para incluir a integracao, configurar TEST_DATABASE_URL para uma base dedicada e descartavel antes de executar npm test. Sem essa variavel, o teste de integracao e ignorado. Nunca apontar TEST_DATABASE_URL para supportdesk_demo com dados a preservar, producao ou uma base partilhada.

Os testes de integracao existentes criam esquema, usam transacao e revertem registos; alteracoes de esquema e sequencia podem persistir. Na CI usar PostgreSQL efemero. Guardar URL da execucao, commit e resultados; nao declarar testes aprovados sem consultar a execucao.

## Estado de conclusao
Este commit acrescenta cobertura HTTP e instrucoes. Continuam pendentes: confirmar resultados Actions, lockfile validado e npm ci, verificacao separada de readiness PostgreSQL e validacao humana final. SAST/DAST, gates de IA, autenticacao e deployment nao estao incluidos neste incremento. Nao registar reunioes, revisao humana ou incidentes P1 que nao ocorreram.
