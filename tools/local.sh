#!/usr/bin/env bash
# Spustí lokálně aplikaci (http://127.0.0.1:8765, jen pro tenhle Mac) i API s testovací databází (127.0.0.1:8787).
# Ctrl+C vypne obojí.
#   tools/local.sh          spustí servery
#   tools/local.sh --reset  nejdřív smaže testovací databázi a založí testovací rodinu
set -euo pipefail
cd "$(dirname "$0")/.."

for p in 8765 8787; do
  if lsof -nP -iTCP:$p -sTCP:LISTEN >/dev/null 2>&1; then
    echo "⚠️  Port $p už něco používá (asi už běží jiný server):"; lsof -nP -iTCP:$p -sTCP:LISTEN | tail -n +2
    echo "   Vypni ho (Ctrl+C v jeho terminálu) a spusť tohle znovu."; exit 1
  fi
done

if [ ! -d api/node_modules ]; then
  echo "▶ Instaluji závislosti API (jen poprvé)…"
  npm --prefix api install --silent
fi
if [ "${1:-}" = "--reset" ] || [ ! -d api/.wrangler/state ]; then
  echo "▶ Zakládám testovací databázi…"
  (cd api && WRANGLER_SEND_METRICS=false node seed-local.mjs >/dev/null)
fi

pids=()
stop() { trap - INT TERM EXIT; kill "${pids[@]}" 2>/dev/null || true; wait 2>/dev/null || true; echo; echo "Servery vypnuté."; }
trap stop INT TERM EXIT

(cd api && WRANGLER_SEND_METRICS=false exec npx wrangler dev --local --port 8787 --ip 127.0.0.1 --log-level warn) &
pids+=($!)
python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1 &
pids+=($!)

for _ in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:8787/api && break; sleep 1; done
echo
echo "✅ Běží: http://127.0.0.1:8765"
echo "   Přihlášení: rodic@pocitani.test / testtest   (Ctrl+C = konec)"
wait
