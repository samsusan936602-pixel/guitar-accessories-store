#!/usr/bin/env bash
set -Eeuo pipefail

apply=0
site_id=''
archive=''
site_root=''
release_root=''
current_path=''
shared_path=''
runtime_mode=''
systemd_unit=''
health_url=''
server_lock_key=''
migration_lock_key=''
release_id=''
keep_releases=3

usage() {
  echo 'usage: remote-deploy.sh --site-id ID --archive FILE --site-root /var/www/SITE --release-root /var/www/SITE/releases --current-path /var/www/SITE/current --shared-path /var/www/SITE/shared --runtime-mode static_export|node_server --server-lock-key KEY --release-id ID --health-url URL [--systemd-unit UNIT] [--migration-lock-key KEY] [--keep-releases N] [--apply]'
}

while (($#)); do
  case "$1" in
    --site-id) site_id=${2-}; shift 2 ;;
    --archive) archive=${2-}; shift 2 ;;
    --site-root) site_root=${2-}; shift 2 ;;
    --release-root) release_root=${2-}; shift 2 ;;
    --current-path) current_path=${2-}; shift 2 ;;
    --shared-path) shared_path=${2-}; shift 2 ;;
    --runtime-mode) runtime_mode=${2-}; shift 2 ;;
    --systemd-unit) systemd_unit=${2-}; shift 2 ;;
    --health-url) health_url=${2-}; shift 2 ;;
    --server-lock-key) server_lock_key=${2-}; shift 2 ;;
    --migration-lock-key) migration_lock_key=${2-}; shift 2 ;;
    --release-id) release_id=${2-}; shift 2 ;;
    --keep-releases) keep_releases=${2-}; shift 2 ;;
    --apply) apply=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
done

[[ $site_id =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || { echo 'invalid site id' >&2; exit 2; }
[[ $release_id =~ ^[0-9]{8}T[0-9]{6}Z$ ]] || { echo 'invalid release id' >&2; exit 2; }
for path_value in "$site_root" "$release_root" "$current_path" "$shared_path"; do
  [[ $path_value =~ ^/var/www/[A-Za-z0-9._/-]+$ ]] || { echo 'invalid site path' >&2; exit 2; }
done
site_root=${site_root%/}
[[ $release_root == "$site_root/"* && $current_path == "$site_root/"* && $shared_path == "$site_root/"* ]] || { echo 'release/current/shared paths must be inside site root' >&2; exit 2; }
[[ $release_root != "$current_path" && $release_root != "$shared_path" && $current_path != "$shared_path" ]] || { echo 'release/current/shared paths must be distinct' >&2; exit 2; }
[[ $runtime_mode == static_export || $runtime_mode == node_server ]] || { echo 'invalid runtime mode' >&2; exit 2; }
[[ $server_lock_key =~ ^[A-Za-z0-9._-]+$ ]] || { echo 'invalid server lock key' >&2; exit 2; }
[[ -z $migration_lock_key || $migration_lock_key =~ ^[A-Za-z0-9._-]+$ ]] || { echo 'invalid migration lock key' >&2; exit 2; }
[[ $keep_releases =~ ^[1-9][0-9]*$ ]] || { echo 'keep-releases must be positive' >&2; exit 2; }
[[ $health_url =~ ^https?://[^[:space:]]+$ ]] || { echo 'health URL must be http(s)' >&2; exit 2; }
if [[ $runtime_mode == node_server ]]; then
  [[ $systemd_unit =~ ^[A-Za-z0-9._@-]+$ ]] || { echo 'node_server requires a valid systemd unit' >&2; exit 2; }
else
  [[ -z $systemd_unit ]] || { echo 'static_export must not specify a systemd unit' >&2; exit 2; }
  [[ -z $migration_lock_key ]] || { echo 'static_export must not request a database migration' >&2; exit 2; }
fi

release="$release_root/$release_id"
echo "Deployment plan: $site_id -> $release ($runtime_mode), server lock $server_lock_key"
if ((apply == 0)); then
  echo 'DRY-RUN: no archive was read, build run, lock acquired, symlink switched, service reloaded, or release removed.'
  exit 0
fi

((EUID == 0)) || { echo '--apply must run as root' >&2; exit 1; }
[[ -f $archive ]] || { echo "archive not found: $archive" >&2; exit 1; }
for command_name in curl flock npm node systemctl tar; do
  command -v "$command_name" >/dev/null || { echo "missing dependency: $command_name" >&2; exit 1; }
done

site_root=$(realpath -m "$site_root")
release_root=$(realpath -m "$release_root")
current_name=$(basename "$current_path")
current_parent=$(realpath -m "$(dirname "$current_path")")
current_path="$current_parent/$current_name"
shared_path=$(realpath -m "$shared_path")
[[ $site_root == /var/www/* && $site_root != /var/www ]] || { echo 'unsafe resolved site root' >&2; exit 1; }
[[ $release_root == "$site_root/"* && $current_path == "$site_root/"* && $shared_path == "$site_root/"* ]] || { echo 'resolved site paths escaped site root' >&2; exit 1; }
release="$release_root/$release_id"
mkdir -p /var/lock/multi-site-sop "$release_root" "$shared_path"
release_prepared=0
release_switched=0
runtime_stage=''
npm_cache_dir=''

cleanup_failed_release() {
  status=$?
  trap - EXIT
  if [[ -n $npm_cache_dir && $npm_cache_dir == /dev/shm/npm-cache-* && -e $npm_cache_dir ]]; then
    rm -rf -- "$npm_cache_dir"
  fi
  if ((status != 0 && release_switched == 0)); then
    if [[ -n $runtime_stage && $runtime_stage == "$site_root/.runtime-"* && -e $runtime_stage ]]; then
      rm -rf -- "$runtime_stage"
    fi
    if ((release_prepared == 1)) && [[ $release == "$release_root/"* && -e $release ]]; then
      rm -rf -- "$release"
    fi
  fi
  exit "$status"
}
trap cleanup_failed_release EXIT

exec 9>"/var/lock/multi-site-sop/server-$server_lock_key.lock"
flock -w 300 9 || { echo 'server deployment lock timeout' >&2; exit 1; }

if tar -tzf "$archive" | grep -Eq '(^/|(^|/)\.\.(/|$)|(^|/)(\.env($|\.)|id_rsa$|id_ed25519$|.*\.pem$|\.agent-runtime(/|$)|node_modules(/|$)|\.next(/|$)|out(/|$)))'; then
  echo 'archive contains a forbidden secret, runtime state, dependency, or build artifact' >&2
  exit 1
fi

[[ ! -e $release ]] || { echo "release already exists: $release" >&2; exit 1; }
install -d -m 0750 "$release"
release_prepared=1
tar -xzf "$archive" -C "$release" --no-same-owner --no-same-permissions
[[ -f $release/package.json ]] || { echo 'release has no package.json' >&2; exit 1; }

load_site_env() {
  local env_file="$shared_path/site.env"
  local line key value
  [[ -f $env_file ]] || return 0

  while IFS= read -r line || [[ -n $line ]]; do
    line=${line%$'\r'}
    [[ -z $line || $line == \#* ]] && continue
    [[ $line == *=* ]] || { echo 'shared environment contains an invalid line' >&2; return 1; }
    key=${line%%=*}
    value=${line#*=}
    [[ $key =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || { echo 'shared environment contains an invalid key' >&2; return 1; }
    if ((${#value} >= 2)); then
      if [[ ${value:0:1} == '"' && ${value: -1} == '"' ]]; then
        value=${value:1:${#value}-2}
      elif [[ ${value:0:1} == "'" && ${value: -1} == "'" ]]; then
        value=${value:1:${#value}-2}
      fi
    fi
    export "$key=$value"
  done < "$env_file"
}

if [[ -f $release/package-lock.json ]]; then
  npm_cache_dir="/dev/shm/npm-cache-$site_id-$release_id"
  install -d -m 0700 "$npm_cache_dir"
  (load_site_env; cd "$release"; export npm_config_cache="$npm_cache_dir"; npm ci --include=dev --ignore-scripts=false)
  rm -rf -- "$npm_cache_dir"
  npm_cache_dir=''
  (load_site_env; cd "$release"; NODE_OPTIONS=--max-old-space-size=768 npm run build)
  package_runner=npm
elif [[ -f $release/pnpm-lock.yaml ]]; then
  command -v corepack >/dev/null || { echo 'corepack is required for pnpm' >&2; exit 1; }
  (load_site_env; cd "$release"; corepack pnpm install --frozen-lockfile; corepack pnpm run build)
  package_runner=pnpm
elif [[ -f $release/yarn.lock ]]; then
  command -v corepack >/dev/null || { echo 'corepack is required for yarn' >&2; exit 1; }
  (load_site_env; cd "$release"; corepack yarn install --immutable; corepack yarn build)
  package_runner=yarn
else
  echo 'a committed package-manager lockfile is required' >&2
  exit 1
fi

for build_root in "$release/.next" "$release/out"; do
  [[ -d $build_root ]] || continue
  if find "$build_root" -type f \( -name '.env' -o -name '.env.*' \) -print -quit | grep -q .; then
    echo 'environment file detected in Next build output' >&2
    exit 1
  fi
done

if [[ $runtime_mode == static_export ]]; then
  [[ -d $release/out ]] || { echo 'static_export build did not create out/' >&2; exit 1; }
else
  [[ -d $release/.next ]] || { echo 'node_server build did not create .next/' >&2; exit 1; }
  if [[ -f $release/prisma/schema.prisma ]]; then
    [[ -n $migration_lock_key ]] || { echo 'Prisma production release requires a migration lock key' >&2; exit 1; }
    exec 8>"/var/lock/multi-site-sop/migration-$migration_lock_key.lock"
    flock -w 300 8 || { echo 'database migration lock timeout' >&2; exit 1; }
    case $package_runner in
      npm) (load_site_env; cd "$release"; npm exec -- prisma migrate deploy) ;;
      pnpm) (load_site_env; cd "$release"; corepack pnpm exec prisma migrate deploy) ;;
      yarn) (load_site_env; cd "$release"; corepack yarn prisma migrate deploy) ;;
    esac
    flock -u 8
  fi

  standalone_dir="$release/.next/standalone"
  [[ -f $standalone_dir/server.js ]] || { echo 'node_server build did not create standalone server.js' >&2; exit 1; }
  mkdir -p "$standalone_dir/.next"
  cp -a "$release/.next/static" "$standalone_dir/.next/static"
  if [[ -d $release/public ]]; then
    cp -a "$release/public" "$standalone_dir/public"
  fi
  if [[ -d $release/data/products ]]; then
    mkdir -p "$standalone_dir/data/products"
    cp -a "$release/data/products/." "$standalone_dir/data/products/"
  fi

  runtime_stage="$site_root/.runtime-$release_id"
  [[ ! -e $runtime_stage ]] || { echo 'standalone runtime staging path already exists' >&2; exit 1; }
  mv "$standalone_dir" "$runtime_stage"
  rm -rf -- "$release"
  mv "$runtime_stage" "$release"
  runtime_stage=''
  [[ -f $release/server.js ]] || { echo 'standalone server.js was not promoted to release root' >&2; exit 1; }

  service_user=$(systemctl show --property=User --value "$systemd_unit")
  service_group=$(systemctl show --property=Group --value "$systemd_unit")
  [[ $service_user =~ ^[A-Za-z_][A-Za-z0-9_-]*$ ]] || { echo 'systemd unit has no safe service user' >&2; exit 1; }
  [[ $service_group =~ ^[A-Za-z_][A-Za-z0-9_-]*$ ]] || service_group=$service_user
  chown -R "$service_user:$service_group" "$release"
fi

previous=''
if [[ -L $current_path ]]; then
  previous=$(readlink -f "$current_path")
fi
rm -f -- "$current_path.next"
ln -s "$release" "$current_path.next"
mv -Tf "$current_path.next" "$current_path"
release_switched=1

rollback_current() {
  echo 'health check failed; reverting only this site' >&2
  if [[ -n $previous && -d $previous ]]; then
    rm -f -- "$current_path.rollback"
    ln -s "$previous" "$current_path.rollback"
    mv -Tf "$current_path.rollback" "$current_path"
    if [[ $runtime_mode == node_server ]]; then systemctl restart "$systemd_unit"; else nginx -t && systemctl reload nginx; fi
  fi
}

if [[ $runtime_mode == node_server ]]; then
  systemctl restart "$systemd_unit"
else
  nginx -t
  systemctl reload nginx
fi

healthy=0
for _ in 1 2 3 4 5; do
  if curl --fail --silent --show-error --max-time 10 "$health_url" >/dev/null; then healthy=1; break; fi
  sleep 2
done
if ((healthy == 0)); then
  rollback_current
  exit 1
fi

mapfile -t releases < <(find "$release_root" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort -r)
for old in "${releases[@]:$keep_releases}"; do
  candidate=$(realpath -m "$release_root/$old")
  [[ $candidate == "$release_root/"* ]] || { echo "refusing unsafe prune: $candidate" >&2; exit 1; }
  rm -rf -- "$candidate"
done

rm -f -- "$archive"
echo "DEPLOYMENT_VERIFIED: $site_id $release_id"
