"""The four things the helper does (D-437), and nothing else. Each looks at everything once more before it touches
anything, whatever the page said when the button was pressed."""

import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import box
import config
import db
import repo
import tools
from run import Failed, follow, output

NEEDS_GB = 8
LONG = 3000


def _script(name, *given, log, problem, timeout=LONG, **env):
    """Runs one of deploy/'s scripts from a copy: a release replaces the tree these scripts are in while they run."""
    with tempfile.TemporaryDirectory(prefix="ampm-deploy-") as copy:
        shutil.copytree(config.TREE / "deploy", Path(copy) / "deploy")
        command = ["bash", f"{copy}/deploy/{name}", *given]
        follow(command, log, timeout=timeout, problem=problem, env={**os.environ, **env})


def _ship(commit, log):
    _script(
        "ship-source.sh",
        commit,
        log=log,
        problem="The new version could not be put on the server. What ran before still runs.",
        AMPM_SHIP_TARGET="production",
        SHIP_SSH="local",
        SHIP_REPO=str(config.MIRROR),
        SHIP_DIR=str(config.TREE),
    )


def _publish(portal, log):
    _script(
        "deploy-web.sh",
        log=log,
        problem="The server has the new version, but the portal could not be replaced. Try once more.",
        AMPM_WEB_TARGET="production",
        WEB_SSH="local",
        WEB_DIST=str(portal),
    )


def _no_wedding():
    """What T-14 asks of every deployment, the one to the phones among them."""
    wedding = db.live_wedding()
    if wedding:
        raise Failed(f"A wedding is live: {wedding}. The update waits until it is over.")


def _allowed(commit, github):
    if not repo.whole(commit) or not repo.is_before(commit, config.BRANCH):
        raise Failed("This version is not on the main branch, so it was not put live.")
    if github.of(commit) != "passed":
        raise Failed("The tests of this version have not passed, so it was not put live.")
    _no_wedding()
    if box.free_disk_gb() < NEEDS_GB:
        raise Failed("The server's disk is too full for an update. Nothing was changed.")


def release(job, step, log, github):
    commit = job["commit"]
    repo.fetch()
    _allowed(commit, github)
    running = box.server_commit()
    if running and running != commit and repo.is_before(commit, running):
        raise Failed("The server runs a newer version than this one already.")
    step("building_portal")
    portal = None if box.portal_commit() == commit else tools.build_portal(commit, log)
    if running != commit:
        step("updating_server")
        _ship(commit, log)
        problem = "The new version did not start as it should. The one before it runs; the last lines say what happened."
        # Run where it stands: it is the new version's own, and builds from the tree it is in.
        follow(["bash", config.TREE / "deploy/redeploy-prod.sh"], log, timeout=LONG, problem=problem)
    if portal:
        step("publishing_portal")
        _publish(portal, log)


def roll_back(job, step, log, _github):
    commit = job["commit"]
    if box.previous_commit() != commit:
        raise Failed("The server no longer holds that version. Look at the page again.")
    was = box.portal_commit()
    step("updating_server")
    problem = "The version before did not start. What ran until now still runs."
    follow(["bash", config.TREE / "deploy/roll-back-prod.sh", commit[:12]], log, timeout=LONG, problem=problem)
    step("publishing_portal")
    # The kept portal is the one the newest update of the portal replaced. Where that update never came to the portal, what is
    # there belongs to the version gone back to, and the kept one is older still.
    is_newer = was is None or (not repo.is_before(was, commit) and box.kept_portal_commit() != was)
    if box.has_kept_portal() and is_newer:
        problem = "The server is back on the version before, but the portal is not. Try the portal by hand."
        back = ["bash", config.TREE / "deploy/roll-back-prod.sh", "--portal"]
        follow(back, log, timeout=LONG, problem=problem)
    else:
        log.add("The portal is not newer than that version, or no earlier one was kept, so it stays as it is.")
    # The source goes back as well, or the next deploy by hand would bring back what was just taken off (production-setup.md,
    # "Rolling back a release by hand", step 6). Not to a version from before this helper: nobody would listen any more.
    if repo.holds(commit, "deploy/update_helper/__main__.py"):
        _ship(commit, log)
    else:
        log.add("That version is from before the Developer page, so the server keeps the newer source beside it.")


def _own_expo_token():
    """The one this server keeps for updates alone, which the API never has; None where there is none."""
    if not config.UPDATES_ENV.is_file():
        return None
    for line in config.UPDATES_ENV.read_text(encoding="utf-8").splitlines():
        name, _, value = line.partition("=")
        if name == "EXPO_UPDATES_TOKEN" and value:
            return value
    return None


def _expo_token(log):
    own = _own_expo_token()
    if own:
        log.hide(own)
        return own
    api = db.container("api")
    problem = "The key of Expo could not be read. Paste it again, under Keys."
    if not api:
        raise Failed("The server's API does not run, so the key of Expo could not be read.")
    try:
        token = output(["docker", "exec", api, "node", "dist/expo-token.js"], timeout=60)
    except subprocess.SubprocessError as error:
        raise Failed(problem) from error
    if not token:
        raise Failed(problem)
    log.hide(token)
    return token


def _to_phones(job, step, log, *, script, given, problem):
    repo.fetch()
    if job["commit"] != box.server_commit():
        raise Failed("The server runs another version by now. Look at the page again.")
    _no_wedding()
    token = _expo_token(log)
    step("preparing_app")
    tools.prepare_app(job["commit"], log)
    step("sending_app")
    tools.send_app(script, given, token, log, problem=problem)


def app_update(job, step, log, _github):
    problem = "The phones did not get this update. The last lines say why; often it needs a new app instead."
    _to_phones(job, step, log, script="send-update.mjs", given=["preview", job["message"]], problem=problem)


def app_build(job, step, log, _github):
    problem = "Expo did not start making the new app. The last lines say why."
    _to_phones(job, step, log, script="send-build.mjs", given=[job["platform"]], problem=problem)


KINDS = {"release": release, "roll_back": roll_back, "app_update": app_update, "app_build": app_build}
