#!/usr/bin/env bash
# Test of deploy/app-ampmverse/prod-secrets.sh against a stub of docker: what `renew` and `forget` write and when they
# refuse, that a change is written down, and that no value is ever shown. Every value here is made up at each run.
#   bash deploy/prod-secrets.test.sh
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

mkdir -p "$work/bin"
cat >"$work/bin/docker" <<'STUB'
#!/usr/bin/env bash
case "$*" in
  "ps "*) printf '%s\n' "${STUB_RUNNING-api-1}" ;;
  *"test -f dist/seal-again.js") exit "${STUB_OLD:-0}" ;;
  *"node dist/seal-again.js") printf '%b' "${STUB_STANDING-}"; exit "${STUB_SILENT:-0}" ;;
  *) echo "asked something else: $*" >&2; exit 2 ;;
esac
STUB
chmod +x "$work/bin/docker"

secrets="$work/secrets"
app="$secrets/app.env"
# value <KEY>: what app.env has for it.
value() { sed -n "s/^$1=//p" "$app"; }
# run <expected exit> <words expected> [NAME=value …] -- <arguments>
run() {
  local exit_wanted="$1" words="$2" code=0 settings=()
  shift 2
  while [[ "$1" != -- ]]; do
    settings+=("$1")
    shift
  done
  shift
  out="$(env PATH="$work/bin:$PATH" AMPM_PROD_SECRETS="$secrets" ${settings[@]+"${settings[@]}"} \
    bash "$here/app-ampmverse/prod-secrets.sh" "$@" 2>&1)" || code=$?
  printf '%s\n' "$out" >>"$work/said"
  [[ "$code" == "$exit_wanted" && "$out" == *"$words"* ]] || {
    echo "  exit $code: $out" >&2
    return 1
  }
}
# unchanged <words expected> [NAME=value …] -- <arguments>: it refuses, and app.env is as it was.
unchanged() {
  cp "$app" "$work/before"
  run 2 "$@" && cmp -s "$app" "$work/before"
}

want "init makes the secrets" run 0 "nothing printed" -- init
first="$(value AUTH_ENCRYPTION_KEY)"
want "and writes down that it did" grep -Eq '^[0-9-]{10} [0-9:]{5} UTC  app.env  AUTH_ENCRYPTION_KEY  made$' "$secrets/changed.log"
cp "$app" "$work/once"
want "a second init changes nothing" run 0 "" -- init
want "in app.env" cmp -s "$app" "$work/once"
want "nor in the log" test "$(grep -c ' AUTH_ENCRYPTION_KEY ' "$secrets/changed.log")" = 1

# --- a new encryption key ----------------------------------------------------------------------------------
want "no change while the API that runs knows one key alone" unchanged "update it first" STUB_OLD=1 -- renew AUTH_ENCRYPTION_KEY
want "nor while none runs" unchanged "does not run" STUB_RUNNING= -- renew AUTH_ENCRYPTION_KEY
want "nor of a value that comes from somewhere else" unchanged "changed where it was made" -- renew SMTP_PASSWORD
want "renew makes key 2" run 0 "PASSWORD MANAGER" -- renew AUTH_ENCRYPTION_KEY
second="$(value AUTH_ENCRYPTION_KEY)"
want "another one, of 32 bytes" test "$first" != "$second" -a "$(openssl base64 -d -A <<<"$second" | wc -c | tr -d ' ')" = 32
want "with its number" test "$(value AUTH_ENCRYPTION_KEY_NUMBER)" = 2
want "and the first beside it" test "$(value AUTH_ENCRYPTION_KEYS_BEFORE)" = "1:$first"
want "once more makes key 3" run 0 "number 3" -- renew AUTH_ENCRYPTION_KEY
want "with both beside it" test "$(value AUTH_ENCRYPTION_KEYS_BEFORE)" = "1:$first 2:$second"
want "every other line is there still, once" test "$(grep -vc '^AUTH_ENCRYPTION_KEY' "$app")" = "$(grep -vc '^AUTH_ENCRYPTION_KEY' "$work/once")"
want "the file is its owner's alone" test "$(find "$app" -perm 600)" = "$app"

gone='Key 3 is in use.\nNothing hangs on key 1 any more. Take it out.\nKey 2 is still needed, for 4 recovery codes.\n'
want "a key that is still needed stays, and it says what for" unchanged "4 recovery codes" "STUB_STANDING=$gone" -- forget AUTH_ENCRYPTION_KEY 2
want "so does any, when the API does not say" unchanged "does not say" STUB_SILENT=1 -- forget AUTH_ENCRYPTION_KEY 1
want "and the one in use" unchanged "not among the ones before" "STUB_STANDING=$gone" -- forget AUTH_ENCRYPTION_KEY 3
want "a key that nothing hangs on goes" run 0 forgotten "STUB_STANDING=$gone" -- forget AUTH_ENCRYPTION_KEY 1
want "alone" test "$(value AUTH_ENCRYPTION_KEYS_BEFORE)" = "2:$second"
want "one that somebody else may have goes at once" run 0 forgotten AMPM_FORGET_ANYWAY=yes -- forget AUTH_ENCRYPTION_KEY 2
want "and its line with the last of them" test -z "$(grep AUTH_ENCRYPTION_KEYS_BEFORE "$app")"
want "the number stays" test "$(value AUTH_ENCRYPTION_KEY_NUMBER)" = 3

# --- a new signing secret ----------------------------------------------------------------------------------
for name in AUTH_TOKEN_SECRET MEDIA_SIGNING_SECRET; do
  old="$(value "$name")"
  want "renew makes a new $name" run 0 "is new" -- renew "$name"
  want "of 48 characters" test "$old" != "$(value "$name")" -a "$(value "$name" | tr -d '\n' | wc -c | tr -d ' ')" = 48
  want "with the one before beside it" test "$(value "${name}_BEFORE")" = "$old"
  want "a third waits until that one is forgotten" unchanged "forget $name" -- renew "$name"
  want "which forget does" run 0 forgotten -- forget "$name"
  want "and then there is none" unchanged "nothing to forget" -- forget "$name"
done

want "the log has each change" test "$(grep -c '  \(renewed\|number [0-9]* is forgotten\|the one before is forgotten\)' "$secrets/changed.log")" = 8
want "check names what the operator still has to set, and nothing that was made here" \
  run 1 "missing: SMTP_PASSWORD EMAIL_FROM BOT_CHECK_SECRET RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET" -- check
shown=0
while IFS='=' read -r _ one; do
  [[ ${#one} -lt 40 ]] || ! grep -qF -- "$one" "$work/said" "$secrets/changed.log" || shown=1
done < <(cat "$app" "$work/once" "$secrets/redis.env")
want "no value was shown, or written into the log" test "$shown" = 0
want "nothing is left behind" test -z "$(find "$secrets" -name '.tmp.*')"

if [[ "$failures" -gt 0 ]]; then
  echo "$failures failure(s)" >&2
  exit 1
fi
