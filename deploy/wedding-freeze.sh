#!/usr/bin/env bash
# May production take an update now? No, while one of AMPM's weddings is live (T-14, D-431): from its first
# function until somebody starts closing it. The database itself is asked, so nobody has to set a switch.
# Run ON the box:  bash deploy/wedding-freeze.sh
#   exit 0   yes: no wedding is live, or this server has no database yet
#   exit 3   no: a wedding is live, or the database cannot be asked and nobody knows
# deploy/redeploy-prod.sh runs it before it builds anything, and deploy/deploy-web.sh before it replaces the
# production portal. Going back to the last version never asks it (deploy/roll-back-prod.sh).
#
# An urgent fix goes through with a reason, once the wedding's Project Manager knows of it. It is written down:
#   AMPM_HOTFIX="guests can't open their invitations" bash deploy/redeploy-prod.sh
set -euo pipefail

STATE="${AMPM_PROD_STATE:-/var/www/vhosts/app.ampmverse.com/ampm-prod-state}"
SERVICE=(--filter label=com.docker.compose.project=ampm --filter label=com.docker.compose.service=postgres)

# Refuses, unless this is an urgent fix with a reason.
refuse() {
  if [[ -z "${AMPM_HOTFIX:-}" ]]; then
    printf 'REFUSED: %s\n' "$1" >&2
    printf '%s\n' "An update waits until the wedding is over. Going back always works: deploy/roll-back-prod.sh." \
      "For an urgent fix, tell the wedding's Project Manager first, then run this again with AMPM_HOTFIX=\"why\"." >&2
    exit 3
  fi
  mkdir -p "$STATE"
  printf '%s  %s  (%s)\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "${AMPM_HOTFIX//$'\n'/ }" "$1" >>"$STATE/hotfixes.log"
  printf 'URGENT FIX, though %s\n' "$1"
  exit 0
}

postgres="$(docker ps -q "${SERVICE[@]}" | head -n 1)" || refuse "Docker does not say whether the database runs"
if [[ -z "$postgres" ]]; then
  stopped="$(docker ps -aq "${SERVICE[@]}")" || refuse "Docker does not say whether there is a database"
  [[ -z "$stopped" ]] || refuse "the database is stopped, so nobody knows whether a wedding is live"
  echo "no database on this server yet: nothing to wait for"
  exit 0
fi

# Its number and its last day, never whose wedding it is. A database from before weddings has no such table.
read -r -d '' QUESTION <<'SQL' || true
SELECT CASE WHEN to_regclass('wedding_projects') IS NULL THEN 'none' ELSE 'weddings' END;
SQL
read -r -d '' LIVE <<'SQL' || true
SELECT code || ', whose last day is ' || to_char(date_to, 'FMDD Mon YYYY')
FROM wedding_projects WHERE status = 'live' AND NOT is_demo AND deleted_at IS NULL ORDER BY date_to;
SQL
ask() {
  # shellcheck disable=SC2016  # the container's sh expands them, from postgres.env
  docker exec -i "$postgres" sh -c \
    'psql -X -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<<"$1"
}
known="$(ask "$QUESTION")" || refuse "the database does not answer, so nobody knows whether a wedding is live"
if [[ "$known" == none ]]; then
  echo "no weddings in this database yet: nothing to wait for"
  exit 0
fi
live="$(ask "$LIVE")" || refuse "the database does not answer, so nobody knows whether a wedding is live"
[[ -z "$live" ]] || refuse "a wedding is live: ${live//$'\n'/; }"
echo "no wedding is live"
