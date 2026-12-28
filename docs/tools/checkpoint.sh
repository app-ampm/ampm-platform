#!/bin/bash
# Commit the project if anything changed, sync the Obsidian vault (vault/), then file the docs into the MemPalace wing.
# Runs from the Claude Code Stop hook at the end of every turn (--hook) and by hand:
#   bash docs/tools/checkpoint.sh ["commit message"]
# In hook mode the hook JSON on stdin is passed on (AMPM_SESSION_JSON) so vault_sync.py can refresh the session journal,
# all output goes to ~/Library/Logs/ampm-vault-sync.log, and a one-line JSON systemMessage is printed only when a commit
# was made, a push failed or the vault's secret scan held the vault back (D-167), so Claude Code can show it. Commits an
# earlier run left unpushed are pushed again on every run, and while the remote refuses them every turn says so (a branch
# that has split from its upstream stays visible). A new file is committed only when it is of a kind the project keeps, in
# one of its folders, and small; any other stays where it is and every turn names it, until somebody commits it by hand,
# deletes it or puts it in .gitignore. A file the project has already is committed whatever it is.
set -u
cd "$(dirname "$0")/../.." || exit 0
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
# Automated checkpoints skip the lefthook git hooks (staged lint, commitlint): they may run from launchd without
# node on PATH, and their file-list subjects exceed commitlint's header limit. CI and the Claude hooks are their gate.
export LEFTHOOK=0
LOG="$HOME/Library/Logs/ampm-vault-sync.log"
HOOK=0; MSG=""; COMMITTED=""; PUSH_FAILED=""; VAULT_BLOCKED=""; HELD=0; HELD_NAMES=""
for a in "$@"; do case "$a" in --hook) HOOK=1 ;; *) MSG="$a" ;; esac; done
if [ "$HOOK" = 1 ] && [ ! -t 0 ]; then
  AMPM_SESSION_JSON=$(cat 2>/dev/null || true); export AMPM_SESSION_JSON
fi

# True in a git repository, whether the main checkout (.git is a dir) or a worktree (.git is a file), so a run by hand
# from a worktree's copy commits that worktree (F9). The Stop hook always runs the main checkout's copy (Claude Code
# runs the hooks from there), so it commits the main checkout only; worktree sessions commit their own branches (D-163).
in_git_repo() { git rev-parse --is-inside-work-tree >/dev/null 2>&1; }

KNOWN_FOLDERS='^(apps|packages|docs|deploy|infra|graphify-out|\.claude|\.github)/'
KNOWN_KINDS='\.(ts|tsx|js|mjs|cjs|json|md|css|py|sh|yml|yaml|svg|conf|toml|prisma)$'
NEW_FILE_MAX=1000000

is_known() {  # file: whether a checkpoint may publish this new file without anybody looking at it
  if [[ "$1" != apps/api/prisma/migrations/*/migration.sql ]]; then
    [[ "$1" =~ $KNOWN_FOLDERS && "$1" =~ $KNOWN_KINDS ]] || return 1
  fi
  [ -f "$1" ] && [ ! -L "$1" ] && [ "$(wc -c < "$1")" -le "$NEW_FILE_MAX" ]
}

hold_unknown() {  # takes every new file that is not known out of what is about to be committed; HELD counts them
  local file
  while IFS= read -r -d '' file; do
    is_known "$file" && continue
    git --literal-pathspecs reset -q -- "$file"
    HELD=$((HELD + 1))
    [ "$HELD" -le 3 ] && HELD_NAMES="${HELD_NAMES:+$HELD_NAMES, }$(printf '%s' "$file" | LC_ALL=C tr -c '[:print:]' '?')"
  done < <(git diff --cached --name-only --no-renames --diff-filter=A -z)
  [ "$HELD" -gt 3 ] && HELD_NAMES="$HELD_NAMES (+$((HELD - 3)) more)"
  [ "$HELD" -gt 0 ] && echo "project: held back $HELD new file(s): $HELD_NAMES"
  return 0
}

catch_up() {  # after a refused push: replay this branch's commits onto its upstream, aborting cleanly on any conflict
  # The main checkout's main never pulls, while pull requests land on origin/main as squash merges, so every
  # checkpoint push was refused and local-only commits piled up (107 by 20 Nov 2026). Rebasing onto the
  # upstream heals that; a real conflict still fails, and is reported as before.
  git fetch -q 2>/dev/null || return 1
  git rebase -q '@{upstream}' >/dev/null 2>&1 && return 0
  git rebase --abort >/dev/null 2>&1
  return 1
}

push() {  # pushes the branch when it has commits its upstream lacks; PUSH_FAILED counts them when the push is refused
  git rev-parse -q --verify '@{upstream}' >/dev/null 2>&1 || return 0
  local ahead; ahead=$(git rev-list --count '@{upstream}..HEAD' 2>/dev/null || echo 0)
  [ "$ahead" -gt 0 ] || return 0
  # Scan before the push, not only in CI: the hook runs `git add -A` with lefthook disabled, and
  # .gitignore un-ignores infra/secrets/examples/*.yaml, so a secret a session wrote could otherwise
  # reach the remote before CI's secrets-scan could refuse it (F8). Fail closed when the scan flags the
  # tree; the scanner is skipped only where it is absent (e.g. a throwaway repo), not in this project.
  if [ -f docs/tools/scan_secrets.py ] && ! python3 docs/tools/scan_secrets.py >/dev/null 2>&1; then
    PUSH_FAILED="$ahead"
    echo "project: push blocked — secret scan flagged the tree (run docs/tools/scan_secrets.py); not pushing"
    return 0
  fi
  if git push -q; then echo "project: pushed"
  elif catch_up && git push -q; then echo "project: caught up with $(git rev-parse --abbrev-ref '@{upstream}') and pushed"
  else
    ahead=$(git rev-list --count '@{upstream}..HEAD' 2>/dev/null || echo "$ahead")
    PUSH_FAILED="$ahead"; echo "project: push failed ($ahead commit(s) not on $(git rev-parse --abbrev-ref '@{upstream}'))"
  fi
}

run() {
  if in_git_repo && [ -z "$(git config --local user.email)" ]; then
    echo "project: no repository-local git identity (user.email), not committing"
  elif in_git_repo; then
    git add -A
    hold_unknown
    if git diff --cached --quiet; then
      echo "project: nothing to commit"
      push
    else
      n=$(git diff --cached --name-only | wc -l | tr -d ' ')
      files=$(git diff --cached --name-only | head -3 | paste -sd ',' - | sed 's/,/, /g')
      [ "$n" -gt 3 ] && files="$files (+$((n-3)) more)"
      msg="${MSG:-chore: checkpoint $(date '+%Y-%m-%d %H:%M'): $files}"
      if git commit -q -m "$msg" -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"; then
        COMMITTED="$msg"; echo "project: committed: $msg"
        push
      else
        echo "project: commit failed"
      fi
    fi
  fi
  # vault_sync.py prints "vault: blocked" when its secret scan holds a note back (D-167); hook mode reports it below
  VAULT_OUT=$(python3 docs/tools/vault_sync.py 2>&1); [ -n "$VAULT_OUT" ] && printf '%s\n' "$VAULT_OUT"
  case "$VAULT_OUT" in *"vault: blocked"*) VAULT_BLOCKED=1 ;; esac
  if [ -n "$COMMITTED" ] && command -v mempalace >/dev/null 2>&1; then
    # file new or changed design docs into the project's memory wing (MemPalace skips files already filed)
    ( mempalace mine docs --mode projects --wing ampm >> "$HOME/Library/Logs/ampm-memory-hooks.log" 2>&1 & ) >/dev/null 2>&1
    echo "memory: docs/ queued for the MemPalace wing ampm"
  fi
}

if [ "$HOOK" = 1 ]; then
  mkdir -p "$(dirname "$LOG")"
  { echo "== $(date '+%Y-%m-%d %H:%M:%S') checkpoint (Claude Code Stop hook)"; run; } >> "$LOG" 2>&1
  note=""
  if [ -n "$PUSH_FAILED" ]; then
    note="push to origin failed, $PUSH_FAILED commit(s) not pushed (the branch may have split from its upstream;"
    note="$note see ~/Library/Logs/ampm-vault-sync.log)"
    [ -n "$COMMITTED" ] && note="$COMMITTED; $note"
  elif [ -n "$COMMITTED" ]; then
    note="$COMMITTED"; [ -z "$VAULT_BLOCKED" ] && note="$note; vault synced"
  fi
  if [ -n "$VAULT_BLOCKED" ]; then
    note="${note:+$note; }vault not committed: its secret scan flagged a value in a note (see ~/Library/Logs/ampm-vault-sync.log)"
  fi
  if [ "$HELD" -gt 0 ]; then
    note="${note:+$note; }$HELD new file(s) not committed, of a kind, a size or in a place the project does not keep: $HELD_NAMES"
    note="$note. Commit by hand, delete or add to .gitignore"
  fi
  if [ -n "$note" ]; then
    esc=$(printf '%s' "$note" | sed 's/\\/\\\\/g; s/"/\\"/g')
    printf '{"systemMessage": "AMPM checkpoint: %s"}\n' "$esc"
  fi
  exit 0
fi
run
