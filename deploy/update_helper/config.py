"""Where things are on the server. Every path can be set by the environment, which the tests do."""

import os
import shlex
from pathlib import Path

VHOST = Path(os.environ.get("AMPM_VHOST", "/var/www/vhosts/app.ampmverse.com"))
STATE = Path(os.environ.get("AMPM_PROD_STATE", VHOST / "ampm-prod-state"))
TREE = Path(os.environ.get("AMPM_PROD_TREE", VHOST / "ampm-prod"))
PORTAL = Path(os.environ.get("AMPM_PORTAL", VHOST / "httpdocs"))
SECRETS = Path(os.environ.get("AMPM_PROD_SECRETS", VHOST / "ampm-prod-secrets"))
HOME = Path(os.environ.get("AMPM_HELPER_HOME", VHOST / "ampm-update-helper"))

# Expo's token for updates, where it is kept apart from the API's (prod-secrets.sh set updates EXPO_UPDATES_TOKEN).
UPDATES_ENV = SECRETS / "updates.env"

MIRROR = HOME / "mirror.git"
WORK = HOME / "work"
FETCHED = HOME / "fetched"

PROJECT = "app-ampm/ampm-platform"
REPOSITORY = os.environ.get("AMPM_REPOSITORY", f"https://github.com/{PROJECT}.git")
GITHUB_API = f"https://api.github.com/repos/{PROJECT}"
# The workflow with the tests, and the one of its jobs that says how all of them went.
TESTS = "ci.yml"
VERDICT = "ci-ok"
BRANCH = "main"

TOOLS_IMAGE = "ampm-prod-tools:current"

# The two containers of the production stack that the helper speaks to, found by their labels.
COMPOSE_PROJECT = "ampm"

# How psql is reached: in the database's own container unless a test says otherwise.
PSQL = shlex.split(os.environ.get("AMPM_HELPER_PSQL", ""))
