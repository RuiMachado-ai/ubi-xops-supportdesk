#!/usr/bin/env bash
set -euo pipefail
OUT="${1:?ficheiro de saída}"
CFG=.github/ai/review-config.json
MODEL=$(jq -r .model "$CFG"); TEMP=$(jq .temperature "$CFG")
SEED=$(jq .seed "$CFG");      MAX=$(jq .max_diff_chars "$CFG")

git diff "${BASE_SHA:?}" "${HEAD_SHA:?}" -- backend ':!backend/package-lock.json' \
  | head -c "$MAX" > diff.txt

jq -n --rawfile system .github/ai/review-prompt.md --rawfile diff diff.txt \
  --arg model "$MODEL" --argjson temp "$TEMP" --argjson seed "$SEED" \
  '{model:$model,temperature:$temp,seed:$seed,response_format:{type:"json_object"},
    messages:[{role:"system",content:$system},{role:"user",content:("Diff:\n"+$diff)}]}' \
  > request.json

curl --fail-with-body -sS https://models.github.ai/inference/chat/completions \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer ${GITHUB_TOKEN:?}" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  -H "Content-Type: application/json" \
  -d @request.json > response.json

jq -r '.choices[0].message.content' response.json > "$OUT"
jq -e '.findings | type == "array"' "$OUT" > /dev/null
