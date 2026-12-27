#!/usr/bin/env bash
# Test of what the Developer page has the server do (deploy/update_helper, D-437): the helper itself, the portal it puts
# in place with deploy-web.sh on the box itself, and the line that install-update-helper.sh leaves in the crontab.
#   bash deploy/update-helper.test.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
failures=0

# want <case> <command…>: the command must succeed.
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
is() { [[ "$(cat "$1" 2>/dev/null)" == "$2" ]]; }

echo "# 1. The helper"
want "its own tests pass" python3 -B -W error::ResourceWarning -m unittest discover -s "$here/update_helper/tests"

echo "# 2. A finished portal, put in place on the box itself"
mkdir -p "$work/bin" "$work/vhost/httpdocs" "$work/vhost/ampm-prod/deploy" "$work/portal"
cp "$here/wedding-freeze.sh" "$work/vhost/ampm-prod/deploy/"
cat >"$work/bin/docker" <<'STUB'
#!/usr/bin/env bash
case "$1 $2" in
  "ps -q") printf pg ;;
  "exec -i") if grep -q to_regclass; then echo weddings; else printf '%s' "${STUB_LIVE:-}"; fi ;;
esac
STUB
printf '#!/usr/bin/env bash\necho "Content-Security-Policy: x"\n' >"$work/bin/curl"
# Nothing may be built, or reached over SSH.
printf "#!/usr/bin/env bash\nexit 9\n" | tee "$work/bin/pnpm" >"$work/bin/ssh"
chmod +x "$work/bin/"*
echo old >"$work/vhost/httpdocs/index.html"
echo own >"$work/vhost/httpdocs/.htaccess"
echo "the new one" >"$work/portal/index.html"
echo abc >"$work/portal/.deployed-commit"
publish() {
  env PATH="$work/bin:$PATH" AMPM_VHOST="$work/vhost" AMPM_WEB_TARGET=production WEB_SSH=local WEB_DIST="$work/portal" "$@" \
    bash "$here/deploy-web.sh" >"$work/out" 2>&1
}
refused() { ! publish "$@"; }
want "it waits for a live wedding" refused STUB_LIVE=AMPM-1
want "and changes nothing then" is "$work/vhost/httpdocs/index.html" old
want "the portal is published" publish
want "it is the new one" is "$work/vhost/httpdocs/index.html" "the new one"
want "with the version it is of" is "$work/vhost/httpdocs/.deployed-commit" abc
want "the server's own files stay" is "$work/vhost/httpdocs/.htaccess" own
want "the one before is kept" is "$work/vhost/ampm-prod-state/portal-before/index.html" old
rm "$work/portal/index.html"
want "a directory without a portal is refused" refused
want "and the portal stays" is "$work/vhost/httpdocs/index.html" "the new one"
[[ $failures -eq 0 ]] || sed 's/^/     | /' "$work/out" >&2

echo "# 3. The line in the crontab"
cat >"$work/bin/crontab" <<'STUB'
#!/usr/bin/env bash
if [[ "$1" == -l ]]; then cat "$CRONTAB" 2>/dev/null; else cat >"$CRONTAB"; fi
STUB
printf '#!/usr/bin/env bash\nexit 0\n' >"$work/bin/flock"
chmod +x "$work/bin/"*
export CRONTAB="$work/crontab"
install() {
  env PATH="$work/bin:$PATH" AMPM_VHOST="$work/vhost" bash "$here/install-update-helper.sh" "$@" >/dev/null
}
lines() { [[ "$(grep -c . "$CRONTAB")" == "$1" && "$(grep -c 'flock -n .*update_helper' "$CRONTAB")" == "$2" ]]; }
echo "5 3 * * * backup" >"$CRONTAB"
want "it is added" install
want "beside what was there" lines 2 1
want "a second time changes nothing" install
want "there is still one" lines 2 1
log="$work/vhost/ampm-prod-state/update-helper.log"
echo "what the one at work says" >"$log"
printf '#!/usr/bin/env bash\nexit 1\n' >"$work/bin/flock"
env PATH="$work/bin:$PATH" sh -c "$(grep update_helper "$CRONTAB" | cut -d' ' -f6-)" || true
want "a start that finds another at work leaves its log alone" is "$log" "what the one at work says"
want "it is taken out again" install --remove
want "and nothing else" lines 1 0

if ((failures > 0)); then
  echo "$failures update-helper check(s) failed" >&2
  exit 1
fi
echo "all update-helper checks passed"
