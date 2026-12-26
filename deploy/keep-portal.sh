#!/usr/bin/env bash
# Keeps the portal that an update is about to replace, for deploy/roll-back-prod.sh --portal (D-431). deploy-web.sh
# sends it to the box:
#   bash -s -- before <httpdocs> <state>   copies the portal that is there, and notes that it is being replaced
#   bash -s -- after <httpdocs> <state>    the new one is whole: the note goes
# An update that broke off leaves its note behind. The portal that is there is then neither the old nor the new one, so the
# next run leaves the copy as it is.
set -euo pipefail

step="$1" httpdocs="$2" state="$3"
note="$state/portal-being-replaced"

case "$step" in
before)
  mkdir -p "$state/portal-before"
  if [[ -e "$note" ]]; then
    echo "the last update of the portal broke off: the copy from before it is kept" >&2
  elif [[ -f "$httpdocs/index.html" ]]; then
    rsync -a --delete --exclude='.htaccess' --exclude='.htpasswd' --exclude='.well-known/' \
      "$httpdocs/" "$state/portal-before/"
  fi
  date -u +%Y-%m-%dT%H:%M:%SZ >"$note"
  ;;
after)
  rm -f "$note"
  ;;
*)
  echo "keep-portal: say before or after" >&2
  exit 2
  ;;
esac
