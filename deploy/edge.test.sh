#!/usr/bin/env bash
# Runs the portal's own .htaccess (app-ampmverse/htaccess.production.example) in a real Apache, against a small portal
# and a stand-in for the API that says what it was sent. It proves that:
#   - every file goes out with the security headers, rewritten once so that it stays with Apache (Plesk hands any other
#     file over 1 KB to nginx, which adds none), and a hashed script or picture may be kept for a year, a font for a month;
#   - an address with no file opens the app, and a file the web server would run is refused, as a dot file is;
#   - the API hears the web server's secret and never the caller's own, with or without a body, and `prod-secrets.sh edge`
#     writes one secret into both places, changes nothing the second time and stops at a file without the line;
#   - a body over 32 MiB is refused before the API hears of it.
# Apache comes with macOS and with GitHub's Ubuntu machines; without one the test says so, and fails in CI.
#   bash deploy/edge.test.sh
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
httpd="$(command -v httpd || command -v apache2 || true)"
[[ -n "$httpd" || ! -x /usr/sbin/apache2 ]] || httpd=/usr/sbin/apache2
if [[ -z "$httpd" ]]; then
  echo "no Apache on this machine: the web server's test did not run" >&2
  [[ -z "${CI:-}" ]] || exit 1
  exit 0
fi
for modules in /usr/libexec/apache2 /usr/lib/apache2/modules; do [[ -d "$modules" ]] && break; done

work="$(mktemp -d)"
api_pid=""
cleanup() {
  [[ ! -f "$work/httpd.pid" ]] || kill "$(cat "$work/httpd.pid")" 2>/dev/null || true
  [[ -z "$api_pid" ]] || { kill "$api_pid" && wait "$api_pid"; } 2>/dev/null || true
  rm -rf "$work"
}
trap cleanup EXIT
failures=0
ok() { printf 'ok   %s\n' "$1"; }
bad() {
  printf 'FAIL %s\n' "$1" >&2
  failures=$((failures + 1))
}
# is <what> <got> <wanted>
is() { if [[ "$2" == "$3" ]]; then ok "$1"; else bad "$1: got '$2', wanted '$3'"; fi; }

# --- a portal, the stand-in API and the web server ----------------------------------------------------------
site="$work/httpdocs"
mkdir -p "$site/_expo/static/js" "$site/assets/__node_modules" "$site/fonts" "$work/secrets"
page="$(printf '<html>the app</html>%2000s' '')"
printf '%s' "$page" >"$site/index.html"
picture=assets/__node_modules/mark.017bc6ba3fc25503e5eb5e53826d48a8.png
for file in _expo/static/js/index-0a1b.js assets/hall.0a1b.png "$picture" fonts/one.woff2 favicon.ico metadata.json 'a b.txt'; do
  printf '%3000s' "$file" >"$site/$file"
done
printf '<?php echo 1;' >"$site/left.php"
printf 'production' >"$site/.ampm-target"

cat >"$work/api.py" <<'PY'
import json, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

class Api(BaseHTTPRequestHandler):
    def answer(self):
        length = int(self.headers.get("content-length") or 0)
        if length:
            self.rfile.read(length)
        said = {name: self.headers.get(name) for name in ("x-ampm-edge", "x-forwarded-for")}
        body = json.dumps({"path": self.path, "length": length, **said}).encode()
        self.send_response(200)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    do_GET = do_POST = answer
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), Api)
with open(sys.argv[1], "w") as port:
    port.write(str(server.server_address[1]))
server.serve_forever()
PY
python3 "$work/api.py" "$work/api.port" &
api_pid=$!
for _ in $(seq 50); do if [[ -s "$work/api.port" ]]; then break; else sleep 0.1; fi; done
api_port="$(cat "$work/api.port")"
port="$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"

sed "s/127\.0\.0\.1:7101/127.0.0.1:$api_port/" "$here/app-ampmverse/htaccess.production.example" >"$site/.htaccess"
chmod 644 "$site/.htaccess"

{
  for name in mpm_event mpm_prefork; do
    [[ ! -f "$modules/mod_$name.so" ]] || { echo "LoadModule ${name}_module $modules/mod_$name.so" && break; }
  done
  for name in unixd authz_core mime dir headers proxy proxy_http proxy_wstunnel rewrite; do
    # Some are built into the server on one system or the other.
    [[ ! -f "$modules/mod_$name.so" ]] || echo "LoadModule ${name}_module $modules/mod_$name.so"
  done
  cat <<CONF
ServerName localhost
Listen 127.0.0.1:$port
PidFile $work/httpd.pid
ErrorLog $work/error.log
Mutex file:$work
TypesConfig /dev/null
AddType text/javascript .js
DocumentRoot $site
<Directory $site>
  AllowOverride All
  Options FollowSymLinks
  Require all granted
  # Shows whether a file was rewritten, which keeps it from Plesk's hand-over to nginx.
  Header always set X-Rewritten "%{REDIRECT_STATUS}e"
</Directory>
CONF
} >"$work/httpd.conf"

# --- the secret, before the server reads it -----------------------------------------------------------------
secrets() { AMPM_PROD_SECRETS="$work/secrets" bash "$here/app-ampmverse/prod-secrets.sh" "$@"; }
touch "$work/secrets/app.env"
grep -v 'X-Ampm-Edge' "$site/.htaccess" >"$work/old.htaccess"
if secrets edge "$work/old.htaccess" >/dev/null 2>&1; then bad "a file without the line is refused"; else ok "a file without the line is refused"; fi
is "and leaves the API without a secret" "$(cat "$work/secrets/app.env")" ""
told="$(secrets edge "$site/.htaccess")"
secret="$(sed -n 's/^EDGE_PROXY_SECRET=//p' "$work/secrets/app.env")"
is "the secret is long" "${#secret}" 48
if [[ "$told" == *"$secret"* ]]; then bad "it is never printed"; else ok "it is never printed"; fi
cp "$site/.htaccess" "$work/first"
secrets edge "$site/.htaccess" >/dev/null
is "a second run changes nothing" "$(cat "$site/.htaccess")" "$(cat "$work/first")"
is "one line of the file has it" "$(grep -c "$secret" "$site/.htaccess")" 1

"$httpd" -f "$work/httpd.conf" -d "$work" || { cat "$work/error.log" >&2 && exit 1; }
base="http://127.0.0.1:$port"
for _ in $(seq 50); do if curl -s -o /dev/null "$base/"; then break; else sleep 0.1; fi; done

# --- the files ----------------------------------------------------------------------------------------------
# get <path> [curl options]: the status, then the headers in $work/headers and the body in $work/body
get() {
  local path="$1"
  shift
  curl -s -o "$work/body" -D "$work/headers" -w '%{http_code}' "$@" "$base$path" || true
}
header() { tr -d '\r' <"$work/headers" | awk -v want="$1" 'BEGIN { FS = ": " } tolower($1) == want { print $2 }'; }
WANTED="x-content-type-options referrer-policy x-frame-options permissions-policy content-security-policy strict-transport-security"
guarded() {
  local name missing=""
  for name in $WANTED; do [[ -n "$(header "$name")" ]] || missing+=" $name"; done
  is "$1 has every security header" "$missing" ""
}
for path in / /requests/123 /_expo/static/js/index-0a1b.js /assets/hall.0a1b.png /fonts/one.woff2 /favicon.ico /metadata.json /a%20b.txt; do
  is "$path is there" "$(get "$path")" 200
  guarded "$path"
  is "$path stays with Apache" "$(header x-rewritten)" 200
done
get /_expo/static/js/index-0a1b.js >/dev/null
is "a hashed script is itself" "$(tr -d ' ' <"$work/body")" "_expo/static/js/index-0a1b.js"
is "and is kept for a year" "$(header cache-control)" "public, max-age=31536000, immutable"
is "with its type" "$(header content-type)" "text/javascript"
get '/_expo/static/js/index-0a1b.js?v=1' >/dev/null
is "whatever follows its name" "$(header cache-control)" "public, max-age=31536000, immutable"
is "a part of a file is still a part" "$(get /assets/hall.0a1b.png -H 'Range: bytes=0-9')" 206
get "/$picture" >/dev/null
is "a hashed picture is kept as long" "$(header cache-control)" "public, max-age=31536000, immutable"
get /assets/hall.0a1b.png >/dev/null
is "one without the hash is not" "$(header cache-control)" ""
get /fonts/one.woff2 >/dev/null
is "a font is kept for a month" "$(header cache-control)" "public, max-age=2592000"
get /requests/123 >/dev/null
is "an address of the app opens the app" "$(cat "$work/body")" "$page"
is "which is asked for every time" "$(header cache-control)" "no-cache"
for path in /_expo/static/js/gone-0a1b.js "/${picture/017b/ffff}" /fonts/gone.woff2; do
  get "$path" >/dev/null
  is "$path is gone, and never kept" "$(header cache-control)" "no-cache"
done
is "the front page has one address" "$(get /index.html)" 302
for path in /left.php /nothing.php /assets/x.PHP /left.php/more /x.phtml /x.phar /.ampm-target /.htaccess; do
  is "$path is refused" "$(get "$path")" 403
done

# --- the API ------------------------------------------------------------------------------------------------
said() { python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))[sys.argv[2]])' "$work/body" "$1"; }
get '/_api/health?a=1' -H 'X-Ampm-Edge: mine' -H 'X-Ampm-Edge: mine too' >/dev/null
is "the API is asked for the same address" "$(said path)" "/health?a=1"
is "it hears the web server’s secret alone" "$(said x-ampm-edge)" "$secret"
get /_api/auth/x.php >/dev/null
is "an address of the API is the API’s to answer" "$(said path)" "/auth/x.php"
get /_api/media -H 'X-Forwarded-For: 203.0.113.7' --data-binary @"$site/index.html" >/dev/null
is "and the caller last among the forwarded" "$(said x-forwarded-for | sed 's/.*, //')" "127.0.0.1"
head -c $((31 * 1024 * 1024)) /dev/zero >"$work/fits"
head -c $((33 * 1024 * 1024)) /dev/zero >"$work/large"
is "31 MiB is passed on" "$(get /_api/media -H 'Expect:' --data-binary @"$work/fits")" 200
is "in full" "$(said length)" $((31 * 1024 * 1024))
is "33 MiB is refused" "$(get /_api/media -H 'Expect:' --data-binary @"$work/large")" 413

if ((failures > 0)); then
  echo "$failures check(s) failed" >&2
  tail -5 "$work/error.log" >&2
  exit 1
fi
echo "the portal's web server settings hold"
