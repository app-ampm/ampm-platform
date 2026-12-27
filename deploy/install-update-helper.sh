#!/usr/bin/env bash
# Has the server look for what a Super Admin asked for on the Developer page (deploy/update_helper, D-437). Run ON the box,
# once, after the release that brings the page:
#   bash ~/ampm-prod/deploy/install-update-helper.sh           adds one line to this user's crontab; safe to run again
#   bash ~/ampm-prod/deploy/install-update-helper.sh --remove  takes it out: the page then says that nobody listens
set -euo pipefail

VHOST="${AMPM_VHOST:-/var/www/vhosts/app.ampmverse.com}"
STATE="${AMPM_PROD_STATE:-$VHOST/ampm-prod-state}"
TREE="$(cd "$(dirname "$0")/.." && pwd)"
MARK="# ampm-update-helper"

others="$(crontab -l 2>/dev/null | grep -vF "$MARK" || true)"
if [[ "${1:-}" == --remove ]]; then
  printf '%s\n' "$others" | crontab -
  echo "The update helper no longer starts. One that is at work finishes first."
  exit 0
fi

for tool in python3 git docker flock rsync curl; do
  command -v "$tool" >/dev/null || {
    echo "install-update-helper: this server has no $tool" >&2
    exit 1
  }
done
python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))' || {
  echo "install-update-helper: python3 must be 3.9 or newer" >&2
  exit 1
}
docker ps >/dev/null || {
  echo "install-update-helper: this user can't use Docker" >&2
  exit 1
}

mkdir -p "$STATE"
# One at a time (flock). The log is opened behind the lock, by the one that got it: a start that finds another at work would
# empty the other's. It is little, and only of the last start.
work="python3 -B $TREE/deploy/update_helper >$STATE/update-helper.log 2>&1"
line="* * * * * flock -n $STATE/update-helper.lock sh -c '$work' $MARK"
printf '%s\n' "$others" "$line" | sed '/^$/d' | crontab -
echo "The update helper starts within a minute. The Developer page says when it was last heard of."
