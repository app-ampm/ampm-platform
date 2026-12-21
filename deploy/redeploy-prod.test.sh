#!/usr/bin/env bash
# Test of deploy/redeploy-prod.sh's app-image prune (the lines after the health gate passes) against a
# `docker` stub: a release keeps itself and the image it replaced, the rollback target, and drops older
# ones; a rerun of the same commit (an environment change) and a first deploy name no new target, so they
# drop nothing. A same-commit rerun used to keep the running image alone and delete the image a rollback
# by hand needs (the Slice 3 rollback, docs/data-model.md). Every successful deploy also trims the build
# cache to 8 GiB, least recently used first, once (D-186). The 7-day window it replaces freed nothing: with
# a deploy a day, no entry got that old. A prune that fails is logged with the daemon's own error and the
# deploy carries on, since the release has passed its gate. The preflight's checks of the box override are
# tested the same way: the override example passes, and an override without the antivirus lines, or
# without an https, non-local PUBLIC_SITE_URL (D-188 §6), stops the deploy before anything is built. Every
# PUBLIC_SITE_URL line is checked (an api block and a worker block each have one when the override does
# not share them), quoted or not, with or without a comment; a local host in any case, with a trailing dot
# or as 0.0.0.0, a user name, a query or a path is refused. Each block is cut from the script itself, so
# the test runs what the box runs.
#   bash deploy/redeploy-prod.test.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0

ok() { printf 'ok   %s\n' "$1"; }
bad() {
  printf 'FAIL %s\n' "$1" >&2
  failures=$((failures + 1))
}

# From the line that records the image that passed to the line before the closing health print.
block="$(awk '
  /^printf .%s\\n. "\$AMPM_IMAGE" >"\$STATE\/app-image"/ { on = 1 }
  on && /^curl -s "http:\/\/127\.0\.0\.1/ { exit }
  on { print }
' "$here/redeploy-prod.sh")"
if [[ -z "$block" ]]; then
  echo "FAIL could not find the prune block in deploy/redeploy-prod.sh" >&2
  exit 1
fi

mkdir -p "$work/bin"
cat >"$work/bin/docker" <<'STUB'
#!/usr/bin/env bash
if [[ "$1 $2" == "image ls" ]]; then
  printf '%s\n' ampm-prod-app:aaaaaaaaaaaa ampm-prod-app:bbbbbbbbbbbb ampm-prod-app:cccccccccccc
elif [[ "$1 $2" == "image rm" ]]; then
  printf '%s\n' "$3" >>"$REMOVED"
elif [[ "$1 $2" == "builder prune" ]]; then
  shift 2
  printf '%s\n' "$*" >>"$BUILDER"
  if [[ -n "${STUB_PRUNE_ERROR:-}" ]]; then
    printf '%s\n' "$STUB_PRUNE_ERROR" >&2
    exit 1
  fi
  echo "Total reclaimed space: 0B"
fi
STUB
chmod +x "$work/bin/docker"

# prune <case> <image that passed> <image it replaced, or ""> <images expected removed, space-separated>
#   [NAME=value ...]: runs the block with the stub; what it logs is in $work/<case>/log.
prune() {
  local state="$work/$1" status=0
  mkdir -p "$state"
  : >"$state/removed"
  : >"$state/builder"
  : >"$state/log"
  env REMOVED="$state/removed" BUILDER="$state/builder" LOG="$state/log" PATH="$work/bin:$PATH" \
    AMPM_IMAGE="$2" previous_app="$3" STATE="$state" "${@:5}" \
    bash -c "set -euo pipefail; log() { printf '%s\n' \"\$*\" >>\"\$LOG\"; }; write_compose_env() { :; }; $block" ||
    status=$?
  local removed recorded builder
  removed="$(sort "$state/removed" | tr '\n' ' ' | sed 's/ $//')"
  recorded="$(cat "$state/app-image")"
  builder="$(cat "$state/builder")"
  if ((status == 0)); then ok "$1 carries on (exit 0)"; else bad "$1 exits $status, not 0"; fi
  if [[ "$removed" == "$4" ]]; then ok "$1 removes '${4:-nothing}'"; else bad "$1 removes '${removed:-nothing}', not '${4:-nothing}'"; fi
  if [[ "$recorded" == "$2" ]]; then ok "$1 records $2"; else bad "$1 records '$recorded', not $2"; fi
  if [[ "$builder" == "-f --max-used-space 8GB" ]]; then
    ok "$1 trims the build cache to 8 GiB, once"
  else
    bad "$1 runs 'docker builder prune' with '${builder:-nothing}', not once with '-f --max-used-space 8GB'"
  fi
}
# logged <case> <text>: the case's log holds the text.
logged() {
  if grep -qF -- "$2" "$work/$1/log"; then
    ok "$1 logs '$2'"
  else
    bad "$1 does not log '$2'"
    sed 's/^/     | /' "$work/$1/log" >&2
  fi
}

prune "a new release" ampm-prod-app:cccccccccccc ampm-prod-app:bbbbbbbbbbbb ampm-prod-app:aaaaaaaaaaaa
prune "a rerun of the same commit" ampm-prod-app:cccccccccccc ampm-prod-app:cccccccccccc ""
prune "a first deploy" ampm-prod-app:cccccccccccc "" ""
logged "a new release" "build cache trimmed to 8 GiB, least recently used first (Total reclaimed space: 0B)"
prune "a release whose build-cache prune fails" ampm-prod-app:cccccccccccc ampm-prod-app:bbbbbbbbbbbb \
  ampm-prod-app:aaaaaaaaaaaa STUB_PRUNE_ERROR="Error response from daemon: a prune operation is already running"
logged "a release whose build-cache prune fails" "WARNING: the build-cache prune failed"
logged "a release whose build-cache prune fails" "Error response from daemon: a prune operation is already running"

# The override checks: from the antivirus check to the line before the secrets check.
preflight="$(awk '
  /^# Production refuses the stub virus scanner/ { on = 1 }
  on && /^AMPM_PROD_SECRETS=/ { exit }
  on { print }
' "$here/redeploy-prod.sh")"
if [[ "$preflight" != *PUBLIC_SITE_URL* || "$preflight" != *AV_PROVIDER* ]]; then
  echo "FAIL could not find the override checks in deploy/redeploy-prod.sh" >&2
  exit 1
fi
example="$here/app-ampmverse/compose.production-box.example.yml"

# override <case> <file> <expected: pass, or text the refusal must hold>
override() {
  local out status=0
  out="$(env OVR="$2" bash -c "set -euo pipefail; die() { printf '%s\n' \"\$*\"; exit 1; }; $preflight" 2>&1)" ||
    status=$?
  if [[ "$3" == pass ]]; then
    if ((status == 0)); then ok "$1 passes the preflight"; else bad "$1 is refused: $out"; fi
  elif ((status != 0)) && [[ "$out" == *"$3"* ]]; then
    ok "$1 is refused, naming $3"
  else
    bad "$1 is not refused for $3 (exit $status: $out)"
  fi
}
# variant <case> <sed expression>: the example override with one change.
variant() {
  sed -E "$2" "$example" >"$work/$1.yml"
  printf '%s' "$work/$1.yml"
}
# twice <case> <api value> <worker value>: the example with the site address set in an api block and a
# worker block of their own, as an override written without the shared anchor would have it.
twice() {
  awk -v api="$2" -v worker="$3" '
    /^ +PUBLIC_SITE_URL:/ { next }
    { print }
    /^  api:/ { print "    environment:"; print "      PUBLIC_SITE_URL: " api }
    /^  worker:/ { print "    environment:"; print "      PUBLIC_SITE_URL: " worker }
  ' "$example" >"$work/$1.yml"
  printf '%s' "$work/$1.yml"
}

override "the override example" "$example" pass
override "a quoted site address with a trailing slash" \
  "$(variant quoted 's#^([[:space:]]+PUBLIC_SITE_URL:).*#\1 "https://site.ampmverse.com/"#')" pass
override "an override without PUBLIC_SITE_URL" "$(variant no-site '/^[[:space:]]+PUBLIC_SITE_URL:/d')" PUBLIC_SITE_URL
override "a plain-http site address" \
  "$(variant http-site 's#^([[:space:]]+PUBLIC_SITE_URL:).*#\1 http://site.ampmverse.com#')" PUBLIC_SITE_URL
override "a localhost site address" \
  "$(variant local-site 's#^([[:space:]]+PUBLIC_SITE_URL:).*#\1 https://localhost:3417#')" PUBLIC_SITE_URL
override "a site address with a path" \
  "$(variant path-site 's#^([[:space:]]+PUBLIC_SITE_URL:).*#\1 https://site.ampmverse.com/hotel-form#')" PUBLIC_SITE_URL
override "a single-quoted site address with a trailing comment" \
  "$(variant commented "s#^([[:space:]]+PUBLIC_SITE_URL:).*#\\1 'https://site.ampmverse.com' \\# the website#")" pass
override "an upper-case local site address" \
  "$(variant upper-local 's#^([[:space:]]+PUBLIC_SITE_URL:).*#\1 https://LOCALHOST:3417#')" PUBLIC_SITE_URL
override "a local site address with a trailing dot" \
  "$(variant dot-local 's#^([[:space:]]+PUBLIC_SITE_URL:).*#\1 https://localhost.#')" PUBLIC_SITE_URL
override "an unspecified site address" \
  "$(variant any-site 's#^([[:space:]]+PUBLIC_SITE_URL:).*#\1 https://0.0.0.0#')" PUBLIC_SITE_URL
override "a site address with a user name" \
  "$(variant userinfo 's#^([[:space:]]+PUBLIC_SITE_URL:).*#\1 https://ampm:secret@site.ampmverse.com#')" PUBLIC_SITE_URL
override "a site address with a query" \
  "$(variant query-site 's#^([[:space:]]+PUBLIC_SITE_URL:).*#\1 https://site.ampmverse.com?x=1#')" PUBLIC_SITE_URL
override "a site address in both the api and the worker blocks" \
  "$(twice both-blocks https://site.ampmverse.com '"https://site.ampmverse.com"')" pass
override "a worker block whose site address is local" \
  "$(twice local-worker https://site.ampmverse.com https://localhost:3417)" PUBLIC_SITE_URL
override "an override without the antivirus lines" "$(variant no-av '/^[[:space:]]+AV_PROVIDER:/d')" AV_PROVIDER

# The Razorpay test-key check: from its comment to its closing "fi".
keycheck="$(awk '
  /^# Production refuses a Razorpay test key/ { on = 1 }
  on { print }
  on && /^fi$/ { exit }
' "$here/redeploy-prod.sh")"
if [[ "$keycheck" != *rzp_test_* ]]; then
  echo "FAIL could not find the Razorpay key check in deploy/redeploy-prod.sh" >&2
  exit 1
fi
# razorpay_key <case> <key id> <override> <expected: pass, or text the refusal must hold>
razorpay_key() {
  local out status=0
  mkdir -p "$work/secrets"
  printf 'RAZORPAY_KEY_ID=%s\n' "$2" >"$work/secrets/app.env"
  out="$(env OVR="$3" SECRETS="$work/secrets" bash -c "set -euo pipefail; die() { printf '%s\n' \"\$*\"; exit 1; }; $keycheck" 2>&1)" ||
    status=$?
  if [[ "$4" == pass ]]; then
    if ((status == 0)); then ok "$1 passes"; else bad "$1 is refused: $out"; fi
  elif ((status != 0)) && [[ "$out" == *"$4"* ]]; then
    ok "$1 is refused, naming $4"
  else
    bad "$1 is not refused for $4 (exit $status: $out)"
  fi
}
no_allowance="$(variant no-test-mode '/RAZORPAY_TEST_MODE_ALLOWED:/d')"
razorpay_key "a Razorpay test key with the allowance" rzp_test_x "$example" pass
razorpay_key "a Razorpay test key without the allowance" rzp_test_x "$no_allowance" RAZORPAY_TEST_MODE_ALLOWED
razorpay_key "a quoted Razorpay test key without the allowance" '"rzp_test_x"' "$no_allowance" RAZORPAY_TEST_MODE_ALLOWED
razorpay_key "a live Razorpay key without the allowance" rzp_live_x "$no_allowance" pass

if ((failures > 0)); then
  echo "$failures redeploy-prod check(s) failed" >&2
  exit 1
fi
echo "all redeploy-prod checks passed"
