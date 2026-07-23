#!/usr/bin/env bash
set -Eeuo pipefail

apply=0
install_packages=0
site_id=''
app_user=''
site_root=''
release_root=''
current_path=''
shared_path=''
runtime_mode=''

usage() {
  echo 'usage: bootstrap-server.sh --site-id ID --app-user USER --site-root /var/www/SITE --release-root /var/www/SITE/releases --current-path /var/www/SITE/current --shared-path /var/www/SITE/shared --runtime-mode static_export|node_server [--install-packages] [--apply]'
}

while (($#)); do
  case "$1" in
    --site-id) site_id=${2-}; shift 2 ;;
    --app-user) app_user=${2-}; shift 2 ;;
    --site-root) site_root=${2-}; shift 2 ;;
    --release-root) release_root=${2-}; shift 2 ;;
    --current-path) current_path=${2-}; shift 2 ;;
    --shared-path) shared_path=${2-}; shift 2 ;;
    --runtime-mode) runtime_mode=${2-}; shift 2 ;;
    --install-packages) install_packages=1; shift ;;
    --apply) apply=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
done

[[ $site_id =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || { echo 'invalid site id' >&2; exit 2; }
[[ $app_user =~ ^[a-z_][a-z0-9_-]*$ ]] || { echo 'invalid app user' >&2; exit 2; }
for path_value in "$site_root" "$release_root" "$current_path" "$shared_path"; do
  [[ $path_value =~ ^/var/www/[A-Za-z0-9._/-]+$ ]] || { echo 'all site paths must be below /var/www' >&2; exit 2; }
done
site_root=${site_root%/}
[[ $release_root == "$site_root/"* && $current_path == "$site_root/"* && $shared_path == "$site_root/"* ]] || { echo 'release/current/shared paths must be inside site root' >&2; exit 2; }
[[ $release_root != "$current_path" && $release_root != "$shared_path" && $current_path != "$shared_path" ]] || { echo 'release/current/shared paths must be distinct' >&2; exit 2; }
[[ $runtime_mode == static_export || $runtime_mode == node_server ]] || { echo 'invalid runtime mode' >&2; exit 2; }

cat <<PLAN
Bootstrap plan (one-time):
  site: $site_id
  user: $app_user
  site root: $site_root
  releases: $release_root
  current symlink: $current_path
  shared: $shared_path
  runtime: $runtime_mode
  directories: releases, shared, logs, backup
  package installation: $install_packages
PLAN

if ((apply == 0)); then
  echo 'DRY-RUN: no packages, users, directories, services, or network state were changed.'
  exit 0
fi

((EUID == 0)) || { echo '--apply must run as root' >&2; exit 1; }

if ((install_packages)); then
  command -v apt-get >/dev/null || { echo 'automatic package install supports apt-get only' >&2; exit 1; }
  apt-get update
  DEBIAN_FRONTEND=noninteractive apt-get install -y nginx curl tar rsync util-linux ca-certificates
fi

for command_name in curl flock nginx node npm tar; do
  command -v "$command_name" >/dev/null || { echo "missing dependency: $command_name" >&2; exit 1; }
done

if ! id "$app_user" >/dev/null 2>&1; then
  useradd --system --create-home --shell /usr/sbin/nologin "$app_user"
fi

install -d -m 0750 -o "$app_user" -g "$app_user" \
  "$site_root" "$release_root" "$shared_path" \
  "$site_root/logs" "$site_root/backup"
install -d -m 0755 /var/lock/multi-site-sop

echo 'BOOTSTRAP_COMPLETE: install rendered Nginx/systemd templates separately after review.'
echo 'No database, DNS, TLS certificate, environment secret, or production deployment was created.'
