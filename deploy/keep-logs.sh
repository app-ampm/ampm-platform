#!/usr/bin/env bash
# Keeps what the API, the worker and the website wrote (D-471). Docker holds the last 30 MB or so of each container and
# throws even that away when the container is replaced, which every release does. This writes what came since the last
# time into ampm-backups/logs, a file for each container and run, and drops files older than KEEP_DAYS. Every release and
# every way back runs it before it replaces a container, and cron once a night:
#   bash ~/ampm-prod/deploy/keep-logs.sh            keeps what is new
#   bash ~/ampm-prod/deploy/keep-logs.sh --nightly  adds one line to this user's crontab (00:05 UTC); safe to run again
#   bash ~/ampm-prod/deploy/keep-logs.sh --remove   takes it out
# A line names a request, a route and an account by its id, never a person, an address or what was searched for
# (packages/core/src/logger.ts); the files are this user's alone all the same. Read them with slow-routes.py, or zcat.
#
# Env, each defaulting to production's value:
#   VHOST_ROOT  default /var/www/vhosts/app.ampmverse.com
#   LOGS_DIR    where they are kept (default $VHOST_ROOT/ampm-backups/logs)
#   KEEP_DAYS   default 90 (docs/architecture.md)
#   CONTAINERS  default "ampm-api-1 ampm-worker-1 ampm-web-1"
set -euo pipefail

VHOST_ROOT="${VHOST_ROOT:-/var/www/vhosts/app.ampmverse.com}"
LOGS="${LOGS_DIR:-$VHOST_ROOT/ampm-backups/logs}"
KEEP_DAYS="${KEEP_DAYS:-90}"
read -r -a containers <<<"${CONTAINERS:-ampm-api-1 ampm-worker-1 ampm-web-1}"
MARK="# ampm-keep-logs"

die() {
  printf 'keep-logs: %s\n' "$*" >&2
  exit 1
}

case "${1:-}" in
"") ;;
--nightly | --remove)
  others="$(crontab -l 2>/dev/null | grep -vF "$MARK" || true)"
  line=""
  if [[ "$1" == --nightly ]]; then
    here="$(cd "$(dirname "$0")" && pwd)"
    line="5 0 * * * bash $here/keep-logs.sh >>$VHOST_ROOT/ampm-backups/keep-logs.log 2>&1 $MARK"
  fi
  printf '%s\n' "$others" "$line" | sed '/^$/d' | crontab -
  if [[ -n "$line" ]]; then echo "The logs are kept every night at 00:05 UTC."; else echo "No longer every night."; fi
  exit 0
  ;;
*) die "unknown argument '$1' (none, --nightly or --remove)" ;;
esac

[[ "$KEEP_DAYS" =~ ^[1-9][0-9]*$ ]] || die "KEEP_DAYS must be a whole number, not '$KEEP_DAYS'"
umask 077
mkdir -p "$LOGS"
command -v flock >/dev/null || die "flock (util-linux) not found"
exec 9>>"$LOGS/.lock"
flock -n 9 || die "another run is at it, so this one stops"

now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
failed=0
for container in "${containers[@]}"; do
  # A container that isn't there (the website's, on a first release) has nothing to keep.
  docker inspect "$container" >/dev/null 2>&1 || continue
  since_file="$LOGS/.$container.since"
  since=()
  if [[ -s "$since_file" ]]; then since=(--since "$(cat "$since_file")"); fi
  file="$LOGS/$container-$(tr -d ':-' <<<"$now").log.gz"
  # Written beside its name and moved there once whole: a run that dies leaves nothing that looks kept.
  if docker logs ${since[@]+"${since[@]}"} --until "$now" "$container" 2>&1 | gzip >"$file.partial"; then
    mv "$file.partial" "$file"
    printf '%s\n' "$now" >"$since_file"
    echo "keep-logs: $container, $(gzip -dc "$file" | wc -l | tr -d ' ') lines"
  else
    rm -f "$file.partial"
    echo "keep-logs: the log of $container could not be read" >&2
    failed=1
  fi
done
find "$LOGS" -maxdepth 1 -type f -name '*.log.gz' -mtime "+$KEEP_DAYS" -delete
exit "$failed"
