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
from datetime import datetime
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

import box  # noqa: E402
import config  # noqa: E402
import db  # noqa: E402
import github  # noqa: E402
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
            """Git in the repository on GitHub's side, on a day of January 2027."""
            dated = {f"GIT_{who}_DATE": f"2027-01-0{day}T05:30:00+05:30" for who in ("AUTHOR", "COMMITTER")}
            command = ["git", "-C", str(self.origin), *words]
            return subprocess.run(command, env={**env, **dated}, check=True, capture_output=True, text=True).stdout.strip()

        self.git = git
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
            "FETCHED": root / "helper/fetched",
            "WORK": root / "helper/work",
            "STATE": root / "state",
            "PORTAL": root / "httpdocs",
            "TREE": root / "tree",
        }.items():
            self.enterContext(mock.patch.object(config, name, value))
        for directory in (config.STATE / "portal-before", config.PORTAL, config.TREE):
            directory.mkdir(parents=True)
        repo.fetch()

    def change(self, subject, files):
        """Merges a change of these files, by path and text, and has the helper fetch it."""
        for path, text in files.items():
            (self.origin / path).parent.mkdir(parents=True, exist_ok=True)
            (self.origin / path).write_text(text, encoding="utf8")
        self.git("add", ".", day=6)
        self.git("commit", "--quiet", "-m", subject, day=6)
        repo.fetch()
        return self.git("rev-parse", "HEAD")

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
        self.assertEqual([repo.info(one)["pull"] for one in self.commits], [None, 12, 13, None])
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
        self.assertRegex(repo.fetched_at(), r"^20\d\d-.*Z$")
        self.assertEqual(repo.info(self.commits[-1])["commit"], self.commits[-1])

    def test_the_version_to_go_back_to_is_from_before_the_one_that_runs(self):
        first, second, third, fourth = self.commits
        self.runs(third, third, kept=[fourth, third, first, second])
        self.assertEqual(box.previous_commit(), second)
        self.runs(first, first, kept=[fourth, first])
        self.assertIsNone(box.previous_commit())

    def test_each_change_says_what_it_means_for_the_phones(self):
        app = "apps/mobile/package.json"
        packages = {"dependencies": {"expo": "1"}, "scripts": {}}
        for subject, files, phones in [
            ("feat: a camera", {app: json.dumps(packages), "apps/mobile/src/a.tsx": "1"}, "new_app"),
            ("chore: a script", {app: json.dumps({**packages, "scripts": {"x": "y"}})}, "nothing"),
            ("fix: a word", {"packages/ui/src/words.ts": "1"}, "update"),
            ("test: a word", {"packages/ui/src/words.test.ts": "1", "apps/mobile/README.md": "1"}, "nothing"),
            ("fix(api): a sum", {"apps/api/src/sum.ts": "1"}, "nothing"),
            ("chore: another name", {"apps/mobile/app.json": "{}"}, "new_app"),
            ("chore: a new icon", {"apps/mobile/assets/images/icon.png": "1"}, "new_app"),
            ("feat(ui): a chart", {"packages/ui/package.json": json.dumps(packages)}, "new_app"),
            ("chore: a rule", {"packages/config/package.json": json.dumps(packages)}, "nothing"),
        ]:
            newest = repo.changes(self.change(subject, files))[0]
            self.assertEqual((newest["subject"], newest["phones"]), (repo.plain(subject), phones))
        self.assertEqual([one["phones"] for one in repo.changes(self.commits[-1])], ["nothing"] * 4)

    def test_it_counts_what_changes_the_database(self):
        before = self.commits[-1]
        path = "apps/api/prisma/migrations"
        after = self.change("feat: two tables", {f"{path}/1_a/migration.sql": "a", f"{path}/2_b/migration.sql": "b"})
        self.assertEqual(repo.database_changes(before, after), 2)
        self.assertEqual(repo.database_changes(after, self.change("fix: a word", {f"{path}/2_b/README.md": "c"})), 0)
        self.assertIsNone(repo.database_changes(None, after))


class Server(Scratch):
    """What runs, and since when it did."""

    CREATED = "2027-01-11T09:00:00.123456789Z"
    STARTED = {"Status": "running", "StartedAt": "2027-01-11T09:01:02.123456789Z"}

    def docker_says(self, runs=None, **states):
        """What `docker ps` and `docker inspect` answer, by the names of the programs in the stack."""
        label = "com.docker.compose.service"
        image = f"ampm-prod-app:{runs[:12]}" if runs else "ampm-prod-web"
        known = [
            {"Config": {"Labels": {label: name}, "Image": image}, "Created": self.CREATED, "State": state}
            for name, state in states.items()
        ]
        answers = {"ps": " ".join(states), "inspect": json.dumps(known)}
        self.enterContext(mock.patch.object(box, "output", lambda command, **_: answers[command[1]]))

    def website_noted(self, commit, at):
        (config.STATE / "website").write_text(f"{commit[:12]}\n", encoding="utf8")
        when = datetime.fromisoformat(at).timestamp()
        os.utime(config.STATE / "website", (when, when))

    def test_each_part_says_what_it_runs_and_how_it_is(self):
        first, second, third, _ = self.commits
        self.runs(third, first)
        (config.PORTAL / "index.html").write_text("portal", encoding="utf8")
        # The server went back from the third version; the website stays with it.
        self.website_noted(third, "2027-01-11T09:10:00Z")
        starting = {**self.STARTED, "Health": {"Status": "starting"}}
        self.docker_says(second, api={**self.STARTED, "Health": {"Status": "healthy"}}, web=starting, worker=self.STARTED)
        server, worker, website, portal = box.parts()
        self.assertEqual(server["version"]["commit"], second)
        self.assertEqual((server["state"], server["since"]), ("running", "2027-01-11T09:01:02.000Z"))
        self.assertEqual((worker["state"], website["state"], portal["state"]), ("running", "starting", "running"))
        self.assertEqual((website["version"]["commit"], portal["version"]["commit"]), (third, first))

    def test_a_website_of_a_release_that_broke_off_has_no_known_version(self):
        self.website_noted(self.commits[1], "2027-01-10T09:10:00Z")
        self.docker_says(web=self.STARTED)
        website = box.parts()[2]
        self.assertEqual((website["state"], website["version"]), ("running", None))

    def test_a_portal_from_a_changed_checkout_runs_without_a_known_version(self):
        self.docker_says()
        self.assertEqual(box.parts()[3]["state"], "down")
        (config.PORTAL / "index.html").write_text("portal", encoding="utf8")
        self.assertEqual(box.parts()[3], {"part": "portal", "version": None, "state": "running", "since": None})

    def test_it_reads_the_versions_that_were_put_live(self):
        first, second, third, _ = self.commits
        kept = [("08", first, "release"), ("09", second, "release"), ("10", third, "release"), ("11", second, "back")]
        lines = [f"2027-01-{day}T09:00:00.000Z\t{commit[:12]}\t{kind}\n" for day, commit, kind in kept]
        (config.STATE / "releases").write_text("".join(lines) + "half a line", encoding="utf8")
        named = [(one["kind"], one["version"]["commit"]) for one in box.releases()]
        self.assertEqual(named, [("back", second), ("release", third), ("release", second), ("release", first)])

    def test_what_does_not_run_is_down_and_nothing_is_guessed(self):
        self.docker_says(api={"Status": "running", "Health": {"Status": "unhealthy"}}, web={"Status": "exited"})
        self.assertEqual({one["state"] for one in box.parts()}, {"down"})
        self.assertEqual({one["since"] for one in box.parts()}, {None})
        self.assertEqual(box.releases(), [])

    def test_a_docker_that_does_not_answer_leaves_the_parts_unknown(self):
        with mock.patch.object(box, "output", side_effect=subprocess.TimeoutExpired("docker", 60)):
            self.assertEqual(box.parts(), [])


class Reports(Scratch):
    def test_the_report_is_the_one_the_page_reads(self):
        first, second, third, _ = self.commits
        self.runs(third, second, kept=[third, first])
        self.enterContext(mock.patch.object(box, "_containers", return_value={}))
        with mock.patch.object(db, "live_wedding", return_value=None), mock.patch.object(box, "free_disk_gb", return_value=35):
            made = report.make(mock.Mock(of=lambda _commit: "passed", tests=lambda _commit: [], pulls=lambda: None))
        self.assertEqual([one["subject"] for one in made["waiting"]], ["Words of their own"])
        self.assertEqual(made["previous"]["commit"], first)
        # The same file is held against the page's own contract: apps/api/src/modules/developer/update-helper.contract.spec.ts
        sample = json.loads((HERE / "report.sample.json").read_text(encoding="utf8"))
        self.assertEqual(made.keys(), sample.keys())
        for name in ("server", "portal", "previous", "latest"):
            self.assertEqual(made[name].keys(), sample[name].keys())
        self.assertEqual(made["databaseChanges"], {"coming": 0, "sincePrevious": 0})
        self.assertEqual([part["part"] for part in made["parts"]], [part["part"] for part in sample["parts"]])
        self.assertEqual(made["parts"][0].keys(), sample["parts"][0].keys())
        self.assertEqual(made["github"].keys(), sample["github"].keys())
        self.assertEqual(made["github"]["changes"][0].keys(), sample["github"]["changes"][0].keys())

    def test_what_could_not_be_found_out_is_said_so(self):
        self.enterContext(mock.patch.object(box, "output", return_value=""))
        with mock.patch.object(db, "live_wedding", return_value=None):
            made = report.make(mock.Mock(of=lambda _commit: "unknown", tests=lambda _commit: [], pulls=lambda: None))
        for name in ("server", "portal", "previous", "waitingCount"):
            self.assertIsNone(made[name], name)
        self.assertEqual(made["databaseChanges"], {"coming": None, "sincePrevious": None})
        self.assertEqual(made["latest"]["commit"], self.commits[-1])


class Answers:
    """GitHub, as far as the helper asks it: the run of the tests on a version, its jobs, and the open pull requests."""

    def __init__(self, jobs=(), runs=({"id": 7},), pulls=()):
        self.now, self.asked = 0, []
        self.jobs, self.runs, self.open = jobs, runs, pulls
        self.github = github.GitHub(lambda: self.now, self)

    def __call__(self, url):
        path = url.removeprefix(config.GITHUB_API)
        self.asked.append(path)
        if self.jobs is None:
            raise OSError("offline")
        if path.startswith("/pulls"):
            return self.open
        return {"jobs": self.jobs} if path.startswith("/actions/runs/7/jobs") else {"workflow_runs": self.runs}


def job(name, conclusion="success", status="completed"):
    ended = "2027-01-05T09:02:05Z" if status == "completed" else None
    return {
        **{"id": 70, "run_id": 7, "name": name, "status": status, "conclusion": conclusion},
        **{"started_at": "2027-01-05T09:00:00Z", "completed_at": ended},
    }


class GitHub(unittest.TestCase):
    COMMIT = "a" * 40

    def test_only_a_finished_good_run_has_passed(self):
        def said(*jobs):
            return Answers(jobs).github.of(self.COMMIT)

        self.assertEqual(said(job("api"), job("ci-ok")), "passed")
        for conclusion in ("failure", "cancelled", "skipped", None):
            self.assertEqual(said(job("ci-ok", conclusion)), "failed", conclusion)
        self.assertEqual(said(job("ci-ok", None, "in_progress")), "running")
        # The verdict is the last of them: that all the others are good says nothing yet.
        self.assertEqual(said(job("api")), "running")
        self.assertEqual(Answers(runs=[]).github.of(self.COMMIT), "running")

    def test_every_test_has_its_name_its_time_and_its_page(self):
        answers = Answers([job("api"), job("mobile", "skipped"), job("web", None, "queued"), job("ci-ok", "failure")])
        tests = answers.github.tests(self.COMMIT)
        self.assertEqual([one["state"] for one in tests], ["passed", "skipped", "running", "failed"])
        self.assertEqual([one["seconds"] for one in tests], [125, 125, None, 125])
        self.assertEqual(tests[0]["url"], "https://github.com/app-ampm/ampm-platform/actions/runs/7/job/70")
        self.assertIn(f"event=push&branch=main&head_sha={self.COMMIT}", answers.asked[0])

    def test_no_answer_is_not_a_no_and_is_asked_again_only_after_a_while(self):
        answers = Answers(jobs=None)
        self.assertEqual([answers.github.of(self.COMMIT) for _ in range(3)], ["unknown"] * 3)
        self.assertEqual(len(answers.asked), 1)
        answers.now, answers.jobs = github.GitHub.TESTS_AGAIN, [job("ci-ok", None, "queued")]
        self.assertEqual(answers.github.of(self.COMMIT), "running")

    def test_it_stays_far_below_what_a_server_may_ask_in_an_hour(self):
        answers = Answers([job("ci-ok", None, "queued")])
        for answers.now in range(0, 3600, 5):
            answers.github.of(self.COMMIT), answers.github.tests(self.COMMIT), answers.github.pulls()
        self.assertLess(len(answers.asked), 45)
        answers = Answers([job("ci-ok")])
        for answers.now in range(0, 3600, 5):
            answers.github.of(self.COMMIT)
        self.assertEqual(len(answers.asked), 2)

    def test_open_pull_requests_are_named_whatever_somebody_called_them(self):
        pull = {"number": 12, "title": "Show\x00 a\ud800 map\n" + "x" * 300, "created_at": "2027-01-05T09:00:00Z"}
        [one] = Answers(pulls=[pull]).github.pulls()
        self.assertEqual((one["number"], one["openedAt"]), (12, "2027-01-05T09:00:00.000Z"))
        self.assertRegex(one["title"], r"^Show +a +map x{100,}$")
        self.assertEqual(len(one["title"]), 200)

    def test_a_pull_request_is_named_in_plain_words_as_a_change_is(self):
        pull = {"number": 12, "title": "feat(hotels): show a map (D-1)", "created_at": "2027-01-05T09:00:00Z"}
        [one] = Answers(pulls=[pull]).github.pulls()
        self.assertEqual(one["title"], "Show a map")
        self.assertEqual(Answers().github.pulls(), [])
        self.assertIsNone(Answers(jobs=None).github.pulls())
        self.assertIsNone(Answers(pulls=[{"number": 12}]).github.pulls())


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

    def test_the_phones_get_theirs_with_the_servers_own_token_where_it_keeps_one(self):
        own = config.STATE / "updates.env"
        for kept, used in [("EXPO_UPDATES_TOKEN=only-for-updates\n", "only-for-updates"), ("EXPO_UPDATES_TOKEN=\n", "synthetic-token")]:
            own.write_text(kept, encoding="utf8")
            with mock.patch.object(config, "UPDATES_ENV", own):
                self.do("app_update", self.third, message="x")
            self.assertEqual(self.did[-1], ("send-update.mjs", "preview", "x", used))
            self.log.add(f"eas: {used} is not valid")
            self.assertNotIn(used, self.log.text())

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

    def test_a_build_finds_the_photographs_that_git_leaves_out(self):
        for name in ("packages/ui/assets/photos/hero.jpg", "apps/web/assets/app/home.jpg"):
            (config.TREE / name).parent.mkdir(parents=True, exist_ok=True)
            (config.TREE / name).write_text(name, encoding="utf8")
        gone = config.WORK / "photographs/packages/ui/assets/photos/gone.jpg"
        gone.parent.mkdir(parents=True, exist_ok=True)
        gone.write_text("of the last time", encoding="utf8")
        with mock.patch.object(tools, "follow") as ran, mock.patch.object(tools, "quietly"):
            tools.prepare_app(self.latest_commit(), Log())
        kept = config.WORK / "photographs"
        for name in ("packages/ui/assets/photos/hero.jpg", "apps/web/assets/app/home.jpg"):
            self.assertEqual((kept / name).read_text(encoding="utf8"), name)
        self.assertFalse(gone.exists())
        script = ran.call_args.args[0][-3]
        self.assertLess(script.index("cp -R /work/photographs/. ."), script.index("pnpm install"))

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
