"""What this server runs and holds."""

import json
import shutil
import subprocess
from datetime import datetime

import config
import repo
from run import output

APP_IMAGE = "ampm-prod-app"


def _first_text(path):
    try:
        return path.read_text(encoding="utf8").strip()
    except OSError:
        return None


def server_commit():
    """The version the server runs: the image that last passed its health check (deploy/redeploy-prod.sh)."""
    image = _first_text(config.STATE / "app-image") or ""
    return repo.whole(image.partition(":")[2])


def portal_commit():
    return repo.whole(_first_text(config.PORTAL / ".deployed-commit"))


def kept_portal_commit():
    return repo.whole(_first_text(config.STATE / "portal-before" / ".deployed-commit"))


def has_kept_portal():
    return (config.STATE / "portal-before" / "index.html").is_file()


def previous_commit():
    """The newest version this server still holds from before the one that runs."""
    running = server_commit()
    if not running:
        return None
    tags = output(["docker", "image", "ls", APP_IMAGE, "--format", "{{.Tag}}"]).splitlines()
    earlier = {repo.whole(tag) for tag in tags} - {None, running}
    earlier = [commit for commit in earlier if repo.is_before(commit, running)]
    return max(earlier, key=lambda one: int(repo.git("rev-list", "--count", one)), default=None)


RELEASES_MAX = 20


def _releases():
    """The versions that began to run here, the newest first: when, which, and whether that was a release or going back.
    deploy/note-release.sh keeps the list, a line each."""
    lines = (_first_text(config.STATE / "releases") or "").splitlines()
    kept = [line.split("\t") for line in lines if line.count("\t") == 2]
    return [(at, repo.whole(commit), kind) for at, commit, kind in reversed(kept) if kind in ("release", "back")]


def releases():
    named = [{"version": repo.info(commit), "kind": kind, "at": at} for at, commit, kind in _releases()[:RELEASES_MAX]]
    return [one for one in named if one["version"]]


DOWN = {"version": None, "state": "down", "since": None}


def _moment(docker_time):
    return repo.moment(datetime.fromisoformat(docker_time).timestamp())


def _containers():
    """What Docker knows of each program of the stack that runs, by its name there."""
    ours = ["--filter", f"label=com.docker.compose.project={config.COMPOSE_PROJECT}"]
    ids = output(["docker", "ps", "-q", *ours, "--filter", "label=com.docker.compose.oneoff=False"]).split()
    found = json.loads(output(["docker", "inspect", *ids])) if ids else []
    return {one["Config"]["Labels"]["com.docker.compose.service"]: one for one in found}


def _program(container, version_of):
    if container is None:
        return DOWN
    state = container["State"]
    health = (state.get("Health") or {}).get("Status")
    version = repo.info(version_of(container))
    if state.get("Status") != "running" or health == "unhealthy":
        return {**DOWN, "version": version}
    is_starting = health == "starting"
    return {"version": version, "state": "starting" if is_starting else "running", "since": _moment(state["StartedAt"])}


def _server_version(container):
    """The API and the worker are one image, named after its version."""
    name, _, tag = container["Config"]["Image"].partition(":")
    return repo.whole(tag) if name == APP_IMAGE else None


def _website_version(container):
    """The website's image has no version in its name: deploy/note-release.sh writes it down once a release is in. A
    website that was made after that is of a release that broke off, and nobody knows which."""
    noted = config.STATE / "website"
    commit = repo.whole(_first_text(noted))
    is_of_it = commit and datetime.fromisoformat(container["Created"]).timestamp() <= noted.stat().st_mtime
    return commit if is_of_it else None


def _portal():
    """The portal is files, not a program. One without a stamp was made from a changed checkout: it is there all the same."""
    if not (config.PORTAL / "index.html").is_file():
        return DOWN
    stamp = config.PORTAL / ".deployed-commit"
    # When it came to stand here; its other time is when it was made, also for one that was put back.
    since = repo.moment(stamp.stat().st_ctime) if stamp.exists() else None
    return {"version": repo.info(portal_commit()), "state": "running", "since": since}


def parts():
    """The four things a release replaces, as they run now. None while Docker doesn't answer: nobody knows then."""
    try:
        run = _containers()
        return [
            {"part": "server", **_program(run.get("api"), _server_version)},
            {"part": "worker", **_program(run.get("worker"), _server_version)},
            {"part": "website", **_program(run.get("web"), _website_version)},
            {"part": "portal", **_portal()},
        ]
    except (subprocess.SubprocessError, ValueError, KeyError):
        return []


def free_disk_gb():
    return shutil.disk_usage("/").free // 2**30
