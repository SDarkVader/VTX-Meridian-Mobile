#!/usr/bin/env bash
set -euo pipefail
umask 077
d=/var/tmp/vtx-phone.p62U6f
if [[ $# -lt 2 || $# -gt 4 ]]; then printf '%s\n' 'Usage: start-azure-idle-preview.sh STAGED_DIR PINNED_COMMIT [READER_SHA256] [PARKED_HOST_SHA256]' >&2; exit 2; fi
w=$(realpath "$1")
rev=$2
[[ "$rev" =~ ^[0-9a-f]{40}$ ]]
flight_digest=${VTX_FLIGHT_HOST_SHA256:-}
[[ -z "$flight_digest" || "$flight_digest" =~ ^[0-9a-f]{64}$ ]]
reader_digest=${3:-}
parked_digest=${4:-}
[[ -z "$parked_digest" || "$parked_digest" =~ ^[0-9a-f]{64}$ ]]
[[ -z "$parked_digest" || "$parked_digest" != "$reader_digest" ]]
[[ -z "$reader_digest" || "$reader_digest" =~ ^[0-9a-f]{64}$ ]]
h=vtx-mobile-test.ukwest.cloudapp.azure.com
test "$(git -C "$w" rev-parse HEAD)" = "$rev"
test -s "$w/public-voice/pocket-voice-seat.mjs"
test -x "$d/caddy" && test -x "$d/.venv/bin/python" && test -f "$d/Caddyfile"
if [ -n "$(ss -Hltn '( sport = :443 or sport = :18772 )')" ]; then echo 'STOP: preview ports already in use; nothing changed'; exit 1; fi
id=$(date +%s)
work=$(runuser -u azureuser -- mktemp -d "$d/voice-check.XXXXXX")
root="$work/solver"
session="$work/session"
solver="vtx-voice-check-solver-$id"
web="vtx-voice-check-web-$id"
cleanup(){ systemctl stop "$web" "$solver" 2>/dev/null || :; }
trap cleanup EXIT
install -d -o azureuser -g azureuser "$root"
find "$d/solver" -mindepth 1 -maxdepth 1 ! -name public ! -name pocket_fleet_candidate.py ! -name voice_pilot_boundary.py ! -name pocket_propulsion_interlock.py -exec cp -a --reflink=auto -t "$root" -- {} +
cp -a --reflink=auto "$w/public-voice" "$root/public"
chown -R azureuser:azureuser "$root/public"
install -o azureuser -g azureuser -m 0644 "$w/runtime/pocket_fleet_candidate.py" "$w/runtime/voice_pilot_boundary.py" "$w/runtime/pocket_propulsion_interlock.py" "$root/"
systemd-run --quiet --unit="$solver" -p User=azureuser -p NoNewPrivileges=yes -p RuntimeMaxSec=3600 --setenv="VTX_FLIGHT_HOST_SHA256=$flight_digest" --setenv=PYTHONDONTWRITEBYTECODE=1 --setenv="VTX_VOICE_READER_SHA256=$reader_digest" --setenv="VTX_PARKED_HOST_SHA256=$parked_digest" -- "$d/.venv/bin/python" "$root/pocket_fleet_candidate.py" --root "$root" --session "$session" --fleet-preview --strict-voice --azure-preview-origin "https://$h"
for i in $(seq 1 90); do
  [ ! -s "$session/voice-host.json" ] || break
  systemctl is-active --quiet "$solver" || { echo "STOP: solver ended before readiness ($solver)"; exit 1; }
  sleep 1
done
test -s "$session/ready.json" && test -s "$session/voice-host.json"
# No mission, action, operator or seat requests are made during startup.
"$d/.venv/bin/python" "$w/tests/verify_azure_idle_start.py" "$session" "$h"
systemd-run --quiet --unit="$web" -p User=azureuser -p NoNewPrivileges=yes -p AmbientCapabilities=CAP_NET_BIND_SERVICE -p CapabilityBoundingSet=CAP_NET_BIND_SERVICE -p RuntimeMaxSec=3600 --setenv="XDG_DATA_HOME=$d/caddy-data" --setenv="XDG_CONFIG_HOME=$d/caddy-config" -- "$d/caddy" run --config "$d/Caddyfile" --adapter caddyfile
for i in $(seq 1 12); do
  if curl -fsS --max-time 3 --resolve "$h:443:127.0.0.1" "https://$h/login" -o /dev/null; then ok=1; break; fi
  sleep 1
done
test "${ok:-0}" = 1
trap - EXIT
printf 'VOICE_PREVIEW_READY %s %s\n' "$rev" "$id"
