"""What GitHub says that git doesn't: how a version's tests went, and which pull requests are open. The repository is public,
so no key is needed. Without one, a server may ask 60 times an hour and no more, so everything here is asked sparingly."""

import json
import re
import urllib.request
from datetime import datetime
from http.client import HTTPException

import config
import repo

TESTS_MAX = 60
PULLS_MAX = 20


class GitHub:
    TESTS_AGAIN = 120
    PULLS_AGAIN = 600

    def __init__(self, clock, fetch_json=None):
        self._clock = clock
        self._fetch = fetch_json or _ask
        self._runs = {}
        self._tests = {}
        self._pulls = (None, None)

    def of(self, commit):
        """How the version's tests went: passed, failed, running, or unknown when GitHub doesn't say."""
        return self._read(commit)[0]

    def tests(self, commit):
        """Each test of the version by its name, as `gitHubTest` has it."""
        return self._read(commit)[1]

    def pulls(self):
        """The pull requests that are open, the newest first; None when GitHub doesn't say."""
        known, asked_at = self._pulls
        if asked_at is not None and self._clock() - asked_at < self.PULLS_AGAIN:
            return known
        given = self._get(f"/pulls?state=open&sort=created&direction=desc&per_page={PULLS_MAX}")
        try:
            known = None if given is None else [_pull(one) for one in given]
        except (KeyError, TypeError, ValueError):
            known = None
        self._pulls = (known, self._clock())
        return known

    def _read(self, commit):
        known, asked_at = self._tests.get(commit, (None, None))
        is_final = known is not None and known[0] in ("passed", "failed")
        if is_final or (asked_at is not None and self._clock() - asked_at < self.TESTS_AGAIN):
            return known
        known = self._ask_tests(commit)
        self._tests = {commit: (known, self._clock())}
        return known

    def _ask_tests(self, commit):
        try:
            run = self._runs.get(commit) or self._ask_run(commit)
            if run is None:
                return "running", []
            jobs = self._get(f"/actions/runs/{run}/jobs?per_page=100")["jobs"]
            tests = [_test(job) for job in jobs][:TESTS_MAX]
        except (KeyError, TypeError, ValueError):
            return "unknown", []
        verdict = next((job for job in jobs if job["name"] == config.VERDICT), None)
        # The verdict comes last: without one, some of them still run.
        state = _state(verdict) if verdict else "running"
        return state if state in ("passed", "running") else "failed", tests

    def _ask_run(self, commit):
        """The run of the tests on this version, once it was merged; None while GitHub hasn't begun."""
        asked = f"/actions/workflows/{config.TESTS}/runs?event=push&branch={config.BRANCH}&head_sha={commit}&per_page=1"
        runs = self._get(asked)["workflow_runs"]
        if not runs:
            return None
        self._runs = {commit: int(runs[0]["id"])}
        return self._runs[commit]

    def _get(self, path):
        try:
            return self._fetch(f"{config.GITHUB_API}{path}")
        except (OSError, ValueError, HTTPException):
            return None


def _state(job):
    if job.get("status") != "completed":
        return "running"
    return {"success": "passed", "skipped": "skipped"}.get(job.get("conclusion"), "failed")


def _test(job):
    return {
        "name": _words(job["name"]),
        "state": _state(job),
        "seconds": _seconds(job.get("started_at"), job.get("completed_at")),
        "url": f"https://github.com/{config.PROJECT}/actions/runs/{int(job['run_id'])}/job/{int(job['id'])}",
    }


def _pull(one):
    opened = datetime.fromisoformat(one["created_at"]).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    return {"number": int(one["number"]), "title": repo.plain(_words(one["title"])), "openedAt": opened}


def _seconds(started, ended):
    if not started or not ended:
        return None
    return max(0, round((datetime.fromisoformat(ended) - datetime.fromisoformat(started)).total_seconds()))


def _words(text):
    """Somebody else's words, without what the database can't hold: anybody may open a pull request and name it."""
    return re.sub(r"[\x00-\x1f\ud800-\udfff]+", " ", text).strip()[:200]


def _ask(url):
    asked = urllib.request.Request(url, headers={"accept": "application/vnd.github+json", "user-agent": "update-helper"})
    with urllib.request.urlopen(asked, timeout=15) as answer:
        return json.load(answer)
