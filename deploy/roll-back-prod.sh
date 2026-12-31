#!/usr/bin/env bash
# Goes back to the last version of production, in one command (D-431). It asks nobody whether a wedding is live
# (deploy/wedding-freeze.sh): going back always works. Run ON the box, from ~/ampm-prod:
#   bash deploy/roll-back-prod.sh                 says what runs and what it can go back to; changes nothing
#   bash deploy/roll-back-prod.sh <12 characters> starts that version's API and worker, and records it
#   bash deploy/roll-back-prod.sh --portal        puts back the portal its last update replaced
# Read the release's note in docs/data-model.md first: a value only the new release writes may have to be changed
# before the older one can read it (production-setup.md, "Rolling back a release by hand", step 2). Afterwards ship
# the commit you went back to (step 6), or the next deploy brings the release back.
# A version that does not become healthy is stopped again, and what ran before it is started.
set -euo pipefail
cd "$(dirname "$0")/.."

VHOST="${AMPM_VHOST:-/var/www/vhosts/app.ampmverse.com}"
STATE="${AMPM_PROD_STATE:-$VHOST/ampm-prod-state}"
PORT="${AMPM_PROD_PORT:-7101}"
SECRETS="${AMPM_PROD_SECRETS:-$VHOST/ampm-prod-secrets}"
ENV_FILE=infra/compose/production/.env
# Compose interpolates every service, the Caddy service this box never starts among them (redeploy-prod.sh).
export AMPM_POSTGRES_IMAGE="ampm-prod-postgres:current"
export AMPM_DOMAIN="app.ampmverse.com"
export ACME_EMAIL="not-used-plesk-issues-the-certificates"
COMPOSE=(docker compose -f infra/compose/production/compose.yml -f infra/compose/production/compose.box.yml)

die() {
  printf 'roll-back-prod: %s\n' "$*" >&2
  exit 1
}

# One change of production at a time, as in deploy/redeploy-prod.sh.
alone() {
  exec 8>>"$STATE/release.lock"
  flock -n 8 || die "an update of production is at work: wait for it, or stop it first. Nothing was changed"
}

# The page of the version before, and what it is made of; what the box itself placed there stays as it is.
portal_back() {
  local now="$VHOST/httpdocs" before="$STATE/portal-before"
  [[ -f "$before/index.html" ]] || die "there is no copy of an earlier portal in $before"
  # By content: two exports of the same second and size would pass for one.
  rsync -a --checksum --delete-after --exclude='.htaccess' --exclude='.htpasswd' --exclude='.well-known/' \
    --exclude='.ampm-target' "$before/" "$now/"
  echo "the portal from before its last update is back in $now: open a page and look"
}

start() {
  # A container that is replaced takes its log with it, and this one says why somebody goes back (D-471).
  VHOST_ROOT="$VHOST" bash deploy/keep-logs.sh || echo "the logs could not all be kept; going on" >&2
  AMPM_IMAGE="$1" "${COMPOSE[@]}" up -d --no-deps --no-build --wait --wait-timeout 180 api worker || return 1
  local code=000
  for _ in $(seq 1 "${AMPM_HEALTH_TRIES:-30}"); do
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:${PORT}/health" || echo 000)"
    [[ "$code" == 200 ]] && return 0
    sleep "${AMPM_HEALTH_PAUSE:-2}"
  done
  echo "its health check answered $code" >&2
  return 1
}

# A version from before the API had a database user of its own needs the owner of the tables to refresh the hotels' search.
# The owner's address works with every version, so whatever cannot be read of the image counts as such a version.
owner_for() {
  grep -q '^DATABASE_URL=postgresql://ampm_api:' "$SECRETS/app.env" 2>/dev/null || return 0
  ! docker run --rm --pull never --network none --entrypoint test "$1" \
    -d /repo/apps/api/prisma/migrations/20270312000000_app_database_role 2>/dev/null || return 0
  AMPM_PROD_SECRETS="$SECRETS" bash deploy/app-ampmverse/app-db-user.sh --back >/dev/null ||
    die "$1 needs the owner of the tables, and app.env could not be changed. Nothing was started"
  echo "the API signs in to the database as the owner again, which $1 needs: run app-db-user.sh after the next release"
}

# What is sealed once the encryption key was changed carries the key's number (D-480), and a version from before that can't
# open it: no authenticator would work, and the providers' keys of the Developer page would be lost to it.
keys_known_to() {
  grep -Eq '^AUTH_ENCRYPTION_KEY_NUMBER=([2-9]|[1-9][0-9]+)$' "$SECRETS/app.env" 2>/dev/null || return 0
  ! docker run --rm --pull never --network none --entrypoint test "$1" \
    -d /repo/apps/api/prisma/migrations/20270320000000_recovery_code_key 2>/dev/null || return 0
  [[ "${AMPM_WITHOUT_KEYS:-}" != yes ]] || return 0
  die "$1 can't open what was sealed since the encryption key was changed, so nobody could sign in with an authenticator.
Go back to a newer version, or run this again with AMPM_WITHOUT_KEYS=yes. Nothing was changed"
}

if [[ "${1:-}" == --portal ]]; then
  alone
  portal_back
  exit 0
fi

running="$(cat "$STATE/app-image" 2>/dev/null || true)"
kept="$(docker image ls ampm-prod-app --format '{{.Repository}}:{{.Tag}}')"
if [[ $# -eq 0 ]]; then
  echo "running: ${running:-not recorded}"
  echo "can go back to:"
  grep -vxF -- "${running:-none}" <<<"$kept" || echo "  nothing: this server holds no other version (production-setup.md)"
  exit 0
fi

target="ampm-prod-app:${1#ampm-prod-app:}"
grep -qxF -- "$target" <<<"$kept" || die "this server holds no $target; run it without a name to see what it holds"
[[ "$target" != "$running" ]] || die "$target is what runs already"

alone
keys_known_to "$target"
owner_for "$target"
if ! start "$target"; then
  [[ -n "$running" ]] || die "$target did not become healthy, and nothing else is recorded: look at it now"
  echo "$target did not become healthy: starting $running again" >&2
  start "$running" || die "neither $target nor $running became healthy: look at it now"
  die "went back to $running, which ran before; $target did not start"
fi
printf '%s\n' "$target" >"$STATE/app-image"
if [[ -f "$ENV_FILE" ]]; then
  sed "s|^AMPM_IMAGE=.*|AMPM_IMAGE=$target|" "$ENV_FILE" >"$ENV_FILE.new" && mv "$ENV_FILE.new" "$ENV_FILE"
fi
bash deploy/note-release.sh "$STATE" "${target#*:}" back "$VHOST/ampm-backups/pgdump" ||
  echo "the Developer page's history lacks this; the version runs all the same" >&2
echo "ROLL_BACK_OK $target runs. Next: ship its commit (deploy/ship-source.sh ${target#*:}), and see to the portal:"
echo "  bash deploy/roll-back-prod.sh --portal"
