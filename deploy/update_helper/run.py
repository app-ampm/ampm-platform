"""Runs a command, keeps its last lines and masks what must not be read."""

import os
import signal
import subprocess
import threading
from collections import deque

LINES_KEPT = 120
LOG_CHARS = 12_000


class Failed(Exception):
    """Something went wrong; its words are for the Super Admin who asked."""


class Log:
    """The last lines of a job. A secret that was named is never in them."""

    def __init__(self):
        self._lines = deque(maxlen=LINES_KEPT)
        self._secrets = []
        self._lock = threading.Lock()

    def hide(self, secret):
        if secret:
            self._secrets.append(secret)

    def add(self, line):
        for secret in self._secrets:
            line = line.replace(secret, "[hidden]")
        with self._lock:
            self._lines.append(line.rstrip().replace("\x00", ""))

    def text(self):
        with self._lock:
            return "\n".join(self._lines)[-LOG_CHARS:]


def output(command, *, timeout=60, stdin=None, env=None):
    """What a short command answers; raises CalledProcessError or TimeoutExpired."""
    done = subprocess.run(
        [str(part) for part in command],
        input=stdin,
        env=env,
        timeout=timeout,
        check=True,
        text=True,
        capture_output=True,
    )
    return done.stdout.strip()


def quietly(command):
    """Runs a short command whose failure doesn't matter."""
    subprocess.run(command, timeout=60, check=False, capture_output=True)


def follow(command, log, *, timeout, problem, env=None):
    """Runs a long command and writes its lines to the log. No shell reads it: a word stays one word."""
    late = threading.Event()
    with subprocess.Popen(
        [str(part) for part in command],
        env=env,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        errors="replace",
        # A group of its own, so that stopping it stops what it started as well.
        start_new_session=True,
    ) as child:

        def stop():
            late.set()
            os.killpg(child.pid, signal.SIGKILL)

        clock = threading.Timer(timeout, stop)
        clock.start()
        try:
            for line in child.stdout:
                log.add(line)
            code = child.wait()
        finally:
            clock.cancel()
    if late.is_set():
        raise Failed(f"{problem} It took longer than {timeout // 60} minutes and was stopped.")
    if code != 0:
        raise Failed(problem)
