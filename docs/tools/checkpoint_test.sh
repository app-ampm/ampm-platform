#!/bin/bash
# Tests for docs/tools/checkpoint.sh: a push the remote refuses is reported to the session, not only logged; commits
# left unpushed by an earlier turn are pushed by the next checkpoint (on 27 October 2026 the main checkout's main had
# split from origin/main and six hours of refused pushes went unnoticed); a branch that is only behind its upstream
# catches up by rebasing and pushes (by 20 November 2026 the main checkout had 107 local-only commits); and a vault that
# its secret scan held back is reported on every turn until the note is fixed (D-167); and a new file of a kind the
# project does not keep is named and left alone.
#
#   bash docs/tools/checkpoint_test.sh   # prints "checkpoint tests passed", exit 0
#
# Runs in scratch repositories with a scratch HOME and a bare remote, and a stand-in vault_sync.py; never touches the
# project's repository, its remote, the vault or the real logs.
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
SCRATCH="$(mktemp -d "${TMPDIR:-/tmp}/ampm-checkpoint-test.XXXXXX")"
trap 'rm -rf "$SCRATCH"' EXIT
export HOME="$SCRATCH/home" GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
mkdir -p "$HOME/.local/bin"
# checkpoint.sh puts $HOME/.local/bin first on PATH; this stand-in keeps the real miner from filing the scratch docs
printf '#!/bin/bash\nexit 0\n' > "$HOME/.local/bin/mempalace"; chmod +x "$HOME/.local/bin/mempalace"
FAILURES=0

fail() { echo "FAIL: $*"; FAILURES=$((FAILURES + 1)); }
identity() { git -C "$1" config user.name "Checkpoint Test"; git -C "$1" config user.email "test@example.invalid"; }

setup() {  # name: a bare remote and a clone of it with checkpoint.sh, a stand-in vault_sync.py and one pushed commit
  local d="$SCRATCH/$1"
  git init -q --bare -b main "$d/remote.git"
  git init -q -b main "$d/work"; identity "$d/work"
  mkdir -p "$d/work/docs/tools"
  cp "$REPO/docs/tools/checkpoint.sh" "$d/work/docs/tools/"
  printf 'print("vault: stand-in")\n' > "$d/work/docs/tools/vault_sync.py"
  echo one > "$d/work/a.txt"
  git -C "$d/work" add -A; git -C "$d/work" commit -q -m "chore: start"
  git -C "$d/work" remote add origin "$d/remote.git"; git -C "$d/work" push -q -u origin main
  echo "$d"
}
diverge() {  # dir [file]: the remote gets a commit the work clone lacks (a.txt conflicts with the tests' local edit)
  local file="${2:-b.txt}"
  git clone -q "$1/remote.git" "$1/other"; identity "$1/other"
  echo other >> "$1/other/$file"; git -C "$1/other" add -A; git -C "$1/other" commit -q -m "chore: elsewhere"
  git -C "$1/other" push -q
}
hook() { printf '{}' | bash "$1/work/docs/tools/checkpoint.sh" --hook; }
unpushed() { git -C "$1/work" rev-list --count origin/main..main; }

test_refused_push_is_reported() {  # a real conflict cannot be caught up with, so it is still refused and reported
  local d out; d=$(setup refused); diverge "$d" a.txt
  echo two >> "$d/work/a.txt"; out=$(hook "$d")
  printf '%s' "$out" | python3 -c 'import json,sys; json.loads(sys.stdin.read())' 2>/dev/null \
    || fail "the hook output is not one JSON object: $out"
  printf '%s' "$out" | grep -q "push to origin failed" || fail "a refused push was not reported: $out"
  printf '%s' "$out" | grep -q "vault synced" && fail "a refused push was reported as a plain checkpoint: $out"
  return 0
}

test_unpushed_commits_are_reported_on_a_quiet_turn() {
  local d out; d=$(setup quiet); diverge "$d" a.txt
  echo two >> "$d/work/a.txt"; hook "$d" > /dev/null
  out=$(hook "$d")  # nothing left to commit, but the earlier commit is still not on origin
  printf '%s' "$out" | grep -q "push to origin failed" || fail "unpushed commits went unreported on a quiet turn: '$out'"
  printf '%s' "$out" | grep -q "1 commit" || fail "the report does not count the unpushed commits: '$out'"
}

test_unpushed_commits_are_pushed_once_the_remote_accepts() {
  local d out; d=$(setup retry)
  echo two >> "$d/work/a.txt"; git -C "$d/work" commit -q -am "chore: left unpushed"
  out=$(hook "$d")
  [ "$(unpushed "$d")" = 0 ] || fail "the next checkpoint did not push the commit an earlier turn left unpushed"
  [ -z "$out" ] || fail "a quiet turn whose push went through printed: $out"
}

test_a_branch_behind_its_upstream_catches_up_and_pushes() {
  local d out; d=$(setup behind); diverge "$d"
  echo two >> "$d/work/a.txt"; out=$(hook "$d")
  git -C "$d/work" fetch -q
  [ "$(unpushed "$d")" = 0 ] || fail "a branch only behind its upstream did not catch up and push: $out"
  [ "$(git -C "$d/work" rev-list --count main..origin/main)" = 0 ] || fail "the caught-up branch still lacks the remote's commit"
  [ -f "$d/work/b.txt" ] || fail "the remote's commit is not in the work tree after catching up"
  printf '%s' "$out" | grep -q "push to origin failed" && fail "a healed push was reported as failed: $out"
  [ -z "$(git -C "$d/work" status --porcelain)" ] || fail "catching up left the work tree dirty"
  return 0
}

test_ordinary_checkpoint_is_unchanged() {
  local d out; d=$(setup plain)
  echo two >> "$d/work/a.txt"; out=$(hook "$d")
  printf '%s' "$out" | grep -q '"systemMessage": "AMPM checkpoint: chore: checkpoint .*; vault synced"' \
    || fail "an ordinary checkpoint message changed: $out"
  [ "$(unpushed "$d")" = 0 ] || fail "an ordinary checkpoint was not pushed"
  out=$(hook "$d"); [ -z "$out" ] || fail "a turn with nothing to do printed: $out"
}

test_a_held_back_vault_is_reported() {  # the vault's secret scan refused a note (D-167): the session hears it every turn
  local d out; d=$(setup held)
  printf 'print("vault: blocked, the secret scan flagged 1 value(s); nothing committed or pushed:")\n' \
    > "$d/work/docs/tools/vault_sync.py"
  out=$(hook "$d")
  printf '%s' "$out" | python3 -c 'import json,sys; json.loads(sys.stdin.read())' 2>/dev/null \
    || fail "the hook output is not one JSON object: $out"
  printf '%s' "$out" | grep -q "vault not committed" || fail "a held-back vault was not reported: $out"
  printf '%s' "$out" | grep -q "vault synced" && fail "a held-back vault was reported as synced: $out"
  out=$(hook "$d")  # nothing left to commit in the project, and the vault is still held back
  printf '%s' "$out" | grep -q "vault not committed" || fail "a held-back vault went unreported on a quiet turn: '$out'"
  return 0
}

test_a_new_file_nobody_knows_is_held_back() {
  local d out file; d=$(setup unknown)
  mkdir -p "$d/work/docs/notes" "$d/work/apps/api/prisma/migrations/1_first" "$d/work/apps/web" "$d/work/reference"
  echo note > "$d/work/docs/notes/plan.md"
  echo 'select 1;' > "$d/work/apps/api/prisma/migrations/1_first/migration.sql"
  # A client's document, an export, a dump, a picture, a list outside the folders, and one far too big.
  for file in contract.pdf docs/guests.csv apps/web/dump.sql "docs/notes/Screen shot \"1\".png" reference/list.md; do
    echo private > "$d/work/$file"
  done
  head -c 1000001 /dev/zero > "$d/work/docs/huge.json"
  ln -s /etc/hosts "$d/work/docs/link.md"
  out=$(hook "$d")
  printf '%s' "$out" | python3 -c 'import json,sys; json.loads(sys.stdin.read())' 2>/dev/null \
    || fail "the hook output is not one JSON object: $out"
  printf '%s' "$out" | grep -q "7 new file(s) not committed" || fail "the held-back files were not counted: $out"
  [ "$(git -C "$d/work" show --name-only --format= HEAD | sort | tr '\n' ' ')" \
    = "apps/api/prisma/migrations/1_first/migration.sql docs/notes/plan.md " ] \
    || fail "the checkpoint committed something else: $(git -C "$d/work" show --name-only --format= HEAD)"
  [ "$(unpushed "$d")" = 0 ] || fail "what the project knows was not pushed"
  [ -f "$d/work/contract.pdf" ] || fail "a held-back file was removed"
  out=$(hook "$d"); printf '%s' "$out" | grep -q "7 new file(s)" || fail "held-back files went unreported on a quiet turn: '$out'"

  # Committed by hand, it is the project's: from then on its changes are committed as any other file's are.
  rm -r "$d/work/docs/guests.csv" "$d/work/apps/web" "$d/work/docs/notes/"Screen* "$d/work/reference" \
    "$d/work/docs/huge.json" "$d/work/docs/link.md"
  git -C "$d/work" add contract.pdf; git -C "$d/work" commit -q -m "docs: the contract"
  echo changed >> "$d/work/contract.pdf"; out=$(hook "$d")
  printf '%s' "$out" | grep -q "contract.pdf" || fail "a known file's change was not committed: $out"
  printf '%s' "$out" | grep -q "not committed" && fail "a known file was held back: $out"
  return 0
}

test_a_new_file_nobody_knows_is_held_back
test_refused_push_is_reported
test_unpushed_commits_are_reported_on_a_quiet_turn
test_unpushed_commits_are_pushed_once_the_remote_accepts
test_a_branch_behind_its_upstream_catches_up_and_pushes
test_ordinary_checkpoint_is_unchanged
test_a_held_back_vault_is_reported
[ "$FAILURES" -eq 0 ] && echo "checkpoint tests passed" || echo "checkpoint tests: $FAILURES failure(s)"
[ "$FAILURES" -eq 0 ]
