# Observabilidade do SupportDesk (SCRUM-30)

Este documento descreve a camada de observabilidade da API, o dashboard e o alerta que a explicam, e a propriedade arquitetural que a camada revela. O enunciado exige pelo menos um alerta ou vista que mostre uma conclusão arquitetural (por exemplo, um gargalo ou uma dependência inesperada entre componentes).

## Estado

| Item | Estado |
|---|---|
| Endpoint `/metrics` em produção, protegido por token | Feito (PR #5) |
| Recolha no Grafana Cloud (Metrics Endpoint) | Feito |
| Dashboard | Feito |
| Alertas (3 regras, notificação por email) | Feito |
| Teste de disparo de um alerta | Feito (09/12/2026) |
| Evidências (capturas de ecrã) | Guardadas pela equipa fora do repositório |

## Endpoint `/metrics`

- URL: `GET /metrics` na API de produção.
- Formato: texto Prometheus (`text/plain; version=0.0.4`).
- Autenticação: cabeçalho `Authorization: Bearer <METRICS_TOKEN>`. O token é uma variável de ambiente no Render e nunca é guardado no repositório.
- Sem token configurado o endpoint responde 404; com token errado responde 401.
- As métricas vivem em memória. Reiniciam a zero em cada deploy ou reinício; as funções `rate()` e `increase()` do Prometheus tratam esses reinicios.

### Métricas expostas

| Métrica | Tipo | Significado |
|---|---|---|
| `supportdesk_http_requests_total{method,route,status}` | counter | Pedidos HTTP por método, rota e código. |
| `supportdesk_http_request_duration_seconds{method,route}` | histogram | Latência por rota. Buckets: 0,01 / 0,025 / 0,05 / 0,1 / 0,25 / 0,5 / 1 / 2,5 / 5 s. |
| `supportdesk_db_up` | gauge | 1 se a última sonda à base de dados passou, 0 se falhou. |
| `supportdesk_db_probe_duration_seconds` | gauge | Duração da última sonda à base de dados. |
| `supportdesk_db_probe_failures_total` | counter | Número acumulado de sondas falhadas. |
| `supportdesk_db_pool_connections{state}` | gauge | Ligações do pool: `total`, `idle` e `waiting`. |
| `process_uptime_seconds` | gauge | Tempo desde o arranque do processo. |

As rotas são normalizadas em `/health`, `/ready`, `/auth`, `/tickets` e `other`, e os identificadores numéricos passam a `:id`. Isto mantém a cardinalidade baixa, bem abaixo do limite de séries ativas do plano gratuito do Grafana Cloud.

## Recolha

O Grafana Cloud recolhe as métricas com a integração Metrics Endpoint, sem agente nem infraestrutura adicional. A integração faz um pedido ao URL de 60 em 60 segundos e exige autenticação Basic ou Bearer, o que é compatível com o `/metrics` protegido.

Configuração do scrape job: URL `https://supportdesk-api-k6r0.onrender.com/metrics`, autenticação Bearer (sem escrever o prefixo "Bearer"), intervalo de 1 minuto.

## Dashboard "SupportDesk — saúde e dependência da BD"

Painéis e as consultas PromQL de cada um:

1. Pedidos por segundo por rota: `sum by (route) (rate(supportdesk_http_requests_total[5m]))`.
2. Taxa de erros 5xx: `sum(rate(supportdesk_http_requests_total{status=~"5.."}[5m])) / sum(rate(supportdesk_http_requests_total[5m]))`.
3. Latência p95 por rota: `histogram_quantile(0.95, sum by (le, route) (rate(supportdesk_http_request_duration_seconds_bucket[5m])))`.
4. Estado da base de dados: `supportdesk_db_up`.
5. Duração da sonda à base de dados: `supportdesk_db_probe_duration_seconds`.
6. Ligações do pool por estado: `supportdesk_db_pool_connections`.
7. Tempo de atividade do processo: `process_uptime_seconds`. Uma queda a zero marca um deploy ou reinício.

Os painéis 3, 4 e 6 estão lado a lado de propósito, porque mostram se a degradação da latência acompanha a da base de dados.

## Alertas

As três regras estão configuradas no Grafana Cloud, na pasta `SupportDesk`, e notificam por email através do contact point `email-equipa`.

| Alerta | Expressão PromQL | Duração | Significado |
|---|---|---|---|
| Base de dados indisponível | `supportdesk_db_up == 0` | 2 min | A sonda falhou e a API deixou de responder a pedidos que dependem da base de dados. |
| Pool de ligações saturado | `supportdesk_db_pool_connections{state="waiting"} > 0` | 2 min | Há pedidos à espera de ligação; a base de dados é o gargalo. |
| Latência alta em `/tickets` | `histogram_quantile(0.95, sum by (le) (rate(supportdesk_http_request_duration_seconds_bucket{route=~"/tickets.*"}[5m]))) > 0.5` | 5 min | O p95 dos pedidos de tickets passou 500 ms. |

O alerta do pool saturado é o que sustenta a conclusão arquitetural abaixo.

### Teste de disparo

Em 09/12/2026, a regra "Base de dados indisponível" foi alterada temporariamente (condição `< 2` e duração 0) para forçar o disparo. A regra passou a Firing e o email chegou ao contact point. A condição original (`< 1`, 2 min) foi reposta depois do teste e a regra voltou a Normal.

## Propriedade arquitetural revelada

**Todas as funcionalidades de negócio e a readiness da API dependem de uma única instância PostgreSQL, acedida por um único pool de ligações.**

- O `/ready` executa uma sonda à base de dados, por isso uma falha da base de dados faz a API deixar de estar "pronta" (503).
- Os pedidos de `/tickets` e `/auth` usam o mesmo pool. Quando o pool satura (`waiting > 0`), a latência de todas as rotas sobe ao mesmo tempo.
- O arranque do processo também depende da base de dados: se `DATABASE_URL` for inválida, o serviço não arranca (ver SCRUM-33).

Consequência: a base de dados é um ponto único de falha e o gargalo de escalabilidade. Escalar a API sem escalar a base de dados não melhora a capacidade; só aumenta a pressão sobre o pool.

Os painéis 3, 4 e 6 do dashboard e o alerta do pool saturado tornam esta dependência visível. A hipótese de que a latência e a readiness degradam em conjunto ainda não foi confirmada com carga real (ver Evidências).

### Limitação conhecida

A métrica `supportdesk_db_up` só é atualizada quando o `/ready` é chamado, porque a sonda está ligada a esse endpoint. Se nada chamar o `/ready`, o valor fica desatualizado. Para o alerta da base de dados funcionar, alguma coisa tem de chamar o `/ready` periodicamente (um health check do Render ou um monitor externo).

### Evoluções possíveis

- Separar a sonda do `/ready`, para que a métrica da base de dados se atualize sozinha.
- Limitar o tamanho do pool e definir tempos limite por rota.
- Usar réplica de leitura ou cache nas rotas de listagem, se a carga o justificar.

## Evidências

Capturas de ecrã guardadas pela equipa para a entrega:

- Dashboard com tráfego.
- Lista das três regras de alerta no Grafana Cloud.
- Regra "Base de dados indisponível" em Firing durante o teste, e o email recebido.
- A mesma regra de volta a Normal depois de reposta.

Por confirmar: a hipótese de que a latência e a readiness degradam em conjunto quando o pool satura. Requer um teste de carga controlado.
