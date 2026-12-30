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
mkdir -p "$work/portal/_expo/static/js/web" "$work/portal/assets/node_modules/@expo"
for kind in _expo/static/js/web/entry-1f.js metadata.json favicon.ico assets/mark.1f.png assets/node_modules/@expo/Icons.b4.ttf \
  assets/a.woff2 assets/a.svg assets/a.css assets/OFL.txt; do echo x >"$work/portal/$kind"; done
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
for odd in shell.php assets/.htaccess .user.ini link shell.php.txt run.sh page.shtml assets/tool .env assets/.deployed-commit; do
  mkdir -p "$work/portal/assets"
  if [[ "$odd" == link ]]; then ln -s /etc "$work/portal/link"; else echo x >"$work/portal/$odd"; fi
  echo "newer still" >"$work/portal/index.html"
  want "a portal with $odd in it is refused" refused
  want "and the portal stays" is "$work/vhost/httpdocs/index.html" "the new one"
  rm "$work/portal/$odd"
done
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

echo "# 4. The history of what began to run"
state="$work/history" dumps="$work/dumps"
mkdir -p "$state" "$dumps"
touch "$dumps/ampm-prod-20270101T093005Z-aaaaaaaaaaaa.dump" "$dumps/ampm-prod-20270102T093005Z-bbbbbbbbbbbb.dump" \
  "$dumps/ampm-prod-20270103T093005Z-cccccccccccc.dump" "$dumps/ampm-20270101T000000Z-by-hand.dump"
note() { bash "$here/note-release.sh" "$state" "$1" "$2" "$dumps"; }
history_is() { [[ "$(cut -f 2,3 "$state/releases" | tr '\t\n' ' ,')" == "$1" ]]; }
want "the first release writes it down" note cccccccccccccccccccccccccccccccccccccccc release
want "after those the safety dumps know of" history_is "aaaaaaaaaaaa release,bbbbbbbbbbbb release,cccccccccccc release,"
want "each with its time" grep -q $'^2027-01-02T09:30:05.000Z\tbbbbbbbbbbbb\t' "$state/releases"
want "the same version again" note cccccccccccc release
want "is no new line" history_is "aaaaaaaaaaaa release,bbbbbbbbbbbb release,cccccccccccc release,"
want "going back" note bbbbbbbbbbbb back
want "is one" history_is "aaaaaaaaaaaa release,bbbbbbbbbbbb release,cccccccccccc release,bbbbbbbbbbbb back,"
rm -r "$state" && mkdir "$state"
for time in 20270104T093005Z-aaaaaaaaaaaa 20270104T113005Z-aaaaaaaaaaaa 20270105T093005Z-cccccccccccc; do
  touch "$dumps/ampm-prod-$time.dump"
done
want "going back is the first thing written down" note aaaaaaaaaaaa back
want "each version in it once in a row, the one gone back to as well" history_is \
  "aaaaaaaaaaaa release,bbbbbbbbbbbb release,cccccccccccc release,aaaaaaaaaaaa release,cccccccccccc release,aaaaaaaaaaaa back,"
want "which says nothing of the website" test ! -e "$state/website"
rm -r "$state" && mkdir "$state"
want "a server without any dump starts with this one" bash "$here/note-release.sh" "$state" dddddddddddd release "$work/none"
want "and only this one" history_is "dddddddddddd release,"
want "the website is of it" grep -qx dddddddddddd "$state/website"
unknown() { ! note "$@" 2>/dev/null; }
want "a word it does not know is refused" unknown dddddddddddd sideways

if ((failures > 0)); then
  echo "$failures update-helper check(s) failed" >&2
  exit 1
fi
echo "all update-helper checks passed"
