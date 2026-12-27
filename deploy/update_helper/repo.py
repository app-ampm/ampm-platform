"""The helper's own copy of the repository: a bare one, which nothing but git on this server ever writes."""

import json
import re
import subprocess
import urllib.request
from datetime import datetime, timezone

import config
from run import Failed, output

WAITING_MAX = 30
SHOW = ["--format=%H%x09%cI%x09%s", "--no-show-signature"]


def git(*command, timeout=60):
    return output(["git", "--git-dir", config.MIRROR, *command], timeout=timeout)


def fetch():
    """The latest main; a copy is made the first time."""
    try:
        _fetch()
    except subprocess.SubprocessError as error:
        raise Failed("GitHub doesn't answer just now. Nothing was changed. Try again in a few minutes.") from error


def _fetch():
    if not config.MIRROR.exists():
        config.HOME.mkdir(parents=True, exist_ok=True)
        clone = ["git", "clone", "--quiet", "--bare", "--single-branch", "--branch", config.BRANCH]
        output([*clone, config.REPOSITORY, config.MIRROR], timeout=1200)
    git("fetch", "--quiet", "origin", f"+refs/heads/{config.BRANCH}:refs/heads/{config.BRANCH}", timeout=300)


def whole(commit):
    """A commit's whole name, or None when this repository doesn't have it."""
    if not commit or not re.fullmatch(r"[0-9a-f]{7,40}", commit):
        return None
    try:
        return git("rev-parse", "--verify", "--quiet", f"{commit}^{{commit}}")
    except subprocess.CalledProcessError:
        return None


def is_before(earlier, later):
    """Whether `earlier` is part of `later`; a version is part of itself."""
    try:
        git("merge-base", "--is-ancestor", earlier, later)
        return True
    except subprocess.CalledProcessError:
        return False


def holds(commit, path):
    """Whether a version has this file."""
    try:
        git("cat-file", "-e", f"{commit}:{path}")
        return True
    except subprocess.CalledProcessError:
        return False


def plain(subject):
    """A commit's first line as the page says it: `feat(hotels): show a map (D-1) (#12)` is "Show a map"."""
    words = re.sub(r"^[a-z]+(\([^)]*\))?!?:\s*", "", subject)
    words = re.sub(r"(\s*\((#\d+|D-\d[^)]*)\))+$", "", words).strip() or subject
    return (words[:1].upper() + words[1:])[:300]


def _info(line):
    commit, at, subject = line.split("\t", 2)
    committed = datetime.fromisoformat(at).astimezone(timezone.utc)
    return {
        "commit": commit,
        "subject": plain(subject),
        "committedAt": committed.strftime("%Y-%m-%dT%H:%M:%S.000Z"),
    }


def info(commit):
    known = whole(commit)
    return _info(git("log", "-1", *SHOW, known, "--")) if known else None


def between(old, new):
    """The changes that `new` has and `old` doesn't, the newest first, and how many there are."""
    span = f"{old}..{new}"
    lines = git("log", "--first-parent", f"--max-count={WAITING_MAX}", *SHOW, span, "--").splitlines()
    return [_info(line) for line in lines], int(git("rev-list", "--count", "--first-parent", span, "--"))


class Checks:
    """What GitHub says of a version's tests. It is asked sparingly: anybody may ask it 60 times an hour, and no more."""

    ASK_AGAIN = 120

    def __init__(self, clock, fetch_json=None):
        self._clock = clock
        self._fetch = fetch_json or _github
        self._known = {}

    def of(self, commit):
        answer, asked_at = self._known.get(commit, (None, None))
        is_final = answer in ("passed", "failed")
        if is_final or (asked_at is not None and self._clock() - asked_at < self.ASK_AGAIN):
            return answer
        answer = self._ask(commit)
        self._known = {commit: (answer, self._clock())}
        return answer

    def _ask(self, commit):
        try:
            runs = self._fetch(config.CHECKS_URL.format(commit=commit))["check_runs"]
        except (OSError, ValueError, KeyError, TypeError):
            return "unknown"
        # Tests that were run again count by their last run.
        runs = sorted(runs, key=lambda run: run.get("started_at") or "")
        if not runs or runs[-1].get("status") != "completed":
            return "running"
        return "passed" if runs[-1].get("conclusion") == "success" else "failed"


def _github(url):
    asked = urllib.request.Request(url, headers={"accept": "application/vnd.github+json", "user-agent": "update-helper"})
    with urllib.request.urlopen(asked, timeout=15) as answer:
        return json.load(answer)
