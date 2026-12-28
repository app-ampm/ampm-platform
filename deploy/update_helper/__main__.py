"""The server's side of the Developer page (D-437). The API only writes down what a Super Admin asked for; this helper, on
the server itself, does it, and says what runs and what is new. It listens on no port and is given no command: it reads
one of four jobs from the database and refuses everything else.

Cron starts it every minute under a lock (deploy/install-update-helper.sh). It looks every few seconds, and ends after
ten minutes or after a job: the next one then starts from the version that is on the server by then.

    python3 -B ~/ampm-prod/deploy/update_helper
"""

import sys
import threading
import time
import traceback

import config
import db
import github
import jobs
import repo
import report
from run import Failed, Log

LOOK_EVERY = 5
REPORT_EVERY = 60
FETCH_EVERY = 120
RUNS_FOR = 600
BEAT_EVERY = 20


class Progress:
    """Writes how far a job is, and that the helper is there, while the job runs."""

    def __init__(self, job_id, log):
        self._id, self._log = job_id, log
        self._step = "checking"
        self._over = threading.Event()
        self._thread = threading.Thread(target=self._keep_saying, daemon=True)
        self._thread.start()

    def step(self, name):
        self._step = name
        self._say()

    def close(self):
        self._over.set()
        self._thread.join()

    def _keep_saying(self):
        while not self._over.wait(BEAT_EVERY):
            self._say()

    def _say(self):
        # The database may be away for a moment, while a release starts it again. The job goes on.
        try:
            db.beat()
            db.progress(self._id, self._step, self._log.text())
        except db.NotReady:
            pass


def finish(job_id, log, problem):
    """The outcome is worth waiting for a database that is just being started."""
    for _ in range(30):
        try:
            db.finish(job_id, log.text(), problem)
            return
        except db.NotReady:
            time.sleep(10)


def work(job, asked):
    log = Log()
    progress = Progress(job["id"], log)
    problem = None
    try:
        jobs.KINDS[job["kind"]](job, progress.step, log, asked)
    except Failed as error:
        problem = str(error)
    except Exception:  # noqa: BLE001 - whatever it is, the page has to say that the job is over
        log.add(traceback.format_exc())
        problem = "Something unexpected went wrong. The last lines say what."
    progress.close()
    finish(job["id"], log, problem)


def fetch():
    """Without GitHub the page still hears what runs here, and what was new when it last answered."""
    try:
        repo.fetch()
    except Failed as error:
        say(error)


def say(words):
    print(f"{time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())} {words}", file=sys.stderr, flush=True)


def main():
    asked = github.GitHub(time.monotonic)
    until = time.monotonic() + RUNS_FOR
    fetched = reported = float("-inf")
    db.beat()
    db.fail_interrupted()
    while time.monotonic() < until:
        db.beat()
        job = db.take()
        if job:
            work(job, asked)
            until = reported = float("-inf")
        now = time.monotonic()
        is_asked = db.is_asked()
        if is_asked or now - reported >= REPORT_EVERY:
            if is_asked or now - fetched >= FETCH_EVERY:
                fetch()
                fetched = now
            if config.MIRROR.exists():
                db.save_report(report.make(asked))
            reported = now
        if until > now:
            time.sleep(LOOK_EVERY)


if __name__ == "__main__":
    try:
        main()
    except db.NotReady as waiting:
        # Nothing to do before the release that brings the tables, or while the database is down.
        say(waiting)
