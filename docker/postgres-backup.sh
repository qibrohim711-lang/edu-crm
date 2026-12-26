#!/bin/sh
set -eu
out="${BACKUP_DIR:-/backups}"
mkdir -p "$out"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
pg_dump --format=custom --no-owner --file="$out/edu-crm-$stamp.dump" "$DATABASE_URL"
find "$out" -type f -name 'edu-crm-*.dump' -mtime +14 -delete
