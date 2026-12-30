#!/usr/bin/env bash
# Run from repository root with COMPOSE_ENV_FILES and COMPOSE_PROJECT_NAME set.
set -euo pipefail
umask 077
: "${COMPOSE_PROJECT_NAME:?Choose the release project}"
: "${BACKUP_ROOT:?Set a private backup directory outside the repository}"
release() { docker compose -f compose.release.yaml "$@"; }
mkdir -p "$BACKUP_ROOT"
target=$(mktemp -d "$BACKUP_ROOT/sarv.XXXXXXXX")
release exec -T db pg_dump -U hotel -d hotel --format=custom > "$target/database.dump"
release exec -T api tar -C /app/media -cf - . > "$target/media.tar"
release exec -T db pg_restore --list < "$target/database.dump" > "$target/contents.txt"
tar -tf "$target/media.tar" > "$target/uploads.txt"
(cd "$target" && shasum -a 256 database.dump media.tar > SHA256SUMS)
echo "$target"
