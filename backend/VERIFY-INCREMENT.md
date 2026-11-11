# Verificar o incremento SupportDesk

## Âmbito
Criar, listar e consultar pedidos com PostgreSQL, validação e testes. Apenas dados fictícios e acesso local. Não fechar SCRUM-2/SCRUM-3 apenas por este documento existir; os critérios de frontend continuam separados.

## Arranque Windows
Requer Node.js >=22, PostgreSQL ativo e a branch sprint-2. Abrir PowerShell, não SQL Shell (psql). Na pasta backend/, executar npm ci --no-audit --no-fund. O lockfile está versionado; esta instalação não faz auditoria de vulnerabilidades.

Na primeira instalação, criar uma base de demonstração e aplicar sql/001_create_tickets.sql com psql -v ON_ERROR_STOP=1 -f sql/001_create_tickets.sql, indicando host, utilizador e base. O esquema não é aplicado automaticamente pelo servidor. Não eliminar nem recriar uma base existente para repetir a demonstração.

No PowerShell, executar primeiro esta linha isolada e introduzir a senha:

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
  $env:PORT = '3000'
  npm start
}
```

Adaptar a ligação à instalação. Não imprimir DATABASE_URL nem publicar senhas. Manter este terminal aberto; a configuração é da sessão.

## Demonstração num segundo PowerShell
A criação abaixo grava um pedido fictício na base de demonstração.

```powershell
Invoke-RestMethod http://localhost:3000/health
Invoke-RestMethod http://localhost:3000/ready
$body = @{ title='Demo'; description='Pedido fictício'; affectedService='Rede'; category='network'; priority='medium' } | ConvertTo-Json
$ticket = Invoke-RestMethod -Method Post -Uri http://localhost:3000/tickets -ContentType 'application/json' -Body $body
$ticket | ConvertTo-Json
Invoke-RestMethod http://localhost:3000/tickets | ConvertTo-Json -Depth 5
Invoke-RestMethod "http://localhost:3000/tickets/$($ticket.id)" | ConvertTo-Json
```

Esperado: health e ready 200; criação 201 com id, Location e status open; listagem e detalhe 200. Para verificar códigos e cabeçalhos, usar um cliente HTTP que os apresente; o JSON isolado não comprova o código recebido.

Verificações negativas: POST /tickets com {} deve devolver 400; GET /tickets/abc deve devolver 400; um identificador válido comprovadamente inexistente deve devolver 404. Não presumir que o id 1 está livre.

Persistência: guardar o id, parar apenas o backend com Ctrl+C no primeiro terminal, iniciar novamente no mesmo terminal com npm start, verificar /ready e consultar o mesmo id pela API. Não parar nem recriar PostgreSQL neste teste.

## Testes
Executar npm test. Configurar TEST_DATABASE_URL apenas para uma base dedicada e descartável se for incluir a integração. Sem a variável, a integração é ignorada. Os testes com repositório simulado não comprovam PostgreSQL. A integração cria esquema e reverte registos; alterações de esquema e sequência podem persistir. Nunca apontar os testes para dados a preservar.

## Evidências observadas em 11/11/2026
- CI associada à alteração a675d47: instalação npm ci e sintaxe aprovadas; 17 testes aprovados, zero falhas, cancelados ou ignorados, incluindo PostgreSQL ticket API.
- Arranque local confirmado na porta 3000 e /ready com status ready e service supportdesk-api.
- Reinício do backend confirmado manualmente por Rui, mantendo PostgreSQL ativo.
- Pedido ID 1 consultado diretamente na base e, posteriormente, pela API; detalhe e listagem devolveram o mesmo registo, com status open e os restantes campos.

As capturas foram partilhadas na conversa e não estão anexadas a este documento. Os corpos JSON confirmam os dados apresentados, não uma captura dos códigos HTTP. Esta validação não inclui reinício do PostgreSQL, integração com frontend ou certificação de segurança. Atualizar as evidências no Jira sem inventar reuniões, revisão humana ou incidentes P1. Confirmar cada nova execução de CI antes de a declarar aprovada.
