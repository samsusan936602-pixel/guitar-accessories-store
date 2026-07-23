#!/usr/bin/env bash
set -Eeuo pipefail

site_root='/var/www/jasnguyquaventa-web'
shared_path="$site_root/shared"
env_file="$shared_path/site.env"
app_user='jasnguyquaventa'
db_name='my_music_shop'
db_user='my_music_shop_app'

((EUID == 0)) || { echo 'root required' >&2; exit 1; }

if [[ -s $env_file ]]; then
  echo 'PRODUCTION_ENV_ALREADY_INITIALIZED'
  exit 0
fi

systemctl enable --now postgresql >/dev/null
db_password=$(openssl rand -hex 32)
auth_secret=$(openssl rand -hex 32)

sudo -u postgres psql --set=ON_ERROR_STOP=1 --set=db_password="$db_password" <<'SQL'
SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'my_music_shop_app') AS role_exists \gset
\if :role_exists
ALTER ROLE my_music_shop_app WITH LOGIN PASSWORD :'db_password';
\else
CREATE ROLE my_music_shop_app WITH LOGIN PASSWORD :'db_password';
\endif
SQL

if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname = '$db_name'" | grep -q 1; then
  sudo -u postgres createdb --owner="$db_user" "$db_name"
fi

install -d -m 0750 -o "$app_user" -g "$app_user" "$shared_path"
install -m 0600 -o "$app_user" -g "$app_user" /dev/null "$env_file"
cat >"$env_file" <<ENV
NODE_ENV=production
SITE_ID=SITE-12
SITE_FQDN=jasnguyquaventa.com
PORT=3199
RUNTIME_MODE=node_server
LOG_IDENTIFIER=jasnguyquaventa-web
DATABASE_URL=postgresql://${db_user}:${db_password}@127.0.0.1:5432/${db_name}?schema=public
AUTH_SECRET=${auth_secret}
ENV
chown "$app_user:$app_user" "$env_file"
chmod 0600 "$env_file"

echo 'PRODUCTION_DB_AND_ENV_INITIALIZED'
