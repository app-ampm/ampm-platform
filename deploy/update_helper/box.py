"""What this server runs and holds."""

import shutil

import config
import repo
from run import output

APP_IMAGE = "ampm-prod-app"


def _first_line(path):
    try:
        return path.read_text(encoding="utf8").strip()
    except OSError:
        return None


def server_commit():
    """The version the server runs: the image that last passed its health check (deploy/redeploy-prod.sh)."""
    image = _first_line(config.STATE / "app-image") or ""
    return repo.whole(image.partition(":")[2])


def portal_commit():
    return repo.whole(_first_line(config.PORTAL / ".deployed-commit"))


def kept_portal_commit():
    return repo.whole(_first_line(config.STATE / "portal-before" / ".deployed-commit"))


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


def free_disk_gb():
    return shutil.disk_usage("/").free // 2**30
