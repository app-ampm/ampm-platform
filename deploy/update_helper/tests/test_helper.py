"""Tests of the server's update helper against a scratch repository and stand-ins for what it drives.

    python3 -B -m unittest discover -s deploy/update_helper/tests
"""

import contextlib
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

import box  # noqa: E402
import config  # noqa: E402
import db  # noqa: E402
import jobs  # noqa: E402
import repo  # noqa: E402
import report  # noqa: E402
import tools  # noqa: E402
from run import Failed, Log, follow  # noqa: E402


class Scratch(unittest.TestCase):
    """A repository with four versions on main and one beside it, and a server that has some of them."""

    def setUp(self):
        self.enterContext(contextlib.chdir(HERE))
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.origin = root / "origin"
        env = {
            **{key: value for key, value in os.environ.items() if not key.startswith("GIT_")},
            **{f"GIT_{who}_{what}": "synthetic@example.invalid" for who in ("AUTHOR", "COMMITTER") for what in ("NAME", "EMAIL")},
            "GIT_CONFIG_GLOBAL": os.devnull,
        }

        def git(*words, day=1):
            dated = {f"GIT_{who}_DATE": f"2027-01-0{day}T05:30:00+05:30" for who in ("AUTHOR", "COMMITTER")}
            command = ["git", "-C", str(self.origin), *words]
            return subprocess.run(command, env={**env, **dated}, check=True, capture_output=True, text=True).stdout.strip()

        self.origin.mkdir()
        git("init", "--quiet", "--initial-branch=main")
        subjects = ["chore: begin", "feat(hotels): show a map (D-1) (#12)", "fix: a date (#13)", "Words of their own"]
        self.commits = []
        for day, subject in enumerate(subjects, start=1):
            git("commit", "--quiet", "--allow-empty", "-m", subject, day=day)
            self.commits.append(git("rev-parse", "HEAD"))
        git("checkout", "--quiet", "-b", "aside")
        git("commit", "--quiet", "--allow-empty", "-m", "feat: not merged", day=5)
        self.aside = git("rev-parse", "HEAD")
        git("checkout", "--quiet", "main")

        for name, value in {
            # By its address, not by its path: a copy by path would bring along what is not on main.
            "REPOSITORY": self.origin.as_uri(),
            "HOME": root / "helper",
            "MIRROR": root / "helper/mirror.git",
            "WORK": root / "helper/work",
            "STATE": root / "state",
            "PORTAL": root / "httpdocs",
            "TREE": root / "tree",
        }.items():
            self.enterContext(mock.patch.object(config, name, value))
        for directory in (config.STATE / "portal-before", config.PORTAL, config.TREE):
            directory.mkdir(parents=True)
        repo.fetch()

    def runs(self, server, portal, kept=()):
        (config.STATE / "app-image").write_text(f"ampm-prod-app:{server[:12]}\n", encoding="utf8")
        (config.PORTAL / ".deployed-commit").write_text(f"{portal}\n", encoding="utf8")
        tags = "\n".join(commit[:12] for commit in kept)
        self.enterContext(mock.patch.object(box, "output", return_value=tags))


class Versions(Scratch):
    def test_a_change_is_named_in_plain_words(self):
        self.assertEqual(repo.info(self.commits[1])["subject"], "Show a map")
        self.assertEqual(repo.info(self.commits[3])["subject"], "Words of their own")
        self.assertEqual(repo.info(self.commits[1])["committedAt"], "2027-01-02T00:00:00.000Z")
        self.assertEqual(repo.plain("fix(core)!: keep: this"), "Keep: this")

    def test_what_is_not_there_is_none(self):
        for odd in (None, "", "main", "--all", "a" * 40, self.aside):
            self.assertIsNone(repo.info(odd), odd)

    def test_a_new_version_comes_with_the_next_fetch(self):
        latest = repo.whole(repo.git("rev-parse", "main"))
        self.assertEqual(latest, self.commits[-1])
        waiting, count = repo.between(self.commits[1], latest)
        self.assertEqual([one["commit"] for one in waiting], [self.commits[3], self.commits[2]])
        self.assertEqual(count, 2)

    def test_a_github_that_does_not_answer_is_said_in_words(self):
        repo.git("config", "remote.origin.url", (config.HOME / "gone").as_uri())
        with self.assertRaisesRegex(Failed, "GitHub doesn't answer"):
            repo.fetch()
        self.assertEqual(repo.whole("main"), None)
        self.assertEqual(repo.info(self.commits[-1])["commit"], self.commits[-1])

    def test_the_version_to_go_back_to_is_from_before_the_one_that_runs(self):
        first, second, third, fourth = self.commits
        self.runs(third, third, kept=[fourth, third, first, second])
        self.assertEqual(box.previous_commit(), second)
        self.runs(first, first, kept=[fourth, first])
        self.assertIsNone(box.previous_commit())


class Reports(Scratch):
    def test_the_report_is_the_one_the_page_reads(self):
        first, second, third, _ = self.commits
        self.runs(third, second, kept=[third, first])
        with mock.patch.object(db, "live_wedding", return_value=None), mock.patch.object(box, "free_disk_gb", return_value=35):
            made = report.make(mock.Mock(of=lambda _commit: "passed"))
        self.assertEqual([one["subject"] for one in made["waiting"]], ["Words of their own"])
        self.assertEqual(made["previous"]["commit"], first)
        # The same file is held against the page's own contract: apps/api/src/modules/developer/update-helper.contract.spec.ts
        sample = json.loads((HERE / "report.sample.json").read_text(encoding="utf8"))
        self.assertEqual(made.keys(), sample.keys())
        for name in ("server", "portal", "previous", "latest"):
            self.assertEqual(made[name].keys(), sample[name].keys())

    def test_what_could_not_be_found_out_is_said_so(self):
        self.enterContext(mock.patch.object(box, "output", return_value=""))
        with mock.patch.object(db, "live_wedding", return_value=None):
            made = report.make(mock.Mock(of=lambda _commit: "unknown"))
        for name in ("server", "portal", "previous", "waitingCount"):
            self.assertIsNone(made[name], name)
        self.assertEqual(made["latest"]["commit"], self.commits[-1])


class GitHub(unittest.TestCase):
    def said(self, *runs):
        return repo.Checks(lambda: 0, lambda _url: {"check_runs": list(runs)}).of("a" * 40)

    def test_only_a_finished_good_run_has_passed(self):
        done = {"status": "completed", "started_at": "1"}
        self.assertEqual(self.said({**done, "conclusion": "success"}), "passed")
        for conclusion in ("failure", "cancelled", "skipped", None):
            self.assertEqual(self.said({**done, "conclusion": conclusion}), "failed")
        self.assertEqual(self.said({"status": "in_progress"}), "running")
        self.assertEqual(self.said(), "running")
        again = {"status": "completed", "started_at": "2", "conclusion": "success"}
        self.assertEqual(self.said(again, {**done, "conclusion": "failure"}), "passed")

    def test_no_answer_is_not_a_no_and_is_asked_again_only_after_a_while(self):
        now, asked = [0], []

        def fetch(url):
            asked.append(url)
            raise OSError("offline")

        checks = repo.Checks(lambda: now[0], fetch)
        self.assertEqual([checks.of("a" * 40), checks.of("a" * 40)], ["unknown", "unknown"])
        self.assertEqual(len(asked), 1)
        now[0] = repo.Checks.ASK_AGAIN
        checks.of("a" * 40)
        self.assertEqual(len(asked), 2)


class Jobs(Scratch):
    """Which commands a job comes down to, in which order, and what stops it before the first of them."""

    def setUp(self):
        super().setUp()
        self.first, self.second, self.third, self.latest = self.commits
        self.runs(self.third, self.third, kept=[self.third, self.second])
        self.did, self.steps, self.log = [], [], Log()
        portal = config.WORK / "portal"

        def script(name, *given, log, problem, timeout=0, **env):
            self.did.append((name, *given, env.get("SHIP_SSH") or env.get("WEB_SSH")))

        def run(command, _log, **_):
            self.did.append((Path(command[1]).name, *command[2:]))

        for target, name, stand_in in [
            (jobs, "_script", script),
            (jobs, "follow", run),
            (db, "live_wedding", lambda: None),
            (db, "container", lambda _service: "api-1"),
            (box, "free_disk_gb", lambda: 30),
            (tools, "build_portal", lambda commit, _log: self.did.append(("build", commit)) or portal),
            (tools, "prepare_app", lambda commit, _log: self.did.append(("prepare", commit))),
            (tools, "send_app", lambda script, given, token, _log, problem: self.did.append((script, *given, token))),
            (jobs, "output", lambda _command, timeout: "synthetic-token"),
        ]:
            self.enterContext(mock.patch.object(target, name, stand_in))

    def do(self, kind, commit, *, checks="passed", **more):
        job = {"id": "1", "kind": kind, "commit": commit, "message": None, "platform": None, **more}
        jobs.KINDS[kind](job, self.steps.append, self.log, mock.Mock(of=lambda _commit: checks))

    def refused(self, words, kind, commit, **more):
        with self.assertRaisesRegex(Failed, words):
            self.do(kind, commit, **more)
        self.assertEqual(self.did, [])

    def test_a_release_builds_the_portal_before_it_touches_the_server(self):
        self.do("release", self.latest)
        self.assertEqual(
            self.did,
            [
                ("build", self.latest),
                ("ship-source.sh", self.latest, "local"),
                ("redeploy-prod.sh",),
                ("deploy-web.sh", "local"),
            ],
        )
        self.assertEqual(self.steps, ["building_portal", "updating_server", "publishing_portal"])

    def test_a_release_does_only_the_half_that_is_missing(self):
        self.runs(self.latest, self.third)
        self.do("release", self.latest)
        self.assertEqual(self.did, [("build", self.latest), ("deploy-web.sh", "local")])

    def test_a_release_looks_at_everything_once_more(self):
        self.refused("not on the main branch", "release", self.aside)
        self.refused("not on the main branch", "release", "f" * 40)
        self.refused("tests of this version", "release", self.latest, checks="running")
        self.refused("newer version", "release", self.first)
        with mock.patch.object(db, "live_wedding", return_value="AMPM-1, whose last day is 3 Jan 2027"):
            self.refused("A wedding is live: AMPM-1", "release", self.latest)
        with mock.patch.object(box, "free_disk_gb", return_value=7):
            self.refused("too full", "release", self.latest)

    def test_going_back_asks_nobody_and_leaves_a_portal_that_was_put_back_already(self):
        (config.STATE / "portal-before/index.html").write_text("before", encoding="utf8")
        kept = config.STATE / "portal-before/.deployed-commit"
        kept.write_text(self.second, encoding="utf8")
        with mock.patch.object(db, "live_wedding", return_value="AMPM-1"), mock.patch.object(repo, "holds", return_value=True):
            self.do("roll_back", self.second, checks="failed")
        back = [("roll-back-prod.sh", self.second[:12]), ("roll-back-prod.sh", "--portal")]
        self.assertEqual(self.did, [*back, ("ship-source.sh", self.second, "local")])
        self.did.clear()
        kept.write_text(self.third, encoding="utf8")
        self.do("roll_back", self.second)
        self.assertNotIn(back[1], self.did)
        # A version from before the helper leaves the helper where it is.
        self.assertEqual(self.did, back[:1])

    def test_going_back_leaves_a_portal_the_last_update_never_reached(self):
        (config.STATE / "portal-before/index.html").write_text("before", encoding="utf8")
        kept = config.STATE / "portal-before/.deployed-commit"
        for portal, before in [(self.second, self.first), (self.first, self.first)]:
            self.runs(self.third, portal, kept=[self.third, self.second])
            kept.write_text(before, encoding="utf8")
            self.did.clear()
            self.do("roll_back", self.second)
            self.assertEqual(self.did, [("roll-back-prod.sh", self.second[:12])], portal)

    def test_going_back_is_only_to_the_version_that_was_on_the_page(self):
        self.refused("no longer holds", "roll_back", self.first)

    def test_the_phones_get_what_the_server_runs(self):
        self.do("app_update", self.third, message="Fix; rm -rf /")
        self.assertEqual(
            self.did,
            [("prepare", self.third), ("send-update.mjs", "preview", "Fix; rm -rf /", "synthetic-token")],
        )
        self.did.clear()
        self.do("app_build", self.third, platform="ios")
        self.assertEqual(self.did[-1], ("send-build.mjs", "ios", "synthetic-token"))
        self.log.add("eas: synthetic-token is not valid")
        self.assertNotIn("synthetic-token", self.log.text())

    def test_the_phones_wait_for_a_key_and_for_the_server(self):
        self.refused("another version", "app_update", self.latest, message="x")
        with mock.patch.object(jobs, "output", lambda _command, timeout: ""):
            self.refused("key of Expo", "app_update", self.third, message="x")

    def test_the_phones_wait_for_a_wedding_as_well(self):
        with mock.patch.object(db, "live_wedding", return_value="AMPM-1, whose last day is 3 Jan 2027"):
            self.refused("A wedding is live: AMPM-1", "app_update", self.third, message="x")
            self.refused("A wedding is live: AMPM-1", "app_build", self.third, platform="ios")


class Asking(unittest.TestCase):
    def test_a_docker_that_does_not_answer_is_a_database_that_is_away(self):
        for gone in (subprocess.TimeoutExpired("docker", 60), subprocess.CalledProcessError(1, "docker", stderr="no daemon")):
            with mock.patch.object(config, "PSQL", None), mock.patch.object(db, "output", side_effect=gone):
                with self.assertRaises(db.NotReady):
                    db.beat()


class Container(Scratch):
    def test_the_key_is_named_to_docker_and_never_written_out(self):
        with mock.patch.object(tools, "follow") as ran:
            tools.send_app("send-update.mjs", ["preview", "Fix"], "synthetic-token", Log(), problem="x")
        command, env = ran.call_args.args[0], ran.call_args.kwargs["env"]
        self.assertNotIn("synthetic-token", " ".join(map(str, command)))
        self.assertEqual(env["EXPO_TOKEN"], "synthetic-token")
        self.assertIn(f"{config.MIRROR}:/mirror:ro", command)

    def test_a_build_gets_no_key_and_the_commit_as_a_word(self):
        with mock.patch.object(tools, "follow") as ran, mock.patch.object(tools, "quietly"):
            tools.prepare_app(self.latest_commit(), Log())
        command, env = ran.call_args.args[0], ran.call_args.kwargs["env"]
        self.assertEqual(command[-1], self.latest_commit())
        self.assertEqual("EXPO_TOKEN" in env, "EXPO_TOKEN" in os.environ)

    def latest_commit(self):
        return self.commits[-1]


class Running(unittest.TestCase):
    def test_a_job_keeps_its_last_lines(self):
        log = Log()
        follow([sys.executable, "-c", "for i in range(500): print('line', i)"], log, timeout=30, problem="x")
        self.assertTrue(log.text().endswith("line 499"))
        self.assertNotIn("line 1\n", log.text())

    def test_one_that_fails_says_what_it_means(self):
        with self.assertRaisesRegex(Failed, "It broke"):
            follow([sys.executable, "-c", "raise SystemExit(3)"], Log(), timeout=30, problem="It broke.")

    def test_one_that_takes_too_long_is_stopped_with_what_it_started(self):
        started = time.monotonic()
        with self.assertRaisesRegex(Failed, "took longer"):
            follow(["bash", "-c", "sleep 60 & sleep 60"], Log(), timeout=1, problem="x")
        self.assertLess(time.monotonic() - started, 10)


if __name__ == "__main__":
    unittest.main()
