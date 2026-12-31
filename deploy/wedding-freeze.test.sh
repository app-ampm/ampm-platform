#!/usr/bin/env bash
# Test of what keeps an update away from a live wedding, and of the way back that always works (T-14, D-431):
# deploy/wedding-freeze.sh and deploy/roll-back-prod.sh against stubs of docker, curl and rsync's two directories.
# The update script and the portal's are read, so that neither can lose its question or the place of it.
#   bash deploy/wedding-freeze.test.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0

ok() { printf 'ok   %s\n' "$1"; }
bad() {
  printf 'FAIL %s\n' "$1" >&2
  failures=$((failures + 1))
}

# want <case> <what went wrong> <command…>: the command must succeed.
want() {
  local name="$1" wrong="$2"
  shift 2
  if "$@"; then ok "$name"; else bad "$wrong"; fi
}

mkdir -p "$work/bin"
cat >"$work/bin/docker" <<'STUB'
#!/usr/bin/env bash
case "$1 $2" in
  "ps -q") [[ "${STUB_DOCKER:-}" != down ]] || exit 1; printf '%s' "${STUB_RUNNING:-}" ;;
  "ps -aq") printf '%s' "${STUB_STOPPED:-}" ;;
  "exec -i")
    asked="$(cat)"
    [[ "${STUB_DATABASE:-}" != down ]] || { echo "psql: connection refused" >&2; exit 2; }
    case "$asked" in
      *to_regclass*) echo "${STUB_TABLE:-weddings}" ;;
      *"status = 'live' AND NOT is_demo AND deleted_at IS NULL"*) printf '%s' "${STUB_LIVE:-}" ;;
      *) echo "asked something else: $asked" >&2; exit 2 ;;
    esac
    ;;
  "image ls") printf '%s\n' ampm-prod-app:aaaaaaaaaaaa ampm-prod-app:bbbbbbbbbbbb ;;
  "run --rm") exit "${STUB_LACKS:-0}" ;;
  "compose -f") printf '%s %s\n' "$AMPM_IMAGE" "$*" >>"$STARTED" ;;
esac
STUB
# The health check answers 200 unless the image started last is the one named as broken.
cat >"$work/bin/curl" <<'STUB'
#!/usr/bin/env bash
if [[ -n "${STUB_BROKEN:-}" ]] && tail -n 1 "$STARTED" | grep -q "^$STUB_BROKEN "; then printf 503; else printf 200; fi
STUB
chmod +x "$work/bin/docker" "$work/bin/curl"

state="$work/state"
# freeze <case> <expected exit> <words expected in its answer> [NAME=value …]
freeze() {
  local name="$1" exit_wanted="$2" words="$3" out code=0
  shift 3
  out="$(env -u AMPM_HOTFIX PATH="$work/bin:$PATH" AMPM_PROD_STATE="$state" "$@" bash "$here/wedding-freeze.sh" 2>&1)" ||
    code=$?
  if [[ "$code" == "$exit_wanted" && "$out" == *"$words"* ]]; then ok "$name"; else bad "$name (exit $code): $out"; fi
}

LIVE="AMPM-2026-0007, whose last day is 28 Dec 2026"
freeze "no wedding is live: an update may land" 0 "no wedding is live" STUB_RUNNING=pg
freeze "a live wedding refuses it, by its number and its last day" 3 "a wedding is live: $LIVE" STUB_RUNNING=pg "STUB_LIVE=$LIVE"
freeze "and says that going back always works" 3 "roll-back-prod.sh" STUB_RUNNING=pg "STUB_LIVE=$LIVE"
freeze "every live wedding is named" 3 "AMPM-1; AMPM-2" STUB_RUNNING=pg $'STUB_LIVE=AMPM-1\nAMPM-2'
freeze "a server without a database yet has none to wait for" 0 "no database on this server yet"
freeze "nor has a database from before weddings" 0 "no weddings in this database yet" STUB_RUNNING=pg STUB_TABLE=none
freeze "a stopped database: nobody knows, so no" 3 "the database is stopped" STUB_STOPPED=pg
freeze "a database that does not answer: nobody knows, so no" 3 "does not answer" STUB_RUNNING=pg STUB_DATABASE=down
freeze "Docker that does not answer: nobody knows, so no" 3 "Docker does not say" STUB_DOCKER=down
want "a refusal writes nothing" "a refusal wrote to hotfixes.log" test ! -e "$state/hotfixes.log"
freeze "an urgent fix with a reason goes through" 0 "URGENT FIX" STUB_RUNNING=pg "STUB_LIVE=$LIVE" "AMPM_HOTFIX=invitations fail"
if grep -q "invitations fail  (a wedding is live: $LIVE)" "$state/hotfixes.log"; then
  ok "and is written down with its reason"
else
  bad "the urgent fix was not written down"
fi
freeze "a reason changes nothing when no wedding is live" 0 "no wedding is live" STUB_RUNNING=pg AMPM_HOTFIX=why
want "nor is it written down then" "a needless reason was written down" test "$(wc -l <"$state/hotfixes.log")" -eq 1

# Neither script can lose the question, nor ask it after the build.
line() { grep -n -m 1 -- "$2" "$here/$1" | cut -d: -f1; }
# shellcheck disable=SC2016  # the script's own words, not this shell's
want "the update asks before it builds" "redeploy-prod.sh does not ask before it builds" \
  test "$(line redeploy-prod.sh 'bash deploy/wedding-freeze.sh ||')" -lt "$(line redeploy-prod.sh '^"${COMPOSE\[@\]}" .*build')"
# shellcheck disable=SC2016
want "so does the portal's" "deploy-web.sh does not ask before it builds" \
  test "$(line deploy-web.sh 'bash deploy/wedding-freeze.sh$')" -lt "$(line deploy-web.sh '^  bash "$ROOT/deploy/export-portal.sh"')"
want "which keeps the portal it replaces" "deploy-web.sh keeps no portal to go back to" \
  test "$(line deploy-web.sh 'keep_portal before')" -lt "$(line deploy-web.sh '^rsync -az')"
want "and says when the new one is whole" "deploy-web.sh never says that its update is whole" \
  test "$(line deploy-web.sh 'keep_portal after')" -gt "$(line deploy-web.sh '^rsync -az')"

# macOS has no flock(1): the box does, and a test says here whether the lock is free.
# shellcheck disable=SC2016  # the stand-in's own words, not this shell's
printf '#!/usr/bin/env bash\nexit "${STUB_BUSY:-0}"\n' >"$work/bin/flock"
chmod +x "$work/bin/flock"
# shellcheck disable=SC2016
want "an update holds the lock before it builds" "redeploy-prod.sh takes no lock before it builds" \
  test "$(line redeploy-prod.sh '^flock -n 8 ||')" -lt "$(line redeploy-prod.sh '^"${COMPOSE\[@\]}" .*build')"

# The copy is of the last portal that was whole, however often an update is tried.
pages="$work/pages" kept="$work/kept"
mkdir -p "$pages"
keep() { bash "$here/keep-portal.sh" "$1" "$pages" "$kept" 2>&1; }
says() { test "$(cat "$kept/portal-before/index.html" 2>/dev/null)" == "$1"; }
keep before >"$work/keep.out"
want "a box without a portal has none to keep" "it kept a portal that is not there" test ! -e "$kept/portal-before/index.html"
echo first >"$pages/index.html"
keep after >>"$work/keep.out"
keep before >>"$work/keep.out"
want "the portal that is replaced is kept" "it did not keep the portal" says first
echo half >"$pages/index.html"
want "a second try after one that broke off says so" "it did not say that the last update broke off" \
  test "$(keep before | grep -c 'broke off')" -eq 1
want "and keeps the one from before both" "half an update took the place of the kept portal" says first
echo second >"$pages/index.html"
keep after >>"$work/keep.out"
keep before >>"$work/keep.out"
want "once one is whole, the next update keeps that one" "it did not keep the newer portal" says second

# Going back, in a copy of the tree: it writes the running image beside its state and into the Compose environment.
tree="$work/tree"
mkdir -p "$tree/deploy" "$tree/infra/compose/production"
mkdir -p "$tree/deploy/app-ampmverse" "$work/secrets"
cp "$here/roll-back-prod.sh" "$here/note-release.sh" "$tree/deploy/"
cp "$here/app-ampmverse/app-db-user.sh" "$here/app-ampmverse/prod-secrets.sh" "$tree/deploy/app-ampmverse/"
export STARTED="$work/started"
# back <case> <expected exit> <words expected> <image expected to be recorded> <argument> [NAME=value …]
back() {
  local name="$1" exit_wanted="$2" words="$3" recorded="$4" argument="$5" out code=0
  shift 5
  : >"$STARTED"
  echo ampm-prod-app:bbbbbbbbbbbb >"$state/app-image"
  printf 'AMPM_IMAGE=ampm-prod-app:bbbbbbbbbbbb\nOTHER=1\n' >"$tree/infra/compose/production/.env"
  out="$(env PATH="$work/bin:$PATH" AMPM_PROD_STATE="$state" AMPM_PROD_SECRETS="$work/secrets" AMPM_VHOST="$work/vhost" AMPM_HEALTH_TRIES=2 AMPM_HEALTH_PAUSE=0 \
    "$@" bash "$tree/deploy/roll-back-prod.sh" ${argument:+"$argument"} 2>&1)" || code=$?
  if [[ "$code" == "$exit_wanted" && "$out" == *"$words"* && "$(cat "$state/app-image")" == "ampm-prod-app:$recorded" ]] &&
    grep -qx "AMPM_IMAGE=ampm-prod-app:$recorded" "$tree/infra/compose/production/.env" &&
    grep -qx "OTHER=1" "$tree/infra/compose/production/.env"; then
    ok "$name"
  else
    bad "$name (exit $code): $out"
  fi
}
back "without a name it says what it can go back to" 0 $'can go back to:\nampm-prod-app:aaaaaaaaaaaa' bbbbbbbbbbbb ""
want "and starts nothing" "it started something without being told to" test ! -s "$STARTED"
back "it starts the version before and records it, whatever wedding is live" 0 "ROLL_BACK_OK" aaaaaaaaaaaa aaaaaaaaaaaa \
  STUB_RUNNING=pg "STUB_LIVE=$LIVE"
if [[ "$(cat "$STARTED")" == "ampm-prod-app:aaaaaaaaaaaa "*"up -d --no-deps --no-build"*"api worker" ]]; then
  ok "the API and the worker only, never built anew"
else
  bad "it started: $(cat "$STARTED")"
fi
want "and the history says that it went back" "the history lacks it" \
  test "$(cut -f 2,3 "$state/releases")" = $'aaaaaaaaaaaa\tback'
back "a version that does not become healthy is replaced by what ran" 1 "went back to ampm-prod-app:bbbbbbbbbbbb" bbbbbbbbbbbb \
  aaaaaaaaaaaa STUB_BROKEN=ampm-prod-app:aaaaaaaaaaaa
want "which was started again" "what ran before was not started again" test "$(wc -l <"$STARTED")" -eq 2
want "and never got into the history" "the history has a version that did not start" test "$(wc -l <"$state/releases")" -eq 1
# The API's own database user, which a version from before it cannot work with.
echo "DATABASE_URL=postgresql://ampm:owner@postgres:5432/ampm" >"$work/secrets/postgres.env"
own="DATABASE_URL=postgresql://ampm_api:own@postgres:5432/ampm"
echo "$own" >"$work/secrets/app.env"
back "a version that knows the API's own database user keeps it" 0 "ROLL_BACK_OK" aaaaaaaaaaaa aaaaaaaaaaaa
want "with app.env as it was" "app.env was changed for nothing" test "$(cat "$work/secrets/app.env")" = "$own"
back "one from before it gets the owner of the tables" 0 "as the owner again" aaaaaaaaaaaa aaaaaaaaaaaa STUB_LACKS=1
want "in app.env, before it starts" "app.env still has the API's own user" cmp -s "$work/secrets/app.env" "$work/secrets/postgres.env"
# The encryption key was changed, which a version from before numbered keys can't follow (D-480).
printf 'DATABASE_URL=%s\nAUTH_ENCRYPTION_KEY_NUMBER=2\n' "postgresql://ampm:owner@postgres:5432/ampm" >"$work/secrets/app.env"
back "after a change of the encryption key a version that knows its number starts" 0 "ROLL_BACK_OK" aaaaaaaaaaaa aaaaaaaaaaaa
back "one from before that does not" 1 "nobody could sign in with an authenticator" bbbbbbbbbbbb aaaaaaaaaaaa STUB_LACKS=1
want "and nothing was started" "it started a version that can't open what is sealed" test ! -s "$STARTED"
back "unless whoever goes back says so" 0 "ROLL_BACK_OK" aaaaaaaaaaaa aaaaaaaaaaaa STUB_LACKS=1 AMPM_WITHOUT_KEYS=yes
rm "$work/secrets/app.env"
back "a version this server does not hold starts nothing" 1 "holds no ampm-prod-app:cccccccccccc" bbbbbbbbbbbb cccccccccccc
back "nor does going back while an update is at work" 1 "is at work" bbbbbbbbbbbb aaaaaaaaaaaa STUB_BUSY=1
want "which starts nothing" "it started something beside an update" test ! -s "$STARTED"
back "nor does the one that runs" 1 "is what runs already" bbbbbbbbbbbb bbbbbbbbbbbb

mkdir -p "$work/vhost/httpdocs/_expo"
echo new >"$work/vhost/httpdocs/index.html"
echo new >"$work/vhost/httpdocs/_expo/new.js"
echo placed >"$work/vhost/httpdocs/.htaccess"
back "without a copy of the portal it says so" 1 "no copy of an earlier portal" bbbbbbbbbbbb --portal
mkdir -p "$state/portal-before/_expo"
echo old >"$state/portal-before/index.html"
echo old >"$state/portal-before/_expo/old.js"
back "it puts the portal back" 0 "is back in" bbbbbbbbbbbb --portal
if [[ "$(cat "$work/vhost/httpdocs/index.html")" == old && -f "$work/vhost/httpdocs/_expo/old.js" &&
  ! -e "$work/vhost/httpdocs/_expo/new.js" && "$(cat "$work/vhost/httpdocs/.htaccess")" == placed ]]; then
  ok "the page and its parts, and leaves what the box placed there"
else
  bad "the portal's files are not the ones from before"
fi

if [[ "$failures" -gt 0 ]]; then
  echo "$failures failure(s)" >&2
  exit 1
fi
