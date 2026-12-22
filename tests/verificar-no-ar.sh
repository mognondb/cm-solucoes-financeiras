#!/usr/bin/env bash
# Confere se o site e o Áxis estão no ar. Usado depois de cada deploy e pelo monitor agendado do GitHub.
# Uso: tests/verificar-no-ar.sh [endereço-base]   (padrão: https://cmfinanceiro.com)
# Cada verificação tenta algumas vezes (logo depois do deploy a hospedagem pode levar segundos para atualizar).
BASE="${1:-https://cmfinanceiro.com}"
BASE="${BASE%/}"
falhas=0

tentar() {  # descrição, url, texto esperado no corpo (opcional)
  local desc="$1" url="$2" esperado="${3:-}" tent corpo codigo
  for tent in 1 2 3 4 5 6; do
    corpo=$(curl -sS -m 20 -L -o /tmp/vna_corpo -w '%{http_code}' -A 'verificacao-axis/1.0' "$url" 2>/tmp/vna_erro); codigo="$corpo"
    if [ "$codigo" = "200" ] && { [ -z "$esperado" ] || grep -q "$esperado" /tmp/vna_corpo; }; then echo "ok: $desc"; return 0; fi
    [ "$tent" -lt 6 ] && sleep 10
  done
  echo "FALHOU: $desc → $url (código $codigo; $(head -c 200 /tmp/vna_erro))"; falhas=$((falhas+1)); return 1
}

tentar "página inicial do site" "$BASE/" "CM"
tentar "portal Áxis (tela de entrada)" "$BASE/consultorio/" "Áxis"
tentar "script principal do portal" "$BASE/consultorio/app/main.js" "import"
tentar "saúde do Áxis (API e banco de dados)" "$BASE/consultorio/api/saude" '"ok":true'

# a API de dados nunca pode abrir sem login
codigo=$(curl -sS -m 20 -o /dev/null -w '%{http_code}' "$BASE/consultorio/api/usuarios")
if [ "$codigo" = "401" ]; then echo "ok: a API do portal exige login (401)"; else echo "FALHOU: a API do portal respondeu $codigo sem login (esperado 401)"; falhas=$((falhas+1)); fi

# certificado HTTPS: avisa 14 dias antes de vencer
host="${BASE#https://}"; host="${host%%/*}"
if [ "${BASE#https://}" != "$BASE" ]; then
  fim=$(echo | openssl s_client -servername "$host" -connect "$host:443" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)
  if [ -n "$fim" ]; then
    dias=$(( ( $(date -d "$fim" +%s) - $(date +%s) ) / 86400 ))
    if [ "$dias" -ge 14 ]; then echo "ok: certificado HTTPS vale por mais $dias dias"; else echo "FALHOU: o certificado HTTPS vence em $dias dias"; falhas=$((falhas+1)); fi
  else echo "FALHOU: não consegui ler o certificado HTTPS de $host"; falhas=$((falhas+1)); fi
fi

[ "$falhas" -eq 0 ] && echo "Tudo no ar" || { echo "$falhas verificação(ões) com problema"; exit 1; }
