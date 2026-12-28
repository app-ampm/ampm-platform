"""The helper's own copy of the repository: a bare one, which nothing but git on this server ever writes."""

import json
import re
import subprocess
from datetime import datetime, timezone
from functools import lru_cache

import config
from run import Failed, output

WAITING_MAX = 30
CHANGES_MAX = 100
MIGRATIONS = "apps/api/prisma/migrations"
FORMAT = "%H%x09%cI%x09%s"
PLAIN = ["--no-show-signature"]
SHOW = [f"--format={FORMAT}", *PLAIN]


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
    config.FETCHED.touch()


def moment(seconds):
    """A time as the page reads it."""
    return datetime.fromtimestamp(seconds, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def fetched_at():
    """When GitHub last gave its main, or None. A file keeps it, as the helper starts anew every ten minutes."""
    return moment(config.FETCHED.stat().st_mtime) if config.FETCHED.exists() else None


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


def _pull(subject):
    """The pull request a change came with: GitHub ends the first line with its number."""
    number = re.search(r"\(#(\d{1,9})\)$", subject)
    return int(number[1]) if number else None


def _info(line):
    commit, at, subject = line.split("\t", 2)
    return {
        "commit": commit,
        "subject": plain(subject),
        "committedAt": moment(datetime.fromisoformat(at).timestamp()),
        "pull": _pull(subject),
    }


def info(commit):
    known = whole(commit)
    return _info(git("log", "-1", *SHOW, known, "--")) if known else None


def between(old, new):
    """The changes that `new` has and `old` doesn't, the newest first, and how many there are."""
    span = f"{old}..{new}"
    lines = git("log", "--first-parent", f"--max-count={WAITING_MAX}", *SHOW, span, "--").splitlines()
    return [_info(line) for line in lines], int(git("rev-list", "--count", "--first-parent", span, "--"))


def database_changes(old, new):
    """How many changes to the database `new` brings that `old` doesn't have; None when either is not known."""
    if not old or not new:
        return None
    added = git("diff", "--name-only", "--diff-filter=A", old, new, "--", MIGRATIONS)
    return sum(path.endswith("/migration.sql") for path in added.splitlines())


# What the apps on phones are made of, and what of that is the app itself rather than its screens (docs in
# apps/mobile/README.md, "Over-the-air updates").
_ON_PHONES = ("apps/mobile/src/", "apps/mobile/assets/", "packages/")
_NOT_ON_PHONES = re.compile(r"\.(test|spec|stories|fixtures|test-utils)\.[a-z]+$|\.md$|^packages/(config|web-forms)/")
# Its settings, and the pictures they name: the icons and the first screen.
_THE_APP_ITSELF = re.compile(r"^apps/mobile/(app\.config\.ts|app\.json|assets/images/.*(icon|splash).*)$")
_PACKAGES = re.compile(r"^(apps/mobile|packages/(?!config/|web-forms/)[^/]+)/package\.json$")


def _packages(commit, path):
    """What a part of the app is built with in a version, or None when it has no such list."""
    try:
        return json.loads(git("show", f"{commit}:{path}")).get("dependencies")
    except (subprocess.CalledProcessError, ValueError):
        return None


def _is_the_app_itself(commit, path):
    if _THE_APP_ITSELF.search(path):
        return True
    return bool(_PACKAGES.search(path)) and _packages(commit, path) != _packages(f"{commit}^", path)


def _phones(commit, paths):
    """What a change means for the apps on phones. Expo alone knows for certain whether an update is enough: here a change of
    the app's own settings, pictures or packages counts as one that may need a new app."""
    if any(_is_the_app_itself(commit, path) for path in paths):
        return "new_app"
    is_on_phones = any(path.startswith(_ON_PHONES) and not _NOT_ON_PHONES.search(path) for path in paths)
    return "update" if is_on_phones else "nothing"


@lru_cache(maxsize=1)
def changes(latest):
    """The way through main, the newest first, each with what it means for the phones. A version never changes, so its way is
    read once."""
    mark = "\x01"
    asked = ["--first-parent", "--name-only", f"--max-count={CHANGES_MAX}", f"--format={mark}{FORMAT}", *PLAIN]
    given = git("log", *asked, latest, "--")
    found = []
    for block in given.split(mark)[1:]:
        line, *paths = block.splitlines()
        known = _info(line)
        found.append({**known, "phones": _phones(known["commit"], [path for path in paths if path])})
    return found
