#!/usr/bin/env bash
set -euo pipefail
OUT="${1:?ficheiro de saída}"
CFG=.github/ai/review-config.json
MODEL=$(jq -r .model "$CFG"); TEMP=$(jq .temperature "$CFG")
SEED=$(jq .seed "$CFG");      MAX=$(jq .max_diff_chars "$CFG")

git diff "${BASE_SHA:?}...${HEAD_SHA:?}" -- backend ':!backend/package-lock.json' > full.diff
head -c "$MAX" full.diff > diff.txt
echo "Tamanho do diff: $(wc -c < diff.txt) bytes"
if [ ! -s diff.txt ]; then
  echo "Diff vazio: nada para rever."
  exit 1
fi

jq -n --rawfile system .github/ai/review-prompt.md --rawfile diff diff.txt \
  --arg model "$MODEL" --argjson temp "$TEMP" --argjson seed "$SEED" \
  '{model:$model,temperature:$temp,seed:$seed,response_format:{type:"json_object"},
    messages:[{role:"system",content:$system},{role:"user",content:("Diff:\n"+$diff)}]}' \
  > request.json

HTTP=$(curl -sS -o response.json -w '%{http_code}' https://models.github.ai/inference/chat/completions \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer ${GITHUB_TOKEN:?}" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  -H "Content-Type: application/json" \
  -d @request.json)
echo "Estado HTTP: $HTTP"
if [ "$HTTP" != "200" ]; then
  echo "Resposta inesperada da API:"; head -c 500 response.json; echo; exit 1
fi
if ! jq -e . response.json > /dev/null 2>&1; then
  echo "A resposta da API não é JSON:"; head -c 500 response.json; echo; exit 1
fi
jq -r '.choices[0].message.content // empty' response.json | sed -e '/^```/d' > "$OUT"
if ! jq -e '.findings | type == "array"' "$OUT" > /dev/null 2>&1; then
  echo "O conteúdo devolvido pelo modelo não tem o formato esperado:"; head -c 500 "$OUT"; echo; exit 1
fi
