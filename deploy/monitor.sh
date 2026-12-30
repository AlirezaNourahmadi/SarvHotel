#!/usr/bin/env bash
# Use a private scheduler to collect status and handle non-zero exits.
set -euo pipefail
: "${COMPOSE_PROJECT_NAME:?Select a release project}"
: "${CHECK_ORIGIN:?Set the HTTPS origin}"
release() { docker compose -f compose.release.yaml "$@"; }
for route in /health/ / /api/v1/rooms/; do
  curl -fsS --max-time 10 --output /dev/null --write-out "$route %{http_code} %{time_total}s\n" "$CHECK_ORIGIN$route"
done
release exec -T worker celery -A HotelMain.celery inspect ping --timeout 5
release exec -T broker rabbitmq-diagnostics -q ping
release ps --status running --services | grep -qx scheduler
