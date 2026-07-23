#!/usr/bin/env bash
set -Eeuo pipefail

apply=0
health_url=''
systemd_unit=''
expected_text=''
attempts=5

while (($#)); do
  case "$1" in
    --health-url) health_url=${2-}; shift 2 ;;
    --systemd-unit) systemd_unit=${2-}; shift 2 ;;
    --expected-text) expected_text=${2-}; shift 2 ;;
    --attempts) attempts=${2-}; shift 2 ;;
    --apply) apply=1; shift ;;
    -h|--help) echo 'usage: verify-production.sh --health-url URL [--systemd-unit UNIT] [--expected-text TEXT] [--attempts N] [--apply]'; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

[[ $health_url =~ ^https?://[^[:space:]]+$ ]] || { echo 'health URL must be http(s)' >&2; exit 2; }
[[ -z $systemd_unit || $systemd_unit =~ ^[A-Za-z0-9._@-]+$ ]] || { echo 'invalid systemd unit' >&2; exit 2; }
[[ $attempts =~ ^[1-9][0-9]*$ && $attempts -le 20 ]] || { echo 'attempts must be 1..20' >&2; exit 2; }

echo "Verification plan: URL=$health_url service=${systemd_unit:-none} attempts=$attempts"
if ((apply == 0)); then
  echo 'DRY-RUN: no network request or service query was made.'
  exit 0
fi

if [[ -n $systemd_unit ]]; then
  systemctl is-active --quiet "$systemd_unit" || { echo "service is not active: $systemd_unit" >&2; exit 1; }
fi

for ((attempt=1; attempt<=attempts; attempt++)); do
  body=$(curl --fail --silent --show-error --max-time 10 "$health_url" || true)
  if [[ -n $body && (-z $expected_text || $body == *"$expected_text"*) ]]; then
    echo "PRODUCTION_VERIFIED: attempt=$attempt"
    exit 0
  fi
  sleep 2
done

echo 'production health verification failed' >&2
exit 1
