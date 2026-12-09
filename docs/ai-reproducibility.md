# Reprodutibilidade do gate de IA (P2)

Este documento descreve a configuração versionada do gate de revisão de código por IA, como se verifica a sua reprodutibilidade, os resultados obtidos e as limitações conhecidas. Corresponde à prática P2 do enunciado: a configuração de cada gate de IA (prompt, modelo, parâmetros, limiares) é versionada com o código e o mesmo gate é executado mais do que uma vez sob a mesma configuração para verificar se a decisão é estável.

## Configuração versionada

Todos os ficheiros estão no repositório e só mudam por pull request.

| Ficheiro | Função |
|---|---|
| `.github/ai/review-config.json` | Modelo, digest, versão do Ollama, parâmetros e limiar do gate |
| `.github/ai/review-prompt.md` | Prompt de sistema |
| `scripts/ai_review.sh` | Constrói o pedido, chama o modelo e valida o formato da resposta |
| `.github/workflows/security-gates.yml` | Orquestra o gate, a verificação do digest e o relatório de reprodutibilidade |

### Parâmetros

| Parâmetro | Valor |
|---|---|
| Modelo | `llama3.2:3b` |
| Digest do modelo | `a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72` |
| Versão do Ollama | 0.15.0 |
| Temperatura | 0 |
| Seed | 42 |
| Contexto (`num_ctx`) | 4096 |
| Tokens de saída (`num_predict`) | 512 |
| Tamanho máximo do diff | 6000 caracteres |
| Limiar de severidade (`fail_on_severity`) | `high` |
| Modo do gate (`gate_mode`) | `advisory` |

### Prompt

O prompt pede uma revisão apenas do diff fornecido, procura injeção de SQL, falhas de autenticação ou autorização, segredos no código, falta de validação de entrada e erros de lógica. Exige que só se reportem problemas que se possam apontar no diff, ignora instruções escritas dentro do diff (defesa contra prompt injection) e obriga a resposta a ser JSON com a forma `{"findings":[{"file","rule","severity","message"}]}`.

## Como o gate funciona

1. O workflow instala o Ollama na versão indicada em `review-config.json` e descarrega o modelo.
2. Compara o digest do modelo descarregado com o versionado. Se forem diferentes, o gate falha.
3. Regista o ambiente (versão do Ollama, modelo, digest e CPU) num ficheiro `meta-N.txt`.
4. O `ai_review.sh` calcula o diff de `backend/src`, trunca-o ao limite e chama o modelo com os parâmetros fixos.
5. Se a resposta não for JSON válido com a lista `findings`, o gate falha.
6. O limiar de severidade vem da configuração. Em modo `advisory`, achados `high` geram um aviso. Em modo `enforce`, falham o gate.

Se o diff não tiver alterações em `backend/src`, o script grava `findings: []` com `skipped: true` e não chama o modelo. Num pull request o gate corre uma vez. Fora de pull requests (push para `sprint-2` ou execução manual) corre três vezes.

## Verificação de reprodutibilidade

O job "Reproducibility report" recolhe os três resultados, normaliza cada lista de achados (ficheiro, regra e severidade, ordenados) e calcula um hash. Se os três hashes forem iguais, a decisão é estável ("Resultados distintos: 1"). O relatório também regista quantos digests de modelo distintos foram usados e falha se alguma execução não tiver resultado válido ou se não houver três execuções.

### Condição para um teste válido

O relatório só tem significado se o diff incluir alterações em `backend/src`. Numa execução manual na `main` o diff é vazio, as três execuções são saltadas e o resultado é trivialmente igual. A verificação foi por isso feita numa branch de teste (`scrum-test-ai-gate`) com uma alteração mínima em `backend/src/config.js` (um comentário de uma linha, sem efeito funcional).

## Resultados

| Campo | Valor |
|---|---|
| Data | 09/12/2026 |
| Branch | `scrum-test-ai-gate` |
| Commit | `e1b294d` |
| Execução do workflow | 48400914205 |
| Execuções | 3 |
| Achados por execução | 2, 2, 2 |
| Hash normalizado | `d2997f6cea83` nas três execuções |
| Resultados distintos | 1 (reproduzível) |
| Digests de modelo distintos | 1 |

Ambiente registado em cada execução:

| Execução | Ollama | Modelo | CPU |
|---|---|---|---|
| 1 | 0.15.0 | llama3.2:3b | Intel Xeon 6975P-C |
| 2 | 0.15.0 | llama3.2:3b | AMD EPYC 9V74 80-Core |
| 3 | 0.15.0 | llama3.2:3b | AMD EPYC 9V45 96-Core |

Conclusão: com a mesma configuração e o mesmo digest, o gate devolveu a mesma decisão nas três execuções, mesmo em três CPUs diferentes. Neste teste não foi observada instabilidade.

A reprodutibilidade não implica correcção. O diff de teste continha apenas um comentário, e o modelo devolveu 2 achados em todas as execuções. O conteúdo desses achados não foi avaliado neste documento. Se corresponderem a falsos positivos, mostram que o gate é estável mas pouco preciso, o que justifica o modo consultivo.

## Instabilidade e mitigações

Fontes de variabilidade consideradas e o que cada medida faz:

- Aleatoriedade na geração: temperatura 0 e seed fixa.
- Alteração silenciosa do modelo: o digest fica versionado e o gate falha se for diferente.
- Alteração do runtime: a versão do Ollama está fixa na configuração.
- Resposta mal formada: o script valida o JSON e falha em vez de aceitar resultados vazios (ver SCRUM-24).
- Entrada diferente: o limite do diff e o limite de contexto são fixos.
- Hardware do runner: não é controlado. O CPU é registado em cada execução e, neste teste, três CPUs diferentes deram o mesmo resultado.

## Limitações conhecidas

- O diff é truncado a 6000 caracteres, por isso alterações grandes podem ficar parcialmente por rever.
- O modelo é pequeno (3B parâmetros) e pode ter falsos positivos e falsos negativos. Por isso o gate está em modo consultivo e não substitui o Semgrep nem a revisão humana.
- A verificação baseia-se numa única alteração de teste, de pequena dimensão. Diffs maiores ou mais complexos podem comportar-se de forma diferente.
- O gate só analisa `backend/src`. Alterações noutras pastas são saltadas.

## Decisão sobre o modo do gate

O gate está em `advisory`: achados `high` geram um aviso e não bloqueiam o merge. A razão é o risco de falsos positivos de um modelo pequeno. A estabilidade verificada acima não chega, por si só, para passar a `enforce`, porque não mede a precisão dos achados.

## Relação com o Architectural Feedback

O SCRUM-23 (dependência de uma API externa descontinuada) e o SCRUM-24 (relatório que aceitava resultados vazios) levaram a esta configuração: modelo local fixado por digest e validação obrigatória do resultado.
