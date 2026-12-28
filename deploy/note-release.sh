#!/usr/bin/env bash
# Writes down which version began to run on this server, for the Developer page's history (D-440): a line with the time, the
# commit's first 12 characters and how it came to run. redeploy-prod.sh and roll-back-prod.sh call it once that version answers.
# After a release it also writes down which version the website is of, which stays when the server goes back.
#   bash deploy/note-release.sh <state> <commit> release|back [<safety dumps>]
# The list starts with the releases from before it was kept: every one of them began with a safety dump that carries the
# time and the version in its name, and those stay for 14 days. One that broke off left a dump too, and is in it as well.
set -euo pipefail

state="$1" commit="${2:0:12}" kind="$3" dumps="${4:-}"
list="$state/releases"
[[ "$commit" =~ ^[0-9a-f]{7,12}$ && "$kind" =~ ^(release|back)$ ]] || {
  echo "note-release: needs a commit, and release or back" >&2
  exit 2
}

[[ "$kind" != release ]] || echo "$commit" >"$state/website"

if [[ ! -f "$list" ]]; then
  # In the order of their names, which is that of their times. The same version again is one line.
  before="" line=""
  for dump in "$dumps"/ampm-prod-*.dump; do
    if [[ "${dump##*/}" =~ ^ampm-prod-([0-9]{4})([0-9]{2})([0-9]{2})T([0-9]{2})([0-9]{2})([0-9]{2})Z-([0-9a-f]{12})\.dump$ ]]; then
      [[ "${BASH_REMATCH[7]}" != "$before" ]] || continue
      printf '%s' "$line"
      before="${BASH_REMATCH[7]}"
      printf -v line '%s-%s-%sT%s:%s:%s.000Z\t%s\trelease\n' "${BASH_REMATCH[@]:1:7}"
    fi
  done >"$list.new"
  # The newest is the dump of the release at hand, which is written down below with the time it was ready.
  [[ "$kind" == release && "$before" == "$commit" ]] || printf '%s' "$line" >>"$list.new"
  mv "$list.new" "$list"
fi

# Started again on the same version, for a changed setting: that is no new release.
[[ "$(tail -n 1 "$list" | cut -f 2)" != "$commit" ]] || exit 0
printf '%s\t%s\t%s\n' "$(date -u +%Y-%m-%dT%H:%M:%S.000Z)" "$commit" "$kind" >>"$list"
