#!/usr/bin/env bash
# Test of infra/scripts/uptime-alert.sh against a `gh` stub that answers the issue list from a file and logs
# every change it is asked for. The stub cannot tell whether GitHub's own search finds the issue, which is
# how the first version failed (D-255), so it holds the script to the address that was tried on GitHub.
#   bash infra/scripts/uptime-alert.test.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0

mkdir -p "$work/bin"
cat >"$work/bin/gh" <<'STUB'
#!/usr/bin/env bash
if [[ "$1" == api ]]; then
  [[ "$2" == "repos/ampm/test/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100" ]] || exit 9
  jq -r "$4" "$WORK/issues.json"
  exit
fi
printf '%s\n' "$*" >>"$WORK/changes"
[[ "$2" == edit && -n "${NO_ASSIGN:-}" ]] && exit 1
[[ "$2" == create ]] && echo "https://github.com/ampm/test/issues/7"
exit 0
STUB
chmod +x "$work/bin/gh"
printf 'DOWN  Website https://example.test/: HTTP 502\n' >"$work/result.txt"

# expect <name> <open issues as JSON> <the changes asked for, one extended regex, or "none"> <arguments...>
expect() {
  local name="$1" issues="$2" want="$3" got
  shift 3
  printf '%s' "$issues" >"$work/issues.json"
  : >"$work/changes"
  if ! PATH="$work/bin:$PATH" WORK="$work" GH_REPO=ampm/test OWNER=owner RUN_URL=https://run.test \
    bash "$here/uptime-alert.sh" "$@" >"$work/out" 2>&1; then
    got="the script failed: $(cat "$work/out")"
  else
    got="$(tr '\n' ' ' <"$work/changes")"
  fi
  if [[ "$want" == none && -z "$got" ]] || [[ "$want" != none && "$got" =~ $want ]]; then
    printf 'ok   %s\n' "$name"
  else
    printf 'FAIL %s\n     wanted %s\n     got    %s\n' "$name" "$want" "${got:-none}" >&2
    failures=$((failures + 1))
  fi
}

alert='{"number":5,"title":"AMPM is down"}'
other='{"number":6,"title":"Something else"}'
pull='{"number":8,"title":"AMPM is down","pull_request":{}}'

expect "down opens the alert with what failed, and assigns it" "[$other]" \
  '^issue create --title AMPM is down .*HTTP 502.*https://run.test.* issue edit 7 --add-assignee owner $' \
  down "$work/result.txt"
expect "down again opens no second alert" "[$other,$alert]" none down "$work/result.txt"
expect "up closes the alert, and only the alert" "[$other,$alert,$pull]" '^issue close 5 --comment [^#]*$' up
expect "up with nothing open changes nothing" "[$other]" none up
NO_ASSIGN=1 expect "an owner who cannot be assigned still gets an open alert" "[]" 'issue create' \
  down "$work/result.txt"

if ((failures > 0)); then
  echo "$failures failed" >&2
  exit 1
fi
