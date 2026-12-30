#!/usr/bin/env bash
# Test of deploy/keep-logs.sh and deploy/slow-routes.py (D-471), against a `docker` stub that answers `logs` as Docker
# does, with --since and --until: what is new is kept once, a run that cannot read a log keeps nothing of it and asks for
# the same time again, old files go, the line in the crontab, and yesterday's slowest route named from what was kept.
#   bash deploy/keep-logs.test.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0

want() {
  local name="$1"
  shift
  if "$@"; then
    printf 'ok   %s\n' "$name"
  else
    printf 'FAIL %s\n' "$name" >&2
    [[ ! -s "$work/out" ]] || sed 's/^/     | /' "$work/out" >&2
    failures=$((failures + 1))
  fi
}

mkdir -p "$work/bin" "$work/vhost"
# The log of ampm-api-1 is a file of "<when> <line>"; the worker's container isn't there.
cat >"$work/bin/docker" <<'STUB'
#!/usr/bin/env bash
last="${*: -1}"
[[ "$last" == ampm-api-1 ]] || exit 1
[[ "$1" == logs ]] || exit 0
printf '%s\n' "$*" >>"$CALLS"
since="" until="9"
while [[ $# -gt 1 ]]; do
  case "$1" in --since) since="$2" ;; --until) until="$2" ;; esac
  shift
done
awk -v since="$since" -v until="$until" '$1 >= since && $1 < until { sub(/^[^ ]+ /, ""); print }' "$LOG"
exit "${STUB_LOGS_EXIT:-0}"
STUB
cat >"$work/bin/date" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "$NOW"
STUB
cat >"$work/bin/crontab" <<'STUB'
#!/usr/bin/env bash
if [[ "$1" == -l ]]; then cat "$CRONTAB" 2>/dev/null; else cat >"$CRONTAB"; fi
STUB
# shellcheck disable=SC2016  # the stub's own variable
printf '#!/usr/bin/env bash\nexit "${STUB_LOCKED:-0}"\n' >"$work/bin/flock"
chmod +x "$work/bin/"*
export LOG="$work/log" CALLS="$work/calls" CRONTAB="$work/crontab"
logs="$work/vhost/ampm-backups/logs"

keep() {
  env PATH="$work/bin:$PATH" VHOST_ROOT="$work/vhost" NOW="$1" bash "$here/keep-logs.sh" >"$work/out" 2>&1
}
refuses() { ! "$@"; }
kept() { [[ "$(gzip -dc "$logs/ampm-api-1-$1.log.gz")" == "$2" ]]; }
files() { [[ "$(find "$logs" -name '*.log.gz' | wc -l | tr -d ' ')" == "$1" ]]; }
request() { printf '%s {"level":"info","event":"http.request","time":"%s","fields":{"method":"GET","route":"%s","status":%s,"ms":%s}}\n' "$1" "$1" "$2" "$3" "$4"; }

echo "# 1. What is new is kept, once"
printf '%s\n' "2027-01-04T10:00:00Z first" "2027-01-05T00:01:00Z second" "2027-01-05T09:00:00Z third" >"$LOG"
want "a first run keeps all there is" keep 2027-01-05T00:05:00Z
want "up to now" kept 20270105T000500Z $'first\nsecond'
want "the next one what came since" keep 2027-01-06T00:05:00Z
want "and no more" kept 20270106T000500Z third
want "from the time the first one ended" grep -q -- "--since 2027-01-05T00:05:00Z --until 2027-01-06T00:05:00Z" "$CALLS"
want "a container that isn't there is passed over" files 2
want "nobody else can read them" test "$(find "$logs" -name '*.log.gz' -perm 600 | wc -l | tr -d ' ')" == 2

echo "# 2. A log that cannot be read"
printf '%s\n' "2027-01-06T09:00:00Z fourth" >>"$LOG"
export STUB_LOGS_EXIT=1
want "fails" refuses keep 2027-01-07T00:05:00Z
unset STUB_LOGS_EXIT
want "and leaves nothing that looks kept" files 2
want "the next run" keep 2027-01-08T00:05:00Z
want "still keeps what came meanwhile" kept 20270108T000500Z fourth
export STUB_LOCKED=1
want "a run beside another one stops" refuses keep 2027-01-09T00:05:00Z
unset STUB_LOCKED

echo "# 3. Old files go"
touch -t 202601010000 "$logs/ampm-api-1-20260101T000500Z.log.gz" "$logs/by-hand.txt"
want "a run" keep 2027-01-09T00:05:00Z
want "takes those from more than thirty days ago" test ! -e "$logs/ampm-api-1-20260101T000500Z.log.gz"
want "and nothing else" test -e "$logs/by-hand.txt"

echo "# 4. The line in the crontab"
nightly() { env PATH="$work/bin:$PATH" VHOST_ROOT="$work/vhost" bash "$here/keep-logs.sh" "$1" >/dev/null; }
lines() { [[ "$(grep -c . "$CRONTAB")" == "$1" && "$(grep -c '^5 0 \* \* \* bash .*/keep-logs.sh >>' "$CRONTAB")" == "$2" ]]; }
echo "15 2 * * * backup" >"$CRONTAB"
want "it is added" nightly --nightly
want "a second time too" nightly --nightly
want "and is there once, beside what was there" lines 2 1
want "it is taken out" nightly --remove
want "and nothing else" lines 1 0

echo "# 5. Yesterday's slowest route"
{
  # 4 January in India runs from 18:30 UTC on the third.
  request 2027-01-03T18:29:59.000Z /too-early 200 9000
  request 2027-01-03T18:30:00.000Z /hotels 200 40
  request 2027-01-04T05:00:00.000Z /weddings/:projectId/budget 200 900
  request 2027-01-04T05:00:01.000Z /weddings/:projectId/budget 500 1200
  request 2027-01-04T18:30:00.000Z /too-late 200 9000
  echo '2027-01-04T06:00:00Z {"level":"info","event":"http.request","time":"2027-01-04T06:'
  echo '2027-01-04T06:00:00Z {"level":"info","event":"http.request","time":"2027-01-04T06:00:00.000Z","fields":{}}'
  for _ in $(seq 19); do request 2027-01-04T07:00:00.000Z /me 200 5; done
  request 2027-01-04T07:00:00.000Z /me 200 5000
} >"$LOG"
rm -rf "$logs"
want "is kept" keep 2027-01-05T00:05:00Z
slow() { python3 -B "$here/slow-routes.py" --day "$@" >"$work/out" 2>&1; }
want "read" slow 2027-01-04 "$logs"/*.log.gz
want "and named first" test "$(sed -n 3p "$work/out" | tr -s ' ')" == " 1200 1200 900 2 1 GET /weddings/:projectId/budget"
want "one odd request makes no route slow" test "$(sed -n 5p "$work/out" | tr -s ' ')" == " 5 5000 5 20 0 GET /me"
want "with the day's totals, by India's day" grep -qF "2027-01-04: 23 requests, 1 answered 500 or above" "$work/out"
want "a day without any says so" refuses slow 2026-05-05 "$logs"/*.log.gz

if ((failures > 0)); then
  echo "$failures failed" >&2
  exit 1
fi
echo "all passed"
