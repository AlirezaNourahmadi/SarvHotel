#!/usr/bin/env bash
# Restore into a newly-created disposable database, never into hotel.
set -euo pipefail
: "${COMPOSE_PROJECT_NAME:?Select the rehearsal project}"
snapshot=${1:?Supply the backup directory}
release() { docker compose -f compose.release.yaml "$@"; }
(cd "$snapshot" && shasum -a 256 -c SHA256SUMS)
name="restore_$(openssl rand -hex 9)"
release exec -T db createdb -U hotel "$name"
cleanup() { release exec -T db dropdb -U hotel "$name"; }
trap cleanup EXIT
release exec -T db pg_restore -U hotel -d "$name" --exit-on-error --no-owner < "$snapshot/database.dump"
release exec -T db psql -v ON_ERROR_STOP=1 -U hotel -d "$name" -c 'SELECT count(*) AS rooms FROM rooms_room; SELECT count(*) AS stays FROM bookings_booking;'
release exec -T api sh -ec 'dir=$(mktemp -d); tar -C "$dir" -xf -; find "$dir" -type f | wc -l; rm -rf "$dir"' < "$snapshot/media.tar"
