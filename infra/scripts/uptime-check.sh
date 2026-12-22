#!/usr/bin/env bash
# The outside check that AMPM is up (D-247): the website, the app and the API's health, asked from
# GitHub's machines by .github/workflows/uptime.yml. Prints one line per address, and exits 1 when any
# still fails after three tries, so a single dropped request raises no alarm. The addresses are asked at the
# same time, so a server that is down takes under two minutes to report (D-300).
#
#   bash infra/scripts/uptime-check.sh            # production
#   UPTIME_WAIT=0 bash infra/scripts/uptime-check.sh "Test|http://localhost:3923/health|\"status\":\"ok\""
#
# Each argument is "<name>|<address>|<text the page must hold>"; the text may be empty. The Cloudflare timer
# asks the same addresses (infra/uptime-timer/worker.mjs): change both, or its test fails.
set -euo pipefail

TRIES="${UPTIME_TRIES:-3}"
WAIT="${UPTIME_WAIT:-20}"

if (($# == 0)); then
  set -- \
    "Website|https://site.ampmverse.com/|" \
    "App|https://app.ampmverse.com/|" \
    "API|https://app.ampmverse.com/_api/health|\"status\":\"ok\""
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# probe <address> <text> <scratch file>: prints why it failed, or nothing.
probe() {
  local status
  status="$(curl --silent --show-error --location --max-time 20 --output "$3" \
    --write-out '%{http_code}' "$1" 2>"$3.err")" || {
    printf 'no answer (%s)' "$(tr '\n' ' ' <"$3.err" | cut -c1-160)"
    return 0
  }
  if [[ "$status" != 200 ]]; then
    printf 'HTTP %s' "$status"
  elif [[ -n "$2" ]] && ! grep -qF -- "$2" "$3"; then
    printf 'HTTP 200 without the expected text'
  fi
}

# ask <target> <scratch file>: prints the address's line, and fails if no try got the right answer.
ask() {
  local name address text try why
  IFS='|' read -r name address text <<<"$1"
  for ((try = 1; try <= TRIES; try++)); do
    why="$(probe "$address" "$text" "$2")"
    if [[ -z "$why" ]]; then
      printf 'up    %s %s\n' "$name" "$address"
      return 0
    fi
    if ((try < TRIES)); then sleep "$WAIT"; fi
  done
  printf 'DOWN  %s %s: %s\n' "$name" "$address" "$why"
  return 1
}

asked=()
for target in "$@"; do
  ask "$target" "$work/${#asked[@]}" >"$work/${#asked[@]}.line" &
  asked+=($!)
done

down=0
for i in "${!asked[@]}"; do
  wait "${asked[$i]}" || down=1
  cat "$work/$i.line"
done
exit "$down"
