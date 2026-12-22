#!/usr/bin/env bash
# Test of infra/scripts/uptime-check.sh against a `curl` stub, whose answer the address names.
#   bash infra/scripts/uptime-check.test.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0

mkdir -p "$work/bin"
cat >"$work/bin/curl" <<'STUB'
#!/usr/bin/env bash
while (($# > 0)); do
  case "$1" in
    --output) output="$2"; shift ;;
    https://*) address="$1" ;;
  esac
  shift
done
printf 'the page' >"$output"
case "$address" in
  *silent*) sleep 1; echo "curl: (28) Connection timed out" >&2; exit 28 ;;
  *broken*) printf 502 ;;
  *second-try*)
    if [[ -e "$WORK/tried" ]]; then printf 200; else : >"$WORK/tried"; printf 503; fi ;;
  *) printf 200 ;;
esac
STUB
chmod +x "$work/bin/curl"

# expect <name> <exit code> <the lines printed> <targets...>
expect() {
  local name="$1" want="$2 $3" got code=0
  shift 3
  got="$(PATH="$work/bin:$PATH" WORK="$work" UPTIME_WAIT=0 bash "$here/uptime-check.sh" "$@" 2>&1)" || code=$?
  if [[ "$code $got" == "$want" ]]; then
    printf 'ok   %s\n' "$name"
  else
    printf 'FAIL %s\n     wanted %s\n     got    %s\n' "$name" "$want" "$code $got" >&2
    failures=$((failures + 1))
  fi
}

expect "every address answers" 0 $'up    One https://one.test/\nup    Two https://two.test/' \
  "One|https://one.test/|" "Two|https://two.test/|the page"
expect "each address that fails says why, in the order asked" 1 \
  $'DOWN  One https://silent.test/: no answer (curl: (28) Connection timed out )\nDOWN  Two https://broken.test/: HTTP 502\nDOWN  Three https://three.test/: HTTP 200 without the expected text\nup    Four https://four.test/' \
  "One|https://silent.test/|" "Two|https://broken.test/|" "Three|https://three.test/|something else" \
  "Four|https://four.test/|"
expect "one dropped request is no failure" 0 'up    One https://second-try.test/' "One|https://second-try.test/|"

# Three silent addresses take three seconds together, or nine one after the other. The alert's ten minutes
# rest on this (D-300).
started=$SECONDS
silent='no answer (curl: (28) Connection timed out )'
expect "a server that is down is asked for every address at once" 1 \
  "DOWN  A https://a.silent.test/: $silent"$'\n'"DOWN  B https://b.silent.test/: $silent"$'\n'"DOWN  C https://c.silent.test/: $silent" \
  "A|https://a.silent.test/|" "B|https://b.silent.test/|" "C|https://c.silent.test/|"
if ((SECONDS - started > 6)); then
  echo "FAIL the addresses were asked one after the other: $((SECONDS - started)) seconds" >&2
  failures=$((failures + 1))
fi

if ((failures > 0)); then
  echo "$failures failed" >&2
  exit 1
fi
