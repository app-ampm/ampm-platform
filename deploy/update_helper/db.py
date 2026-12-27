"""The helper's side of `update_jobs` and `server_reports` (apps/api/src/modules/developer/updates.repository.ts has the
other). Values reach SQL as psql variables, which psql quotes; none is ever put into a statement by hand."""

import json
import subprocess

import config
from run import output

# A request nobody took in this time lapses: JOB_LAPSES_MS in packages/core/src/schemas/server-updates.ts.
LAPSES = "10 minutes"
SERVER = "production"


class NotReady(Exception):
    """There is no database to ask, or it is from before the Developer page."""


def container(service):
    """The running container of a service of the production stack, or None."""
    found = output(
        ["docker", "ps", "-q"]
        + ["--filter", f"label=com.docker.compose.project={config.COMPOSE_PROJECT}"]
        + ["--filter", f"label=com.docker.compose.service={service}"]
        + ["--filter", "label=com.docker.compose.oneoff=False"]
    )
    return found.splitlines()[0] if found else None


def _psql():
    if config.PSQL:
        return config.PSQL
    postgres = container("postgres")
    if not postgres:
        raise NotReady("the database does not run")
    # The container's shell expands the two names, from postgres.env; what follows reaches psql as it is.
    asked = 'exec psql -h 127.0.0.1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@"'
    return ["docker", "exec", "-i", postgres, "sh", "-c", asked, "sh"]


def query(sql, **values):
    named = [part for name, value in values.items() for part in ("-v", f"{name}={value}")]
    try:
        # Docker is asked for the container each time, and may be as slow to answer as the database is.
        command = [*_psql(), "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", *named]
        return output(command, stdin=sql, timeout=30)
    except subprocess.CalledProcessError as error:
        if "does not exist" in error.stderr:
            raise NotReady("the database has no Developer page yet") from error
        raise NotReady(f"the database does not answer: {error.stderr.strip()[:300]}") from error
    except subprocess.TimeoutExpired as error:
        raise NotReady("the database does not answer in time") from error


def beat():
    """Says that the helper is at work."""
    query(
        """
        INSERT INTO server_reports (id, server_key, seen_at, updated_at)
        VALUES (gen_random_uuid(), :'server', now(), now())
        ON CONFLICT (server_key) DO UPDATE SET seen_at = now(), updated_at = now();
        """,
        server=SERVER,
    )


def is_asked():
    """Whether somebody pressed "Check now" since the last report."""
    return (
        query(
            """
            SELECT 'yes' FROM server_reports
            WHERE server_key = :'server' AND asked_at > coalesce(reported_at, '-infinity');
            """,
            server=SERVER,
        )
        == "yes"
    )


def save_report(report):
    query(
        """
        UPDATE server_reports SET report_json = :'report'::jsonb, reported_at = now(), seen_at = now(), updated_at = now()
        WHERE server_key = :'server';
        """,
        report=json.dumps(report),
        server=SERVER,
    )


def fail_interrupted():
    """One helper runs at a time, so a job that is "running" when it starts was broken off with the last one."""
    query(
        """
        UPDATE update_jobs SET status = 'failed', finished_at = now(), updated_at = now(),
          problem = 'The server was interrupted in the middle of this. Look at what runs now before you try again.'
        WHERE status = 'running';
        """
    )


def take():
    """The job that waits, now this helper's; None when there is none."""
    row = query(
        """
        WITH taken AS (
          UPDATE update_jobs SET status = 'running', step = 'checking', started_at = now(), updated_at = now()
          WHERE status = 'waiting' AND created_at > now() - :'lapses'::interval
          RETURNING id, kind, commit, message, platform
        )
        SELECT row_to_json(taken) FROM taken;
        """,
        lapses=LAPSES,
    )
    return json.loads(row) if row else None


def progress(job_id, step, log):
    query(
        """
        UPDATE update_jobs SET step = :'step', log = :'log', updated_at = now()
        WHERE id = :'id'::uuid AND status = 'running';
        """,
        id=job_id,
        step=step,
        log=log,
    )


def finish(job_id, log, problem=None):
    query(
        """
        UPDATE update_jobs SET status = (CASE WHEN :'problem' = '' THEN 'done' ELSE 'failed' END)::update_job_status,
          problem = nullif(left(:'problem', 500), ''), log = :'log', finished_at = now(), updated_at = now()
        WHERE id = :'id'::uuid AND status = 'running';
        """,
        id=job_id,
        log=log,
        problem=problem or "",
    )


def live_wedding():
    """The wedding an update waits for, by its number and last day and never by whose it is (deploy/wedding-freeze.sh)."""
    found = query(
        """
        SELECT code || ', whose last day is ' || to_char(date_to, 'FMDD Mon YYYY')
        FROM wedding_projects WHERE status = 'live' AND NOT is_demo AND deleted_at IS NULL ORDER BY date_to;
        """
    )
    return found.replace("\n", "; ") or None
