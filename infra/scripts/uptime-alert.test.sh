#!/usr/bin/env bash
# Test of infra/scripts/uptime-alert.sh against a `gh` stub that answers the issue list and the timer's runs
# from files and logs every change it is asked for. The stub cannot tell whether GitHub's own search finds the
# issue, which is how the first version failed (D-255), so it holds the script to the addresses that were
# tried on GitHub.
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
  case "$2" in
    "repos/ampm/test/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100") answer=issues ;;
    "repos/ampm/test/actions/workflows/uptime.yml/runs?event=workflow_dispatch&per_page=5") answer=runs ;;
    *) exit 9 ;;
  esac
  jq -r "$4" "$WORK/$answer.json"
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

# timer_ran <minutes ago>: the newest run that the timer started.
timer_ran() {
  jq -n "{workflow_runs: [{created_at: (now - $1 * 60 | todate)}]}" >"$work/runs.json"
}

alert='{"number":5,"title":"AMPM is down"}'
other='{"number":6,"title":"Something else"}'
pull='{"number":8,"title":"AMPM is down","pull_request":{}}'
sees_up=$'up    Website https://example.test/\nup    App https://app.example.test/'
sees_down=$'DOWN  Website https://example.test/: HTTP 522\nup    App https://app.example.test/'
created='^issue create --title AMPM is down .*HTTP 502.*'
assigned=' issue edit 7 --add-assignee owner $'
timer_ran 4

# The timer started the run and passed on what Cloudflare saw.
export EVENT=workflow_dispatch
CLOUDFLARE="$sees_down" expect "an outage that both networks see opens the alert, says what each saw, and assigns it" \
  "[$other]" "${created}another network.*HTTP 522.*https://run.test.*$assigned" down "$work/result.txt"
CLOUDFLARE="$sees_down" expect "an outage that goes on opens no second alert" \
  "[$other,$alert]" none down "$work/result.txt"
CLOUDFLARE="$sees_up" expect "a refusal of GitHub's machines alone opens no alert" \
  "[$other]" none down "$work/result.txt"
CLOUDFLARE="$sees_up" expect "a refusal of GitHub's machines alone keeps no alert open" \
  "[$other,$alert]" '^issue close 5 --comment [^#]*$' down "$work/result.txt"
CLOUDFLARE="$sees_down" expect "GitHub's answer closes the alert, and only the alert, whatever Cloudflare saw" \
  "[$other,$alert,$pull]" '^issue close 5 --comment [^#]*$' up
CLOUDFLARE="$sees_up" expect "up with nothing open changes nothing" "[$other]" none up
CLOUDFLARE="$sees_down" NO_ASSIGN=1 expect "an owner who cannot be assigned still gets an open alert" \
  "[]" 'issue create' down "$work/result.txt"

# Nothing was passed on: a run by hand, or a Worker from before D-300.
expect "without Cloudflare's word GitHub's own opens the alert, and it says so" \
  "[$other]" "${created}Only GitHub asked.*$assigned" down "$work/result.txt"

# GitHub's backup schedule never knows what Cloudflare saw.
export EVENT=schedule
expect "a backup run leaves the alert to a timer that runs" "[$other]" none down "$work/result.txt"
expect "a backup run closes the alert when everything answers" "[$alert]" '^issue close 5 ' up
timer_ran 40
expect "a backup run opens the alert once the timer has stopped" \
  "[$other]" "${created}Only GitHub asked.*$assigned" down "$work/result.txt"
echo '{"message":"Not Found"}' >"$work/runs.json"
expect "a backup run opens the alert when it cannot tell whether the timer runs" \
  "[$other]" "${created}Only GitHub asked" down "$work/result.txt"

if ((failures > 0)); then
  echo "$failures failed" >&2
  exit 1
fi
