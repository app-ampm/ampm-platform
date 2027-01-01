"""Builds the portal and the app in a container of their own, so that nothing a package brings along runs on the server
itself. It sees the repository read-only and one working directory, and the key of Expo only where it has to send."""

import os
import shutil

import config
from run import Failed, follow, quietly

NAME = "ampm-update-tools"
SOURCE = "/work/source"
# The photographs, which git leaves out: the server has them from the last ship (deploy/ship-source.sh, D-482).
PHOTOGRAPHS = ("packages/ui/assets/photos", "apps/web/assets/app")
RUN_AS = f"{os.getuid()}:{os.getgid()}"

PREPARE = f"""
set -euo pipefail
git clone --quiet --shared --branch main /mirror {SOURCE}
cd {SOURCE}
git checkout --quiet --detach "$1"
cp -R /work/photographs/. .
pnpm config set store-dir /work/store
pnpm install --frozen-lockfile
"""
PORTAL = PREPARE + "AMPM_WEB_TARGET=production bash deploy/export-portal.sh /work/portal\n"
APP = PREPARE + "pnpm turbo run build --filter='mobile^...'\nnode apps/mobile/scripts/eas-cli.mjs --version\n"


def start_clean():
    """Leaves the package store of the last time, brings the photographs, and leaves nothing else."""
    quietly(["docker", "rm", "-f", NAME])
    for name in ("source", "portal", "home", "photographs"):
        shutil.rmtree(config.WORK / name, ignore_errors=True)
    for name in ("store", "home", "photographs"):
        (config.WORK / name).mkdir(parents=True, exist_ok=True)
    for folder in PHOTOGRAPHS:
        for photograph in (config.TREE / folder).glob("*.jpg"):
            kept = config.WORK / "photographs" / folder / photograph.name
            kept.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(photograph, kept)


def _image(log):
    dockerfile = config.TREE / "infra/docker/tools.Dockerfile"
    # The Dockerfile alone is the context: it copies nothing.
    command = ["docker", "build", "--quiet", "--tag", config.TOOLS_IMAGE, "--file", dockerfile]
    follow([*command, "--build-arg", f"RUN_AS={RUN_AS}", dockerfile.parent], log, timeout=900, problem="The tools for building could not be made ready.")


def _container(words, log, *, timeout, problem, secrets=None):
    env = {**os.environ, **(secrets or {})}
    limits = ["--memory", "4g", "--cpus", "2", "--pids-limit", "2048"]
    locked = ["--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--user", RUN_AS]
    seen = ["--volume", f"{config.MIRROR}:/mirror:ro", "--volume", f"{config.WORK}:/work"]
    # A secret is named here and never written out: Docker reads its value from this process.
    named = ["--env", "HOME=/work/home", "--env", "CI=true"] + [x for name in (secrets or {}) for x in ("--env", name)]
    command = ["docker", "run", "--rm", "--init", "--name", NAME, *limits, *locked, *seen, *named, "--workdir", "/work"]
    try:
        follow([*command, config.TOOLS_IMAGE, *words], log, timeout=timeout, problem=problem, env=env)
    except Failed:
        quietly(["docker", "rm", "-f", NAME])
        raise


def build_portal(commit, log):
    """Exports the portal of a version; answers where it is."""
    start_clean()
    _image(log)
    problem = "The portal of this version could not be built. Nothing was changed."
    _container(["bash", "-c", PORTAL, "bash", commit], log, timeout=2400, problem=problem)
    portal = config.WORK / "portal"
    if not (portal / "index.html").is_file():
        raise Failed(problem)
    return portal


def prepare_app(commit, log):
    start_clean()
    _image(log)
    problem = "The app of this version could not be made ready. Nothing was sent."
    _container(["bash", "-c", APP, "bash", commit], log, timeout=2400, problem=problem)


def send_app(script, given, token, log, *, problem):
    """Runs one of the app's own scripts with the key of Expo."""
    command = ["env", "--chdir", SOURCE, "node", f"apps/mobile/scripts/{script}", *given]
    _container(command, log, timeout=2400, problem=problem, secrets={"EXPO_TOKEN": token})
