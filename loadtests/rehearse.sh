#!/usr/bin/env bash
# Run from the repository root with the Locust environment activated.
set -euo pipefail
umask 077
out=$(mktemp -d)
echo "Results $out"
export DJANGO_SECRET_KEY=$(openssl rand -hex 48)
export HOTEL_DB_PASSWORD=$(openssl rand -hex 32)
export HOTEL_API_PORT=18181
project="sarv-write-$(openssl rand -hex 8)"
cat > "$out/override.yaml" <<'YAML'
services:
  api:
    image: sarv-hotel-dev-api:latest
YAML
stack() { docker compose -p "$project" -f compose.yaml -f "$out/override.yaml" "$@"; }
cleanup() { stack down -v; }
trap cleanup EXIT
stack up --no-build -d api
curl --retry 30 --retry-all-errors --retry-delay 1 -fsS http://127.0.0.1:18181/api/v1/rooms/ -o /dev/null
SARV_DISPOSABLE_GUEST=$(stack exec -T api python manage.py seed_hotel_demo | awk '$1=="sarv-demo-guest"{print $2}')
test -n "$SARV_DISPOSABLE_GUEST"
export SARV_DISPOSABLE_GUEST
locust -f loadtests/write_cycle.py --headless -u 4 -r 1 -t 45s --stop-timeout 12 --only-summary --csv "$out/write" --html "$out/write.html"
stack exec -T api python manage.py shell -c '
from bookings.models import Booking
from payments.models import SimulatedPayment
n = Booking.objects.count()
assert n and Booking.objects.filter(cancelled_at__isnull=False).count()==n
assert SimulatedPayment.objects.filter(state="refunded").count()==n
print("Verified cancellations and refunds", n)'
