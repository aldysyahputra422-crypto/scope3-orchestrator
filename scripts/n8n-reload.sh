#!/bin/bash
# Bangun ulang workflow, impor, publikasikan, dan mulai ulang n8n.
set -e
cd "$(dirname "$0")/.."
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
(cd web && pnpm -s n8n:build)
docker compose exec -T n8n n8n import:workflow --input=/workflows/esg_scope3_orchestrator.json 2>&1 | tail -1
docker compose exec -T n8n n8n publish:workflow --id=scope3orchestrat 2>&1 | grep -v license || true
docker compose restart n8n 2>&1 | tail -1
for i in $(seq 1 40); do curl -sf localhost:5678/healthz >/dev/null && break; sleep 1; done; sleep 4
