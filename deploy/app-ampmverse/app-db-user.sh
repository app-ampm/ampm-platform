#!/usr/bin/env bash
# Gives the API and the worker a database user of their own, `ampm_api`: it reads and writes rows, only adds to the
# history, and changes no table (migration 20270312000000_app_database_role). Migrations, backups and the scripts on this
# server go on as the owner. Run ON the box, once, after the release that brings the migration:
#   bash ~/ampm-prod/deploy/app-ampmverse/app-db-user.sh          makes the user with a new password, tries it, and writes it
#                                                                 into app.env; safe to run again, which changes the password
#   bash ~/ampm-prod/deploy/app-ampmverse/app-db-user.sh --back   app.env has the owner again
# The API and the worker read app.env at their next start: `docker compose -f … -f … up -d --force-recreate api worker`.
# No password is printed, or passed as an argument, or written to the database's log.
set -euo pipefail
umask 077

DIR="${AMPM_PROD_SECRETS:-/var/www/vhosts/app.ampmverse.com/ampm-prod-secrets}"
STATE="${AMPM_PROD_STATE:-/var/www/vhosts/app.ampmverse.com/ampm-prod-state}"
TREE="${AMPM_PROD_TREE:-/var/www/vhosts/app.ampmverse.com/ampm-prod}"
COMPOSE="${AMPM_PROD_COMPOSE:-$TREE/infra/compose/production/compose.box.yml}"
SECRETS_TOOL="$(cd "$(dirname "$0")" && pwd)/prod-secrets.sh"
NEXT="then start the API and the worker again, and look at /health"

die() {
  echo "app-db-user: $*" >&2
  exit 1
}
store() { AMPM_PROD_SECRETS="$DIR" bash "$SECRETS_TOOL" copy app DATABASE_URL "$1" >/dev/null; }

[[ -f "$DIR/app.env" && -f "$DIR/postgres.env" ]] || die "no app.env and postgres.env in $DIR"
if [[ "${1:-}" == --back ]]; then
  store "$DIR/postgres.env"
  echo "app-db-user: app.env has the owner of the tables again; $NEXT"
  exit 0
fi
[[ $# -eq 0 ]] || die "usage: app-db-user.sh [--back]"

# Not while an update is at work: it migrates with one of the two addresses.
mkdir -p "$STATE"
exec 8>>"$STATE/release.lock"
flock -n 8 || die "an update of production is at work; run this after it"

# From now on a migration that signs in from app.env would be refused, so that has to be put right first.
awk '/^  [a-z]/ { here = ($1 == "migrate:") }
  here && !/^ *#/ && /\/postgres\.env/ { owner = 1 }
  here && !/^ *#/ && /\/app\.env/ { app = 1 }
  END { exit !(owner && !app) }' "$COMPOSE" ||
  die "the migrate service in $COMPOSE still reads app.env: take that block over from deploy/app-ampmverse/compose.production-box.example.yml"

postgres="$(docker ps -q --filter label=com.docker.compose.project=ampm --filter label=com.docker.compose.service=postgres |
  head -n 1)"
[[ -n "$postgres" ]] || die "the database does not run"
as_owner() {
  # shellcheck disable=SC2016  # the container's sh expands them, from postgres.env
  docker exec -i "$postgres" sh -c \
    'exec psql -X -q -At -v ON_ERROR_STOP=1 -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
}
[[ "$(as_owner <<<"SELECT count(*) FROM pg_roles WHERE rolname = 'ampm_app'")" == 1 ]] ||
  die "this database has no role ampm_app yet: put the release live first"
[[ "$(as_owner <<<"SELECT count(*) FROM pg_hba_file_rules WHERE 'ampm_api' = ANY (user_name)")" != 0 ]] ||
  die "the database lets no ampm_api in yet: its container still has the pg_hba.conf of an earlier release"

password="$(openssl rand -base64 64)"
password="${password//[^A-Za-z0-9]/}"
password="${password:0:48}"
((${#password} == 48)) || die "no password could be made"

# Nothing of this session reaches the database's log, where the statement would show the password.
as_owner <<SQL
SET log_statement = 'none';
SET log_min_duration_statement = -1;
SET log_min_error_statement = 'panic';
SET client_min_messages = 'warning';
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ampm_api') THEN CREATE ROLE ampm_api; END IF;
END \$\$;
ALTER ROLE ampm_api LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '$password';
GRANT ampm_app TO ampm_api;
SQL

# Tried the way the API comes in, over the network of the containers, before anything depends on it. The password goes in
# on the input.
as_the_api() {
  # shellcheck disable=SC2016  # expanded in the container
  docker exec -i "$postgres" sh -c \
    'IFS= read -r PGPASSWORD && export PGPASSWORD &&
     exec psql -X -q -At -v ON_ERROR_STOP=1 -h "$(hostname -i | cut -d" " -f1)" -U ampm_api -d "$POSTGRES_DB" -c "$1"' \
    sh "$1"
}
MAY="SELECT has_table_privilege('users', 'SELECT, INSERT, UPDATE, DELETE') AND NOT has_table_privilege('audit_events', 'DELETE')"
tried="$(printf '%s\n' "$password" | as_the_api "$MAY")" || die "the new user could not sign in; app.env is as it was"
[[ "$tried" == t ]] || die "the new user may not do what it should, or may do more; app.env is as it was"

new="$(mktemp "$DIR/.tmp.XXXXXX")"
trap 'rm -f "$new"' EXIT
printf 'DATABASE_URL=postgresql://ampm_api:%s@postgres:5432/ampm\n' "$password" >"$new"
store "$new"
echo "app-db-user: app.env has the API's own database user; $NEXT"
