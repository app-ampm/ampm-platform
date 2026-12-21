#!/usr/bin/env bash
# The outside check that AMPM is up (D-247): the website, the app and the API's health, asked from
# GitHub's machines by .github/workflows/uptime.yml. Prints one line per address, and exits 1 when any
# still fails after three tries, so a single dropped request raises no alarm.
#
#   bash infra/scripts/uptime-check.sh            # production
#   UPTIME_WAIT=0 bash infra/scripts/uptime-check.sh "Test|http://localhost:3923/health|\"status\":\"ok\""
#
# Each argument is "<name>|<address>|<text the page must hold>"; the text may be empty.
set -euo pipefail

TRIES="${UPTIME_TRIES:-3}"
WAIT="${UPTIME_WAIT:-20}"

if (($# == 0)); then
  set -- \
    "Website|https://site.ampmverse.com/|" \
    "App|https://app.ampmverse.com/|" \
    "API|https://app.ampmverse.com/_api/health|\"status\":\"ok\""
fi

# probe <address> <text>: prints why it failed, or nothing.
probe() {
  local body status
  body="$(mktemp)"
  status="$(curl --silent --show-error --location --max-time 20 --output "$body" \
    --write-out '%{http_code}' "$1" 2>"$body.err")" || {
    printf 'no answer (%s)' "$(tr '\n' ' ' <"$body.err" | cut -c1-160)"
    rm -f "$body" "$body.err"
    return 0
  }
  if [[ "$status" != 200 ]]; then
    printf 'HTTP %s' "$status"
  elif [[ -n "$2" ]] && ! grep -qF -- "$2" "$body"; then
    printf 'HTTP 200 without the expected text'
  fi
  rm -f "$body" "$body.err"
}

down=0
for target in "$@"; do
  IFS='|' read -r name address text <<<"$target"
  for ((try = 1; try <= TRIES; try++)); do
    why="$(probe "$address" "$text")"
    [[ -z "$why" ]] && break
    ((try < TRIES)) && sleep "$WAIT"
  done
  if [[ -z "$why" ]]; then
    printf 'up    %s %s\n' "$name" "$address"
  else
    printf 'DOWN  %s %s: %s\n' "$name" "$address" "$why"
    down=1
  fi
done
exit "$down"
