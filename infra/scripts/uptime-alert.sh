#!/usr/bin/env bash
# Keeps the "AMPM is down" issue that .github/workflows/uptime.yml raises (D-247): one at a time, assigned
# to the repository's owner, whom GitHub then emails. Needs gh's GH_TOKEN and GH_REPO, OWNER, RUN_URL, EVENT
# (what started the run) and CLOUDFLARE (what the timer saw, one line per address; empty if it said nothing).
#
#   bash infra/scripts/uptime-alert.sh down result.txt   # GitHub's machines got no answer: opens it, unless
#                                                        # Cloudflare did get one, or it is open already
#   bash infra/scripts/uptime-alert.sh up                # closes it, if it is open
set -euo pipefail

TITLE="AMPM is down"
CLOUDFLARE="${CLOUDFLARE:-}"

# timer_runs: prints how many runs the timer started in the last 15 minutes.
timer_runs() {
  gh api "repos/$GH_REPO/actions/workflows/uptime.yml/runs?event=workflow_dispatch&per_page=5" \
    --jq '[.workflow_runs[] | select((.created_at | fromdate) > now - 900)] | length'
}

result="${1:-}"
seen_up="Everything answers again"
if [[ "$result" == down && -n "$CLOUDFLARE" && "$CLOUDFLARE" != *DOWN* ]]; then
  # The server refuses GitHub's machines, not everyone (D-300).
  echo "::notice::Cloudflare got every answer, so AMPM is up and only GitHub's machines were refused."
  result=up
  seen_up="Everything answers Cloudflare again"
elif [[ "$result" == down && -z "$CLOUDFLARE" && "${EVENT:-}" == schedule ]] && (($(timer_runs) > 0)); then
  # GitHub's backup schedule cannot know what Cloudflare saw. The timer's next run, minutes away, does.
  echo "::notice::Left to the timer's next run, which brings what Cloudflare saw."
  exit 0
fi

# Only the workflow's own issue: anyone may open one with the same title in a public repository. Asked of the
# REST API, because `gh issue list --author app/github-actions` finds none of them (D-255).
open="$(gh api "repos/$GH_REPO/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100" \
  --jq ".[] | select(.title == \"$TITLE\" and .pull_request == null) | .number")"

case "$result" in
  down)
    if [[ -n "$open" ]]; then exit 0; fi
    fence='```'
    body="$(
      printf 'Two of GitHub'\''s machines each asked three times, and this did not answer as it should:\n\n'
      printf '%s\n%s\n%s\n\n' "$fence" "$(cat "$2")" "$fence"
      if [[ -n "$CLOUDFLARE" ]]; then
        printf 'Cloudflare had asked just before, from another network, and saw:\n\n'
        printf '%s\n%s\n%s\n\n' "$fence" "$CLOUDFLARE" "$fence"
      else
        printf '**Only GitHub asked**: the Cloudflare timer said nothing about this run. The server refuses some '
        printf 'of GitHub'\''s machines, so open the addresses yourself first.\n\n'
      fi
      printf '[The run](%s). What to check: infra/runbooks/monitoring.md, "Uptime check". ' "$RUN_URL"
      printf 'This issue closes itself when everything answers again.\n'
    )"
    number="$(gh issue create --title "$TITLE" --body "$body" | grep -oE '[0-9]+$')"
    # Assigned apart, so an owner who cannot be assigned still leaves the issue open.
    gh issue edit "$number" --add-assignee "$OWNER" || echo "::warning::could not assign $OWNER"
    ;;
  up)
    for number in $open; do
      gh issue close "$number" --comment "$seen_up ([run]($RUN_URL))."
    done
    ;;
  *)
    echo "usage: uptime-alert.sh down <result file> | up" >&2
    exit 2
    ;;
esac
