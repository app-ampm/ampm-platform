"""Where things are on the server. Every path can be set by the environment, which the tests do."""

import os
import shlex
from pathlib import Path

VHOST = Path(os.environ.get("AMPM_VHOST", "/var/www/vhosts/app.ampmverse.com"))
STATE = Path(os.environ.get("AMPM_PROD_STATE", VHOST / "ampm-prod-state"))
TREE = Path(os.environ.get("AMPM_PROD_TREE", VHOST / "ampm-prod"))
PORTAL = Path(os.environ.get("AMPM_PORTAL", VHOST / "httpdocs"))
HOME = Path(os.environ.get("AMPM_HELPER_HOME", VHOST / "ampm-update-helper"))

MIRROR = HOME / "mirror.git"
WORK = HOME / "work"

REPOSITORY = os.environ.get("AMPM_REPOSITORY", "https://github.com/app-ampm/ampm-platform.git")
CHECKS_URL = "https://api.github.com/repos/app-ampm/ampm-platform/commits/{commit}/check-runs?check_name=ci-ok"
BRANCH = "main"

TOOLS_IMAGE = "ampm-prod-tools:current"

# The two containers of the production stack that the helper speaks to, found by their labels.
COMPOSE_PROJECT = "ampm"

# How psql is reached: in the database's own container unless a test says otherwise.
PSQL = shlex.split(os.environ.get("AMPM_HELPER_PSQL", ""))
