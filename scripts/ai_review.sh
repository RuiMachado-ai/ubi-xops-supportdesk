#!/usr/bin/env bash
set -euo pipefail
OUT="${1:?ficheiro de saída}"
CFG=.github/ai/review-config.json
MODEL=$(jq -r .model "$CFG"); TEMP=$(jq .temperature "$CFG"); SEED=$(jq .seed "$CFG")
MAX=$(jq .max_diff_chars "$CFG"); CTX=$(jq .num_ctx "$CFG"); PRED=$(jq .num_predict "$CFG")
OLLAMA_URL="${OLLAMA_URL:-http://localhost:11434}"

git diff "${BASE_SHA:?}...${HEAD_SHA:?}" -- backend/src > full.diff
head -c "$MAX" full.diff > diff.txt
echo "Tamanho do diff: $(wc -c < diff.txt) bytes"
if [ ! -s diff.txt ]; then
  echo "Sem alterações em backend/src: revisão por IA não aplicável."
  jq -n '{findings: [], skipped: true, reason: "no changes under backend/src"}' > "$OUT"
  exit 0
fi

jq -n --rawfile system .github/ai/review-prompt.md --rawfile diff diff.txt \
  --arg model "$MODEL" --argjson temp "$TEMP" --argjson seed "$SEED" \
  --argjson ctx "$CTX" --argjson pred "$PRED" \
  '{model:$model,stream:false,format:"json",
    options:{temperature:$temp,seed:$seed,num_ctx:$ctx,num_predict:$pred},
    messages:[{role:"system",content:$system},{role:"user",content:("Diff:\n"+$diff)}]}' \
  > request.json

HTTP=$(curl -sS --max-time 900 -o response.json -w '%{http_code}' "$OLLAMA_URL/api/chat" \
  -H "Content-Type: application/json" -d @request.json)
echo "Estado HTTP: $HTTP"
if [ "$HTTP" != "200" ]; then
  echo "Resposta inesperada do Ollama:"; head -c 500 response.json; echo; exit 1
fi
if ! jq -e . response.json > /dev/null 2>&1; then
  echo "A resposta do Ollama não é JSON:"; head -c 500 response.json; echo; exit 1
fi
jq -r '.message.content // empty' response.json | sed -e '/^```/d' > "$OUT"
if ! jq -e '.findings | type == "array"' "$OUT" > /dev/null 2>&1; then
  echo "O conteúdo devolvido pelo modelo não tem o formato esperado:"; head -c 500 "$OUT"; echo; exit 1
fi
