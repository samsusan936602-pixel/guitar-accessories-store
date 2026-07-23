#!/usr/bin/env bash
set -Eeuo pipefail

apply=0
site_id=''
site_root=''
release_root=''
current_path=''
runtime_mode=''
systemd_unit=''
server_lock_key=''
health_url=''
target_release=''

while (($#)); do
  case "$1" in
    --site-id) site_id=${2-}; shift 2 ;;
    --site-root) site_root=${2-}; shift 2 ;;
    --release-root) release_root=${2-}; shift 2 ;;
    --current-path) current_path=${2-}; shift 2 ;;
    --runtime-mode) runtime_mode=${2-}; shift 2 ;;
    --systemd-unit) systemd_unit=${2-}; shift 2 ;;
    --server-lock-key) server_lock_key=${2-}; shift 2 ;;
    --health-url) health_url=${2-}; shift 2 ;;
    --target-release) target_release=${2-}; shift 2 ;;
    --apply) apply=1; shift ;;
    -h|--help) echo 'usage: rollback.sh --site-id ID --site-root /var/www/SITE --release-root /var/www/SITE/releases --current-path /var/www/SITE/current --runtime-mode MODE --server-lock-key KEY --health-url URL [--systemd-unit UNIT] [--target-release RELEASE_ID] [--apply]'; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

[[ $site_id =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || { echo 'invalid site id' >&2; exit 2; }
for path_value in "$site_root" "$release_root" "$current_path"; do
  [[ $path_value =~ ^/var/www/[A-Za-z0-9._/-]+$ ]] || { echo 'invalid site path' >&2; exit 2; }
done
site_root=${site_root%/}
[[ $release_root == "$site_root/"* && $current_path == "$site_root/"* && $release_root != "$current_path" ]] || { echo 'release/current paths must be distinct children of site root' >&2; exit 2; }
[[ $runtime_mode == static_export || $runtime_mode == node_server ]] || { echo 'invalid runtime mode' >&2; exit 2; }
[[ $server_lock_key =~ ^[A-Za-z0-9._-]+$ ]] || { echo 'invalid server lock key' >&2; exit 2; }
[[ $health_url =~ ^https?://[^[:space:]]+$ ]] || { echo 'invalid health URL' >&2; exit 2; }
[[ -z $target_release || $target_release =~ ^[0-9]{8}T[0-9]{6}Z$ ]] || { echo 'invalid target release' >&2; exit 2; }
if [[ $runtime_mode == node_server ]]; then
  [[ $systemd_unit =~ ^[A-Za-z0-9._@-]+$ ]] || { echo 'node_server requires a valid systemd unit' >&2; exit 2; }
else
  [[ -z $systemd_unit ]] || { echo 'static_export must not specify a systemd unit' >&2; exit 2; }
fi

echo "Rollback plan: site=$site_id target=${target_release:-previous} releases=$release_root current=$current_path"
if ((apply == 0)); then
  echo 'DRY-RUN: no lock, symlink, service, or release was changed.'
  exit 0
fi

((EUID == 0)) || { echo '--apply must run as root' >&2; exit 1; }
site_root=$(realpath -m "$site_root")
release_root=$(realpath -m "$release_root")
current_path=$(realpath -m "$current_path")
[[ $site_root == /var/www/* && $release_root == "$site_root/"* && $current_path == "$site_root/"* ]] || { echo 'unsafe resolved site paths' >&2; exit 1; }
[[ -L $current_path ]] || { echo 'current release symlink is missing' >&2; exit 1; }
current=$(readlink -f "$current_path")

mkdir -p /var/lock/multi-site-sop
exec 9>"/var/lock/multi-site-sop/server-$server_lock_key.lock"
flock -w 300 9 || { echo 'server deployment lock timeout' >&2; exit 1; }

if [[ -n $target_release ]]; then
  target="$release_root/$target_release"
else
  target=''
  while IFS= read -r candidate; do
    resolved=$(realpath -m "$candidate")
    if [[ $resolved != "$current" ]]; then target=$resolved; break; fi
  done < <(find "$release_root" -mindepth 1 -maxdepth 1 -type d -print | sort -r)
fi

[[ -n $target && -d $target ]] || { echo 'no rollback target found' >&2; exit 1; }
target=$(realpath "$target")
[[ $target == "$release_root/"* ]] || { echo 'rollback target escaped site release root' >&2; exit 1; }

rm -f -- "$current_path.rollback"
ln -s "$target" "$current_path.rollback"
mv -Tf "$current_path.rollback" "$current_path"
if [[ $runtime_mode == node_server ]]; then systemctl restart "$systemd_unit"; else nginx -t && systemctl reload nginx; fi

if ! curl --fail --silent --show-error --max-time 10 "$health_url" >/dev/null; then
  echo 'rollback target failed health check; restoring former current release' >&2
  rm -f -- "$current_path.failed-rollback"
  ln -s "$current" "$current_path.failed-rollback"
  mv -Tf "$current_path.failed-rollback" "$current_path"
  if [[ $runtime_mode == node_server ]]; then systemctl restart "$systemd_unit"; else nginx -t && systemctl reload nginx; fi
  exit 1
fi

echo "ROLLBACK_VERIFIED: $site_id -> $(basename "$target")"
