#!/usr/bin/env bash
# Exports the client and staff portals of this checkout, for one of the two stacks (D-138). deploy-web.sh runs it before
# it puts them on the box, and the box's update helper runs it in a container of its own (deploy/update_helper, D-437).
#
# Usage:  AMPM_WEB_TARGET=production bash deploy/export-portal.sh <directory for the finished portal>
#
# Env:
#   AMPM_WEB_TARGET      (required) production | test
#   EXPO_PUBLIC_API_URL  the API base the UI calls (defaults per target, below)
#   EXPO_PUBLIC_SITE_URL the public website, whose /access-help the sign-in screens link to (D-230)
#   AMPM_PLAIN_PICTURES  allowed: go on although photographs are missing, with plain dark grounds in their place
# The portal says which commit it is of, in .deployed-commit; one made from a changed checkout says nothing.
set -euo pipefail

: "${AMPM_WEB_TARGET:?set AMPM_WEB_TARGET=production or test}"
out="${1:?say where the portal goes}"
[[ "$out" == /* ]] || out="$PWD/$out"

SITE_URL="${EXPO_PUBLIC_SITE_URL:-https://site.ampmverse.com}"
case "$AMPM_WEB_TARGET" in
  production)
    API_URL="${EXPO_PUBLIC_API_URL:-https://app.ampmverse.com/_api}"
    # AMPM's own sign-in (D-142): password + authenticator code, no third-party identity service.
    BUILD_ENV=(EXPO_PUBLIC_IDENTITY_PROVIDER=ampm)
    ;;
  test)
    API_URL="${EXPO_PUBLIC_API_URL:-https://test-app.ampmverse.com/_api}"
    # The dev sign-in screen against the test stack's local-identity API, with the demo banner.
    BUILD_ENV=(EXPO_PUBLIC_IDENTITY_PROVIDER=local EXPO_PUBLIC_DEMO=true)
    ;;
  *)
    echo "AMPM_WEB_TARGET must be production or test, not '$AMPM_WEB_TARGET'" >&2
    exit 2
    ;;
esac

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# The photographs are not in git: a checkout without them stops here, not on a live page (docs/design/dusk.md §5, D-482).
if [[ "$AMPM_WEB_TARGET" == production ]]; then node "$ROOT/packages/ui/scripts/check-pictures.mjs"; fi

# The app imports @ampm/core and @ampm/policy through their package exports, which point at the compiled
# dist/, not src/. Export without rebuilding them and the bundle carries whatever dist the checkout last
# built: after moving to a newer main that shipped a stale core and blanked every enquiry page on the box
# (15 Nov 2026). Build every workspace package the app depends on first; turbo skips the unchanged ones.
echo "Building the workspace packages apps/mobile depends on ..."
(cd "$ROOT" && pnpm turbo run build --filter='mobile^...')

cd "$ROOT/apps/mobile"

# EXPO_NO_DOTENV keeps a developer's apps/mobile/.env (often a localhost API) out of the box's bundle;
# --clear drops Metro's transform cache so nothing from an earlier checkout is reused. `env -u` drops a
# stray EXPO_PUBLIC_DEMO / dev token from the caller's shell so only BUILD_ENV decides the build.
echo "Exporting apps/mobile web build for $AMPM_WEB_TARGET (API=$API_URL, site=$SITE_URL) ..."
env -u EXPO_PUBLIC_DEMO -u EXPO_PUBLIC_DEV_ACCESS_TOKEN -u EXPO_PUBLIC_IDENTITY_PROVIDER \
  EXPO_NO_DOTENV=1 EXPO_PUBLIC_API_URL="$API_URL" EXPO_PUBLIC_SITE_URL="$SITE_URL" "${BUILD_ENV[@]}" \
  pnpm exec expo export --platform web --output-dir "$out" --clear

rm -f "$out/.deployed-commit"
if [[ -z "$(git -C "$ROOT" status --porcelain)" ]]; then
  git -C "$ROOT" rev-parse HEAD >"$out/.deployed-commit"
fi
