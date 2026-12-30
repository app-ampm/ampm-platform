#!/usr/bin/env bash
# Build the Expo web export of the client and staff portals and sync it to a docroot on the shared
# Plesk box, for one of its two stacks (D-138):
#   production  app.ampmverse.com (httpdocs): AMPM's own sign-in (D-142), no demo banner, and calls
#               the production API (127.0.0.1:7101 behind the domain's /_api proxy)
#   test        the test stack (dev sign-in, demo banner) at its test-app address
# The docroot keeps a `.ampm-target` marker, and the script refuses to put one target's bundle into the
# other's docroot: a test bundle in production would show dev sign-in against the production API.
#
# Usage:
#   AMPM_WEB_TARGET=production WEB_SSH=app_ampmverse@31.97.62.74 bash deploy/deploy-web.sh
#   AMPM_WEB_TARGET=test       WEB_SSH=app_ampmverse@31.97.62.74 bash deploy/deploy-web.sh
#
# Env:
#   AMPM_WEB_TARGET      (required) production | test
#   WEB_SSH              (required) ssh target for the box; WEB_SSH_KEY adds `-i <key>` to ssh and rsync.
#                        `local` when it runs on the box itself, as the update helper has it (D-437)
#   WEB_DIST             a portal that deploy/export-portal.sh made already: nothing is built then
#   WEB_HTTPDOCS         docroot on the box (defaults per target, below)
#   EXPO_PUBLIC_API_URL, EXPO_PUBLIC_SITE_URL   as deploy/export-portal.sh reads them
#   AMPM_HOTFIX="why"    put the production portal out though a wedding is live (deploy/wedding-freeze.sh)
#   AMPM_WEB_RETARGET=1  allow switching a docroot from one target to the other (done once, deliberately)
set -euo pipefail

: "${AMPM_WEB_TARGET:?set AMPM_WEB_TARGET=production or test}"
: "${WEB_SSH:?set WEB_SSH=user@host}"
VHOST="${AMPM_VHOST:-/var/www/vhosts/app.ampmverse.com}"

case "$AMPM_WEB_TARGET" in
  production)
    HTTPDOCS="${WEB_HTTPDOCS:-$VHOST/httpdocs}"
    API_URL="${EXPO_PUBLIC_API_URL:-https://app.ampmverse.com/_api}"
    ;;
  test)
    HTTPDOCS="${WEB_HTTPDOCS:-$VHOST/test-app.ampmverse.com}"
    ;;
  *)
    echo "AMPM_WEB_TARGET must be production or test, not '$AMPM_WEB_TARGET'" >&2
    exit 2
    ;;
esac

SSH=(ssh)
[[ -n "${WEB_SSH_KEY:-}" ]] && SSH+=(-i "$WEB_SSH_KEY")
if [[ "$WEB_SSH" == local ]]; then
  box() { (cd "$HOME" && bash -c "$*"); }
  DOCROOT="$HTTPDOCS/" OVER=()
else
  # shellcheck disable=SC2029  # the paths are this script's own; expanding them here is intended.
  box() { "${SSH[@]}" "$WEB_SSH" "$@"; }
  DOCROOT="$WEB_SSH:$HTTPDOCS/" OVER=(-e "${SSH[*]}")
fi

# Refuse to cross targets: the marker says which stack this docroot serves.
marker="$(box "cat '$HTTPDOCS/.ampm-target' 2>/dev/null || true")"
if [[ -n "$marker" && "$marker" != "$AMPM_WEB_TARGET" && "${AMPM_WEB_RETARGET:-}" != "1" ]]; then
  echo "REFUSED: $HTTPDOCS serves the '$marker' stack, not '$AMPM_WEB_TARGET'." >&2
  echo "         Set AMPM_WEB_RETARGET=1 only when deliberately moving this docroot to another stack." >&2
  exit 3
fi

# The portal waits for the end of a live wedding as the API does (T-14, D-431): the box is asked before anything
# is built. A tree from before that script has none, and says so. AMPM_HOTFIX="why" lets an urgent fix through.
if [[ "$AMPM_WEB_TARGET" == production ]]; then
  box "cd '$VHOST/ampm-prod' && if [ -f deploy/wedding-freeze.sh ]; then
    AMPM_HOTFIX=$(printf '%q' "${AMPM_HOTFIX:-}") bash deploy/wedding-freeze.sh
  else echo 'WARNING: this box cannot say whether a wedding is live' >&2; fi" || {
    echo "Nothing was built or replaced." >&2
    exit 4
  }
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

DIST="${WEB_DIST:-}"
if [[ -z "$DIST" ]]; then
  DIST="$ROOT/apps/mobile/dist"
  bash "$ROOT/deploy/export-portal.sh" "$DIST"
fi
[[ -f "$DIST/index.html" ]] || {
  echo "there is no portal in $DIST" >&2
  exit 2
}
# The export is pages, scripts, styles, fonts and pictures, and the version it is of. Anything else came with a package, a
# link and a file the web server runs or takes its settings from among them, and nothing is put out. Some web servers run
# a file by any part of its name, so a script's ending is refused in the middle of one too.
odd="$(cd "$DIST" && find . -mindepth 1 ! -path ./.deployed-commit \( -name '.*' -o ! -type d \( ! -type f \
  -o -iname '*.ph*' -o -iname '*.cgi*' -o -iname '*.shtml*' -o ! \( -name '*.html' -o -name '*.js' -o -name '*.css' \
  -o -name '*.json' -o -name '*.txt' -o -name '*.png' -o -name '*.jpg' -o -name '*.jpeg' -o -name '*.webp' -o -name '*.gif' \
  -o -name '*.svg' -o -name '*.ico' -o -name '*.ttf' -o -name '*.otf' -o -name '*.woff' -o -name '*.woff2' \) \) \) -print)"
[[ -z "$odd" ]] || {
  printf 'REFUSED: the portal holds what no export makes:\n%s\n' "$odd" >&2
  exit 5
}

# What it replaces is kept, so that deploy/roll-back-prod.sh --portal can put it back in one command.
keep_portal() {
  box "bash -s -- $1 '$HTTPDOCS' '$VHOST/ampm-prod-state'" <"$ROOT/deploy/keep-portal.sh"
}
if [[ "$AMPM_WEB_TARGET" == production ]]; then keep_portal before; fi

echo "Syncing $DIST/ -> $DOCROOT ..."
# --delete prunes stale assets, but NEVER the box's hand-placed control files, which live outside the
# export and must survive every deploy: .htaccess (the [P] proxy to /_api, the SPA fallback, the
# headers and the Basic-Auth stanza), the .htpasswd it points at, the ACME challenge dir used for cert
# renewal, and the target marker. The old files go last, once the new page that no longer names them is
# there: the app fetches its team and client parts while it is open (D-349).
rsync -az --no-links --delete-after ${OVER[@]+"${OVER[@]}"} \
  --exclude='.htaccess' --exclude='.htpasswd' --exclude='.well-known/' --exclude='.ampm-target' \
  "$DIST/" "$DOCROOT"
box "printf '%s\n' '$AMPM_WEB_TARGET' > '$HTTPDOCS/.ampm-target'"
if [[ "$AMPM_WEB_TARGET" == production ]]; then keep_portal after; fi

# The /_api proxy + SPA fallback live only in the box's .htaccess (references:
# deploy/app-ampmverse/htaccess.production.example and htaccess.example). Warn loudly if it is missing.
if ! box "test -f '$HTTPDOCS/.htaccess'"; then
  echo "WARNING: $HTTPDOCS/.htaccess is missing — deep links and /_api will NOT work." >&2
fi

# Plesk serves a file past .htaccess, without its headers, unless .htaccess rewrites it (D-258). Asked with a GET, since
# a HEAD always looks right. Only production sets a policy.
if [[ "$AMPM_WEB_TARGET" == production ]]; then
  script="$(grep -o '/_expo/static/js/[^"]*' "$DIST/index.html" | head -1 || true)"
  for path in / "$script"; do
    [[ -n "$path" ]] || continue
    curl -fsS -o /dev/null -D - "${API_URL%/_api}$path" | grep -i '^content-security-policy:' >/dev/null ||
      echo "WARNING: ${API_URL%/_api}$path answers without its Content-Security-Policy header." >&2
  done
fi

echo "Done: $AMPM_WEB_TARGET bundle in $HTTPDOCS. Load a page and read the browser console."
