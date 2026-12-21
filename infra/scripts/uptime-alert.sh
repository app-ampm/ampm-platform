#!/usr/bin/env bash
# Keeps the "AMPM is down" issue that .github/workflows/uptime.yml raises (D-247): one at a time, assigned
# to the repository's owner, whom GitHub then emails. Needs gh's GH_TOKEN and GH_REPO, OWNER and RUN_URL.
#
#   bash infra/scripts/uptime-alert.sh down result.txt   # opens it, unless it is open already
#   bash infra/scripts/uptime-alert.sh up                # closes it, if it is open
set -euo pipefail

TITLE="AMPM is down"

# Only the workflow's own issue: anyone may open one with the same title in a public repository. Asked of the
# REST API, because `gh issue list --author app/github-actions` finds none of them (D-255).
open="$(gh api "repos/$GH_REPO/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100" \
  --jq ".[] | select(.title == \"$TITLE\" and .pull_request == null) | .number")"

case "${1:-}" in
  down)
    if [[ -n "$open" ]]; then exit 0; fi
    body="$(
      printf 'Two of GitHub'\''s machines each asked three times, and this did not answer as it should:\n\n```\n'
      cat "$2"
      printf '```\n\n[The run](%s). What to check: infra/runbooks/monitoring.md, "Uptime check". ' "$RUN_URL"
      printf 'This issue closes itself when everything answers again.\n'
    )"
    number="$(gh issue create --title "$TITLE" --body "$body" | grep -oE '[0-9]+$')"
    # Assigned apart, so an owner who cannot be assigned still leaves the issue open.
    gh issue edit "$number" --add-assignee "$OWNER" || echo "::warning::could not assign $OWNER"
    ;;
  up)
    for number in $open; do
      gh issue close "$number" --comment "Everything answers again ([run]($RUN_URL))."
    done
    ;;
  *)
    echo "usage: uptime-alert.sh down <result file> | up" >&2
    exit 2
    ;;
esac
