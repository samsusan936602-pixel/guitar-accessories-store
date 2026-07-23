#!/usr/bin/env bash
set -Eeuo pipefail

apply=0
database_name=''
database_user=''
backup_file=''
cluster_lock_key=''
confirm_database=''

while (($#)); do
  case "$1" in
    --database-name) database_name=${2-}; shift 2 ;;
    --database-user) database_user=${2-}; shift 2 ;;
    --backup-file) backup_file=${2-}; shift 2 ;;
    --cluster-lock-key) cluster_lock_key=${2-}; shift 2 ;;
    --confirm-database) confirm_database=${2-}; shift 2 ;;
    --apply) apply=1; shift ;;
    -h|--help) echo 'usage: restore-database.sh --database-name DB --database-user USER --backup-file FILE --cluster-lock-key KEY --confirm-database DB [--apply]'; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

[[ $database_name =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || { echo 'invalid database name' >&2; exit 2; }
[[ $database_user =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || { echo 'invalid database user' >&2; exit 2; }
[[ $cluster_lock_key =~ ^[A-Za-z0-9._-]+$ ]] || { echo 'invalid cluster lock key' >&2; exit 2; }
[[ $confirm_database == "$database_name" ]] || { echo 'confirm-database must exactly match database-name' >&2; exit 2; }

echo "Database restore plan: backup=$backup_file database=$database_name role=$database_user lock=$cluster_lock_key"
if ((apply == 0)); then
  echo 'DRY-RUN: no backup file was read, lock acquired, or database changed.'
  exit 0
fi

((EUID == 0)) || { echo '--apply must run as root' >&2; exit 1; }
[[ -f $backup_file ]] || { echo 'backup file does not exist' >&2; exit 1; }
for command_name in flock pg_restore psql; do
  command -v "$command_name" >/dev/null || { echo "missing dependency: $command_name" >&2; exit 1; }
done

mkdir -p /var/lock/multi-site-sop
exec 8>"/var/lock/multi-site-sop/migration-$cluster_lock_key.lock"
flock -w 300 8 || { echo 'database cluster lock timeout' >&2; exit 1; }

# Credentials are supplied by the operator through PostgreSQL's normal secure mechanisms.
# The script never accepts or persists a password.
if pg_restore --list "$backup_file" >/dev/null 2>&1; then
  pg_restore --exit-on-error --no-owner --no-privileges \
    --role "$database_user" --dbname "$database_name" "$backup_file"
else
  psql --set ON_ERROR_STOP=1 --username "$database_user" --dbname "$database_name" --file "$backup_file"
fi

echo "DATABASE_RESTORE_COMPLETE: $database_name"
