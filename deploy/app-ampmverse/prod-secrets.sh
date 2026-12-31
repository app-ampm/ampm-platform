#!/usr/bin/env bash
# Production secrets for the stack on the shared Plesk box (D-140). They live in box-only env files
# (mode 600) in a directory outside the source tree and the web roots, read by the Compose override
# (compose.production-box.example.yml). Values are never printed and never passed as command arguments:
# every read and write uses bash builtins, so nothing shows up in `ps` or a log.
#
#   prod-secrets.sh init                    create the directory and generate the machine secrets
#                                           (idempotent: an existing value is never replaced)
#   prod-secrets.sh init-errors             the error tracker's file (D-254): its own database password and
#                                           secret, and AMPM's mail relay, taken from app.env unseen
#   prod-secrets.sh set <zone> <KEY>        prompt without echo for KEY and store it in <zone>.env
#   prod-secrets.sh copy <zone> <KEY> <file>  copy KEY's value from another env file, unseen
#   prod-secrets.sh edge <.htaccess>        what the portal's web server proves itself to the API with
#                                           (EDGE_PROXY_SECRET): made once, written into that .htaccess, then
#                                           into app.env, which the API reads at its next start
#   prod-secrets.sh renew <KEY>             a new value for AUTH_ENCRYPTION_KEY, AUTH_TOKEN_SECRET or
#                                           MEDIA_SIGNING_SECRET, with the old one kept beside it, so that
#                                           nobody is signed out and nothing sealed is lost (D-480)
#   prod-secrets.sh forget <KEY> [number]   takes the old one out again, once nothing hangs on it
#   prod-secrets.sh check                   list each zone's keys (names only); exit 1 if one is missing
#
# Every change is written down in changed.log beside the files: when, which file and which key, never a value. The steps
# around `renew` and `forget` are in infra/runbooks/secrets.md.
#
# Zones (infra/secrets/examples/ lists the keys): postgres (postgres + pgBackRest), redis, app (api +
# worker), errors (GlitchTip, only once `init-errors` has run), updates (the update helper's own token of Expo, which
# the API never sees: EXPO_UPDATES_TOKEN, only once it is `set`). The operator sets SMTP_PASSWORD (a Resend API key), EMAIL_FROM and BOT_CHECK_SECRET with
# `set`, and the Razorpay keys with `set` or `copy`; everything else is generated here. The optional
# RESEND_WEBHOOK_SECRET (D-213) is Resend's signing secret, set with `set` once the webhook is registered.
# So is the optional SENTRY_DSN, GlitchTip's key, once GlitchTip runs (infra/runbooks/monitoring.md), and
# EDGE_PROXY_SECRET, which `edge` makes.
set -euo pipefail
umask 077

DIR="${AMPM_PROD_SECRETS:-/var/www/vhosts/app.ampmverse.com/ampm-prod-secrets}"

# Read indirectly, as REQUIRED_<zone>, by cmd_check.
# shellcheck disable=SC2034
REQUIRED_postgres="POSTGRES_USER POSTGRES_DB POSTGRES_PASSWORD PGPASSWORD DATABASE_URL PGBACKREST_REPO1_CIPHER_PASS"
# shellcheck disable=SC2034
REQUIRED_redis="REDIS_PASSWORD"
# shellcheck disable=SC2034
REQUIRED_app="DATABASE_URL REDIS_URL MEDIA_SIGNING_SECRET AUTH_TOKEN_SECRET AUTH_ENCRYPTION_KEY SMTP_PASSWORD EMAIL_FROM BOT_CHECK_SECRET RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET"

# shellcheck disable=SC2034
REQUIRED_errors="POSTGRES_PASSWORD DATABASE_URL SECRET_KEY EMAIL_URL DEFAULT_FROM_EMAIL"
# shellcheck disable=SC2034
REQUIRED_updates="EXPO_UPDATES_TOKEN"

die() {
  echo "prod-secrets: $*" >&2
  exit 2
}

zone_file() {
  case "$1" in
    app | postgres | redis | errors | updates) printf '%s/%s.env' "$DIR" "$1" ;;
    *) die "unknown zone '$1' (app, postgres, redis, errors or updates)" ;;
  esac
}

valid_key() {
  [[ "$1" =~ ^[A-Z][A-Z0-9_]*$ ]] || die "invalid key name '$1'"
}

# get <file> <KEY>: the value on stdout ("" if absent). Builtins only.
get() {
  local line
  [[ -f "$1" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" == "$2="* ]]; then
      printf '%s' "${line#"$2="}"
      return 0
    fi
  done <"$1"
}

has() {
  local line
  [[ -f "$1" ]] || return 1
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ "$line" == "$2="* ]] && return 0
  done <"$1"
  return 1
}

# without <file> <KEY>…: the file's lines but for those of these keys.
without() {
  local file="$1" line key
  shift
  [[ -f "$file" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    for key in "$@"; do [[ "$line" != "$key="* ]] || continue 2; done
    printf '%s\n' "$line"
  done <"$file"
}

# put <file> <KEY> <value> [<KEY> <value>…]: set or replace the keys, all of them at once, rewriting the file through a
# private temp file.
put() {
  local file="$1" tmp i keys=()
  shift
  local pairs=("$@")
  for ((i = 0; i < ${#pairs[@]}; i += 2)); do
    [[ "${pairs[i + 1]}" != *$'\n'* ]] || die "${pairs[i]}: a value cannot contain a newline"
    keys+=("${pairs[i]}")
  done
  tmp="$(mktemp "$DIR/.tmp.XXXXXX")"
  without "$file" "${keys[@]}" >"$tmp"
  for ((i = 0; i < ${#pairs[@]}; i += 2)); do printf '%s=%s\n' "${pairs[i]}" "${pairs[i + 1]}" >>"$tmp"; done
  chmod 600 "$tmp"
  mv -f "$tmp" "$file"
}

# drop <file> <KEY>: takes the key out.
drop() {
  local tmp
  tmp="$(mktemp "$DIR/.tmp.XXXXXX")"
  without "$1" "$2" >"$tmp"
  chmod 600 "$tmp"
  mv -f "$tmp" "$1"
}

# note <file> <KEY> <what>: one line in changed.log, when a value was made or changed. Never the value.
note() {
  printf '%s  %s  %s  %s\n' "$(date -u '+%Y-%m-%d %H:%M UTC')" "$(basename "$1")" "$2" "$3" >>"$DIR/changed.log"
}

# 48 alphanumeric characters: safe inside a postgres:// or redis:// URL without escaping.
random_secret() {
  local s
  s="$(openssl rand -base64 64)"
  s="${s//[^A-Za-z0-9]/}"
  printf '%s' "${s:0:48}"
}

# ensure <file> <KEY> <value>: set only when absent, so `init` never rotates a live secret.
ensure() {
  ! has "$1" "$2" || return 0
  put "$1" "$2" "$3"
  note "$1" "$2" made
}

cmd_init() {
  mkdir -p "$DIR"
  chmod 700 "$DIR"
  local pg redis app pw rpw
  pg="$(zone_file postgres)"
  redis="$(zone_file redis)"
  app="$(zone_file app)"
  touch "$pg" "$redis" "$app"
  chmod 600 "$pg" "$redis" "$app"

  ensure "$pg" POSTGRES_USER ampm
  ensure "$pg" POSTGRES_DB ampm
  ensure "$pg" POSTGRES_PASSWORD "$(random_secret)"
  pw="$(get "$pg" POSTGRES_PASSWORD)"
  ensure "$pg" PGPASSWORD "$pw"
  ensure "$pg" DATABASE_URL "postgresql://ampm:${pw}@postgres:5432/ampm"
  # The repository passphrase: losing it makes every backup unreadable. Keep a copy off the box (the
  # operator's password manager) — `prod-secrets.sh` never prints it; read it with `cat` in a terminal.
  ensure "$pg" PGBACKREST_REPO1_CIPHER_PASS "$(random_secret)"

  ensure "$redis" REDIS_PASSWORD "$(random_secret)"
  rpw="$(get "$redis" REDIS_PASSWORD)"

  ensure "$app" DATABASE_URL "postgresql://ampm:${pw}@postgres:5432/ampm"
  ensure "$app" REDIS_URL "redis://:${rpw}@redis:6379"
  ensure "$app" MEDIA_SIGNING_SECRET "$(random_secret)"
  # AMPM's own sign-in (D-142): what signs the tokens, and what seals the staff's authenticators. Change either with
  # `renew` alone: a new value without the old one beside it signs everybody out, or loses every authenticator.
  ensure "$app" AUTH_TOKEN_SECRET "$(random_secret)"
  ensure "$app" AUTH_ENCRYPTION_KEY "$(openssl rand -base64 32 | tr -d '\n')"
  # No Razorpay webhook is registered yet (checkout callbacks activate); replace this with the
  # dashboard's webhook secret when the webhook is added.
  ensure "$app" RAZORPAY_WEBHOOK_SECRET "$(random_secret)"
  echo "prod-secrets: generated secrets are in $DIR (nothing printed)."
  cmd_check || true
}

cmd_init_errors() {
  local app errors pw smtp from
  app="$(zone_file app)"
  errors="$(zone_file errors)"
  smtp="$(get "$app" SMTP_PASSWORD)"
  from="$(get "$app" EMAIL_FROM)"
  [[ -n "$smtp" && -n "$from" ]] || die "app.env has no SMTP_PASSWORD or EMAIL_FROM yet"
  # It goes inside a URL, and a Resend key needs no escaping there; anything else is refused.
  [[ "$smtp" =~ ^[A-Za-z0-9_-]+$ ]] || die "SMTP_PASSWORD has characters a URL would need escaped"
  touch "$errors"
  chmod 600 "$errors"
  ensure "$errors" POSTGRES_PASSWORD "$(random_secret)"
  pw="$(get "$errors" POSTGRES_PASSWORD)"
  ensure "$errors" DATABASE_URL "postgres://glitchtip:${pw}@glitchtip-db:5432/glitchtip"
  ensure "$errors" SECRET_KEY "$(random_secret)"
  ensure "$errors" EMAIL_URL "smtp+tls://resend:${smtp}@smtp.resend.com:587"
  ensure "$errors" DEFAULT_FROM_EMAIL "$from"
  echo "prod-secrets: the error tracker's secrets are in $errors (nothing printed)."
}

# The web server first: an API that knows the secret and a server that doesn't send it would count every visitor as one.
cmd_edge() {
  [[ $# -eq 1 && -f "$1" ]] || die "usage: edge <path of the portal's .htaccess>"
  local app secret tmp line found=0 mark='RequestHeader set X-Ampm-Edge '
  app="$(zone_file app)"
  [[ -f "$app" ]] || die "run 'init' first"
  secret="$(get "$app" EDGE_PROXY_SECRET)"
  [[ -n "$secret" ]] || secret="$(random_secret)"
  # A copy beside it with its owner and mode, put in its place at once: a request never reads half a file.
  tmp="$(mktemp "$1.XXXXXX")"
  cp -p "$1" "$tmp"
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" == "$mark"* ]]; then
      line="$mark\"$secret\""
      found=1
    fi
    printf '%s\n' "$line"
  done <"$1" >"$tmp"
  if ((found == 0)); then
    rm -f "$tmp"
    die "$1 has no '${mark}…' line; bring it up to htaccess.production.example first"
  fi
  mv -f "$tmp" "$1"
  has "$app" EDGE_PROXY_SECRET || note "$app" EDGE_PROXY_SECRET made
  put "$app" EDGE_PROXY_SECRET "$secret"
  echo "prod-secrets: the web server and app.env have the same secret; the API reads it at its next start"
}

cmd_set() {
  [[ $# -eq 2 ]] || die "usage: set <zone> <KEY>"
  valid_key "$2"
  local file value
  file="$(zone_file "$1")"
  [[ -d "$DIR" ]] || die "run 'init' first"
  [[ -t 0 ]] || die "set needs a terminal (run it with ssh -t) so the value is typed, not piped"
  IFS= read -rs -p "$2 (input hidden): " value
  echo
  [[ -n "$value" ]] || die "$2: empty value, nothing stored"
  put "$file" "$2" "$value"
  note "$file" "$2" set
  echo "prod-secrets: stored $2 in $1.env"
}

cmd_copy() {
  [[ $# -eq 3 ]] || die "usage: copy <zone> <KEY> <source-env-file>"
  valid_key "$2"
  local file value
  file="$(zone_file "$1")"
  has "$3" "$2" || die "$2 is not in $3"
  value="$(get "$3" "$2")"
  put "$file" "$2" "$value"
  note "$file" "$2" copied
  echo "prod-secrets: copied $2 into $1.env"
}

# The container of the API that runs now.
api() {
  docker ps -q --filter label=com.docker.compose.project=ampm --filter label=com.docker.compose.service=api | head -n 1
}

NEXT_START="the API and the worker take it at their next start, the two together (infra/runbooks/secrets.md)"

# Everything in one write: a start in the middle finds the old key, or the new one with the old one beside it.
cmd_renew() {
  [[ $# -eq 1 ]] || die "usage: renew AUTH_ENCRYPTION_KEY | AUTH_TOKEN_SECRET | MEDIA_SIGNING_SECRET"
  local app old before number running
  app="$(zone_file app)"
  old="$(get "$app" "$1")"
  case "$1" in
    AUTH_ENCRYPTION_KEY | AUTH_TOKEN_SECRET | MEDIA_SIGNING_SECRET) ;;
    *) die "$1 is changed where it was made, or with 'set' (infra/runbooks/secrets.md)" ;;
  esac
  [[ -n "$old" ]] || die "app.env has no $1 yet: run 'init'"
  running="$(api)"
  [[ -n "$running" ]] || die "the API does not run, so nobody can tell whether it knows the key before. Nothing was changed"
  docker exec "$running" test -f dist/seal-again.js ||
    die "the version that runs knows one key alone, and would lose what the old one sealed: update it first. Nothing was changed"
  if [[ "$1" == AUTH_ENCRYPTION_KEY ]]; then
    number="$(get "$app" AUTH_ENCRYPTION_KEY_NUMBER)"
    number="${number:-1}"
    [[ "$number" =~ ^[1-9][0-9]*$ ]] || die "AUTH_ENCRYPTION_KEY_NUMBER in app.env is no number. Nothing was changed"
    before="$(get "$app" AUTH_ENCRYPTION_KEYS_BEFORE)"
    put "$app" AUTH_ENCRYPTION_KEY "$(openssl rand -base64 32 | tr -d '\n')" \
      AUTH_ENCRYPTION_KEY_NUMBER "$((number + 1))" AUTH_ENCRYPTION_KEYS_BEFORE "${before:+$before }$number:$old"
    note "$app" "$1" "renewed, number $((number + 1))"
    echo "prod-secrets: $1 has number $((number + 1)) now, and number $number is kept beside it. SAVE THE NEW ONE IN THE PASSWORD MANAGER"
  else
    [[ -z "$(get "$app" "$1_BEFORE")" ]] || die "$1_BEFORE is still there: 'forget $1' first. Nothing was changed"
    put "$app" "$1" "$(random_secret)" "$1_BEFORE" "$old"
    note "$app" "$1" renewed
    echo "prod-secrets: $1 is new, and the one before is kept beside it"
  fi
  echo "prod-secrets: $NEXT_START"
}

cmd_forget() {
  local app
  app="$(zone_file app)"
  case "${1:-}" in
    AUTH_ENCRYPTION_KEY) [[ $# -eq 2 ]] || die "usage: forget AUTH_ENCRYPTION_KEY <number>" ;;
    AUTH_TOKEN_SECRET | MEDIA_SIGNING_SECRET) [[ $# -eq 1 ]] || die "usage: forget $1" ;;
    *) die "usage: forget AUTH_ENCRYPTION_KEY <number> | AUTH_TOKEN_SECRET | MEDIA_SIGNING_SECRET" ;;
  esac
  if [[ "$1" == AUTH_ENCRYPTION_KEY ]]; then
    forget_encryption_key "$app" "$2"
  else
    has "$app" "$1_BEFORE" || die "app.env has no $1_BEFORE: there is nothing to forget"
    drop "$app" "$1_BEFORE"
    note "$app" "$1" "the one before is forgotten"
  fi
  echo "prod-secrets: forgotten; $NEXT_START"
}

# An older encryption key goes once the API says that nothing hangs on it (dist/seal-again.js).
forget_encryption_key() {
  local app="$1" number="$2" one left=() found="" standing
  for one in $(get "$app" AUTH_ENCRYPTION_KEYS_BEFORE); do
    if [[ "$one" == "$number:"* ]]; then found=1; else left+=("$one"); fi
  done
  [[ -n "$found" ]] || die "key $number is not among the ones before (AUTH_ENCRYPTION_KEYS_BEFORE)"
  if [[ "${AMPM_FORGET_ANYWAY:-}" != yes ]]; then
    standing="$(docker exec "$(api)" node dist/seal-again.js)" ||
      die "the API does not say what hangs on key $number. Nothing was changed"
    if [[ "$standing" != *"Nothing hangs on key $number any more."* ]]; then
      printf '%s\n' "$standing" >&2
      die "key $number stays: see above. Nothing was changed"
    fi
  fi
  if ((${#left[@]} > 0)); then
    put "$app" AUTH_ENCRYPTION_KEYS_BEFORE "${left[*]}"
  else
    drop "$app" AUTH_ENCRYPTION_KEYS_BEFORE
  fi
  note "$app" AUTH_ENCRYPTION_KEY "number $number is forgotten"
}

cmd_check() {
  local zone file key missing=0 required zones=(postgres redis app)
  for zone in errors updates; do [[ ! -f "$(zone_file "$zone")" ]] || zones+=("$zone"); done
  for zone in "${zones[@]}"; do
    file="$(zone_file "$zone")"
    if [[ ! -f "$file" ]]; then
      echo "$zone.env: MISSING FILE"
      missing=1
      continue
    fi
    required="REQUIRED_${zone}"
    local present=() absent=()
    for key in ${!required}; do
      if has "$file" "$key"; then present+=("$key"); else absent+=("$key"); fi
    done
    echo "$zone.env (mode $(stat -c %a "$file" 2>/dev/null || stat -f %Lp "$file")): ${#present[@]} set${absent[*]:+; missing: ${absent[*]}}"
    [[ ${#absent[@]} -eq 0 ]] || missing=1
  done
  return "$missing"
}

case "${1:-}" in
  init) cmd_init ;;
  init-errors) cmd_init_errors ;;
  set) shift && cmd_set "$@" ;;
  copy) shift && cmd_copy "$@" ;;
  edge) shift && cmd_edge "$@" ;;
  renew) shift && cmd_renew "$@" ;;
  forget) shift && cmd_forget "$@" ;;
  check) cmd_check ;;
  *) die "usage: prod-secrets.sh init | init-errors | set <zone> <KEY> | copy <zone> <KEY> <file> | edge <.htaccess> | renew <KEY> | forget <KEY> [number] | check" ;;
esac
