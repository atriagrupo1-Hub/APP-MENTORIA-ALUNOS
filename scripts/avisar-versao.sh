#!/usr/bin/env bash
# Depois de publicar: espera o site trocar de versão e avisa os painéis abertos
# (sinal "nova" no canal aion-versao do Supabase Realtime). Uso: bash scripts/avisar-versao.sh [hash-antigo]
set -euo pipefail
SITE=https://souaion.com/admin
URL=https://crcclhmamknqkamvavyp.supabase.co
ANON=$(grep -oE 'eyJ[A-Za-z0-9._-]+' /tmp/claude-0/.chaves | head -1)
ANTES=${1:-$(curl -s "$SITE" | grep -oE 'assets/index-[A-Za-z0-9_-]+\.js' | head -1)}
for i in $(seq 1 60); do
  N=$(curl -s "$SITE?x=$RANDOM" | grep -oE 'assets/index-[A-Za-z0-9_-]+\.js' | head -1)
  if [ -n "$N" ] && [ "$N" != "$ANTES" ]; then break; fi; sleep 10
done
[ "$N" = "$ANTES" ] && { echo "SITE AINDA NÃO TROCOU ($ANTES)"; exit 1; }
curl -s -o /dev/null -w "SINAL ENVIADO (%{http_code}) — versão $N\n" -X POST "$URL/realtime/v1/api/broadcast" \
  -H "apikey: $ANON" -H "Authorization: Bearer $ANON" -H "Content-Type: application/json" \
  -d '{"messages":[{"topic":"aion-versao","event":"nova","payload":{}}]}'
