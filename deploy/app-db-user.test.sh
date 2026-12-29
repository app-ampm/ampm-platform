#!/usr/bin/env bash
# Test of deploy/app-ampmverse/app-db-user.sh against stubs of docker and flock: what it writes, when it refuses, and that
# the new password is shown nowhere.
#   bash deploy/app-db-user.test.sh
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
    failures=$((failures + 1))
  fi
}

mkdir -p "$work/bin" "$work/secrets"
cat >"$work/bin/docker" <<'STUB'
#!/usr/bin/env bash
printf '%s\n' "$*" >>"$WORK/arguments"
[[ "$1" != ps ]] || { printf '%s\n' "${STUB_RUNNING-postgres-1}"; exit 0; }
given="$(cat)"
case "$*" in
  *"-U ampm_api"*) printf '%s' "$given" >"$WORK/tried"; [[ "${STUB_TRY:-t}" != no ]] || exit 2; echo "${STUB_TRY:-t}" ;;
  *) case "$given" in
      *pg_roles*ampm_app\'*) echo "${STUB_ROLE:-1}" ;;
      *pg_hba_file_rules*) echo "${STUB_HBA:-1}" ;;
      *"ALTER ROLE"*) printf '%s' "$given" >"$WORK/made" ;;
      *) echo "asked something else: $given" >&2; exit 2 ;;
    esac ;;
esac
STUB
# shellcheck disable=SC2016  # for the stub to expand
printf '#!/usr/bin/env bash\nexit "${STUB_LOCKED:-0}"\n' >"$work/bin/flock"
chmod +x "$work/bin/docker" "$work/bin/flock"

box="$here/app-ampmverse/compose.production-box.example.yml"
owner="postgresql://ampm:synthetic-owner@postgres:5432/ampm"
fresh() {
  rm -f "$work/arguments" "$work/made" "$work/tried"
  printf 'DATABASE_URL=%s\n' "$owner" >"$work/secrets/postgres.env"
  printf 'REDIS_URL=redis://x\nDATABASE_URL=%s\n' "$owner" >"$work/secrets/app.env"
}
# run [NAME=value …] -- [arguments]
run() {
  local vars=()
  while [[ $# -gt 0 && "$1" != -- ]]; do vars+=("$1") && shift; done
  shift || true
  code=0
  out="$(env PATH="$work/bin:$PATH" WORK="$work" AMPM_PROD_SECRETS="$work/secrets" AMPM_PROD_STATE="$work/state" \
    AMPM_PROD_COMPOSE="$box" ${vars[@]+"${vars[@]}"} bash "$here/app-ampmverse/app-db-user.sh" "$@" 2>&1)" || code=$?
}
url() { sed -n 's/^DATABASE_URL=//p' "$work/secrets/app.env"; }

fresh
run --
password="$(cat "$work/tried")"
want "it ends well" test "$code" = 0
want "the password is long" test "${#password}" -ge 48
want "app.env has the new user" test "$(url)" = "postgresql://ampm_api:$password@postgres:5432/ampm"
want "and keeps the rest" grep -q '^REDIS_URL=redis://x$' "$work/secrets/app.env"
want "the user is of the group, and no more than that" grep -q 'GRANT ampm_app TO ampm_api' "$work/made"
want "the database's log is off before the password comes" \
  test "$(grep -n 'log_statement\|PASSWORD' "$work/made" | cut -d: -f2 | cut -c1-3 | tr '\n' ' ')" = "SET ALT "
want "the password is in no argument" test "$(grep -c "$password" "$work/arguments")" = 0
want "and is not printed" test "${out/$password/}" = "$out"

run -- --back
want "the way back puts the owner in" test "$code$(url)" = "0$owner"

# refuses <case> <words> [NAME=value …]: it says why, and app.env is as it was.
refuses() {
  local name="$1" words="$2"
  shift 2
  fresh
  run "$@" --
  want "$name" test "$code-$(url)-$([[ "$out" == *"$words"* ]] && echo said)" = "1-$owner-said"
}
refuses "not before the release with the group" "put the release live first" STUB_ROLE=0
refuses "not while the database would turn it away" "pg_hba.conf" STUB_HBA=0
refuses "not while an update is at work" "an update of production is at work" STUB_LOCKED=1
refuses "not without a database" "does not run" STUB_RUNNING=
refuses "not a user that can't sign in" "could not sign in" STUB_TRY=no
refuses "not a user that may do more" "may do more" STUB_TRY=f
# The path alone: the comment beside it goes on naming postgres.env.
sed '/^  migrate:/,/required: true/ s#/postgres\.env#/app.env#' "$box" >"$work/old.yml"
refuses "not while migrations read app.env" "still reads app.env" AMPM_PROD_COMPOSE="$work/old.yml"

((failures == 0)) || { echo "$failures failed" >&2; exit 1; }
echo "app-db-user: all good"
