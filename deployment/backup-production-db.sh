#!/usr/bin/env bash
set -Eeuo pipefail

backup_dir='/var/backups/jasnguyquaventa-web'
database='my_music_shop'
timestamp=$(date -u '+%Y%m%dT%H%M%SZ')
backup_path="$backup_dir/${database}-${timestamp}.dump"

((EUID == 0)) || { echo 'root required' >&2; exit 1; }

install -d -o postgres -g postgres -m 0750 "$backup_dir"
sudo -u postgres pg_dump \
  --format=custom \
  --compress=6 \
  --file="$backup_path" \
  "$database"
sudo -u postgres pg_restore --list "$backup_path" >/dev/null
find "$backup_dir" \
  -xdev \
  -type f \
  -name "${database}-*.dump" \
  -mtime +7 \
  -delete

echo "DATABASE_BACKUP_OK $backup_path"
