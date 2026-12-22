#!/usr/bin/env bash
# Confere a sintaxe de todos os arquivos PHP e JavaScript do site (rápido; roda antes de qualquer deploy).
set -u
cd "$(dirname "$0")/.."
falhas=0
while IFS= read -r f; do
  out=$(php -l "$f" 2>&1) || { echo "PHP com erro: $f"; echo "$out"; falhas=$((falhas+1)); }
done < <(git ls-files '*.php' | grep -v '^legacy-jekyll-boilerplate/')
while IFS= read -r f; do
  out=$(node --input-type=module --check < "$f" 2>&1) || { echo "JavaScript com erro: $f"; echo "$out" | head -5; falhas=$((falhas+1)); }
done < <(git ls-files '*.js' '*.mjs' | grep -v '^legacy-jekyll-boilerplate/')
if [ "$falhas" -gt 0 ]; then echo "$falhas arquivo(s) com erro de sintaxe"; exit 1; fi
echo "Sintaxe de PHP e JavaScript ok"
