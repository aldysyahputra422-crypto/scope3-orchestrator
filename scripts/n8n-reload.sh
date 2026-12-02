#!/bin/bash
# Bangun ulang workflow, impor, publikasikan, dan mulai ulang n8n.
set -e
cd "$(dirname "$0")/.."
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
(cd web && pnpm -s n8n:build)
# Penangan galat diimpor lebih dulu karena orkestrator merujuk ID-nya.
for w in esg_scope3_error_handler:scope3errorhandl esg_scope3_reminders:scope3reminders0 esg_scope3_orchestrator:scope3orchestrat; do
  docker compose exec -T n8n n8n import:workflow --input=/workflows/${w%%:*}.json 2>&1 | tail -1
  docker compose exec -T n8n n8n publish:workflow --id=${w##*:} 2>&1 | grep -v license || true
done
docker compose restart n8n 2>&1 | tail -1
for i in $(seq 1 40); do curl -sf localhost:5678/healthz >/dev/null && break; sleep 1; done; sleep 4
