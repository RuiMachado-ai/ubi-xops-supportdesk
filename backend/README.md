# SupportDesk API

API do SupportDesk (gestão de pedidos de suporte informático interno para pequenas empresas), em Node.js/Express com PostgreSQL. Projeto académico de Plataformas e Serviços X-Ops. Não expor publicamente nem usar dados pessoais reais antes de rever a segurança e o deploy.

## Execução
Requer Node.js >=22 e PostgreSQL. Dentro de backend/, executar:

```text
npm ci --no-audit --no-fund
```

O lockfile está versionado. Este comando não executa uma auditoria de vulnerabilidades.

Configurar DATABASE_URL no ambiente do processo, sem guardar credenciais no código. As migrações em sql/ (001 a 008) são manuais: aplicar, uma vez cada e por ordem, apenas as que faltam, com psql e a opção -v ON_ERROR_STOP=1, depois de fazer cópia de segurança. Não recriar a base existente nem usar DROP CASCADE para contornar erros. O ficheiro scripts/provision-user.js existe para criar utilizadores; ver a documentação de autenticação.

Executar npm start. PORT é opcional e assume 3000. Consultar VERIFY-INCREMENT.md para os passos de aceitação.

## Contratos HTTP
- GET /health: liveness; não consulta a base de dados.
- GET /ready: verifica o acesso à base de dados; 200 com ready ou 503 com not_ready, sem detalhes internos.
- Os contratos de cada incremento estão documentados em AUTH-HTTP.md, AUTHORIZATION.md, ASSIGNMENT.md, COMMENTS.md, STATUS.md e SOFT-DELETE.md. As rotas de pedidos exigem sessão; consultar esses documentos antes de assumir o contrato original do Sprint 2.

## Testes e CI
Executar npm test. Para incluir a integração PostgreSQL, definir TEST_DATABASE_URL para uma base dedicada e descartável; sem essa variável, a integração é ignorada. Nunca usar uma base com dados a preservar, produção ou partilhada.

A CI tem dois workflows. O Backend CI (ci.yml) usa PostgreSQL temporário com autenticação trust apenas para testes, instala com npm ci, verifica a sintaxe e executa os testes. O Security gates (security-gates.yml) corre uma análise estática com Semgrep e uma revisão por IA com um modelo local (Ollama), cuja configuração está versionada em .github/ai/ (modelo, digest, versão do Ollama, parâmetros, limiar e modo). Em push, a revisão por IA corre três vezes sobre o mesmo commit e o resumo da execução compara os resultados. O número de testes varia com cada commit; consultar a execução correspondente em vez de confiar em valores escritos aqui.

## Limites
Sem frontend. DAST, deploy automatizado e observabilidade estão em desenvolvimento. A gate de IA está em modo consultivo, porque um modelo pequeno pode produzir falsos positivos.
