# Monitoring and alerts runbook (feature 6.7, D-054)

The thresholds live as code in [`infra/monitoring/`](../monitoring/); every alert in
[`rules/alerts.yml`](../monitoring/rules/alerts.yml) carries a `runbook` annotation pointing at its section
below. An alert that fires without a step here is a bug (infra rule, D-015) — add the step.

## The stack

On each VPS environment (production, staging) the deploy brings up, alongside the app:

| Component             | Role                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------- |
| **node-exporter**     | Host CPU / memory / disk / load, and the db-metrics textfile it re-exports             |
| **db-metrics**        | Writes backup age + WAL-archive health from Postgres into node-exporter's textfile dir |
| **blackbox-exporter** | In-box probe of the public edge: reachability, HTTP status, TLS cert expiry            |
| **Prometheus**        | Scrapes the above + the app's `/metrics`; evaluates the alert rules                    |
| **Alertmanager**      | Groups firing alerts and pages the developer over the sops-managed webhook             |

Each environment runs its own Prometheus + Alertmanager; the per-environment paging webhook decides how
loudly it pages, so staging and production never cross-fire. Prometheus and Alertmanager bind to
`127.0.0.1` only (nothing but Caddy faces the internet).

### Reach the UIs

They publish no public port. Tunnel in over SSH:

```bash
ssh -L 9090:localhost:9090 -L 9093:localhost:9093 <deploy-user>@<host>
```

Then open `http://localhost:9090` (Prometheus: targets, rules, graph) and `http://localhost:9093`
(Alertmanager: firing alerts, silences). For a quick CLI check without a tunnel:
`docker compose -f infra/compose/<env>/compose.yml exec prometheus promtool query instant http://localhost:9090 'ALERTS'`.

## Thresholds

| Signal                   | Normal       | Wedding-day mode | Source                                 |
| ------------------------ | ------------ | ---------------- | -------------------------------------- |
| Disk used                | 80%          | 70%              | node-exporter                          |
| Memory used              | 90%          | 80%              | node-exporter                          |
| CPU busy                 | 90% for 15m  | —                | node-exporter                          |
| Backup age               | 26h          | 13h              | db-metrics (job_runs)                  |
| WAL archive lag          | 10m          | 5m               | db-metrics (pg_stat_archiver)          |
| Cert expiry              | 14 days      | 21 days          | blackbox-exporter                      |
| Job failures             | >5 in 15m    | —                | app `/metrics` (ampm_jobs_failed_15m)  |
| Webhook failures         | >0 in 15m    | —                | app `/metrics`                         |
| Requests failed (500+)   | >5 in 15m    | —                | app `/metrics`                         |
| A request, on average    | 1s for 15m   | —                | app `/metrics`                         |
| Jobs waiting             | >100 for 15m | —                | app `/metrics`                         |
| Hotel form review wait   | 5 days       | —                | db-metrics (hotel_info_requests)       |
| Hotel form daily jobs    | 26h          | —                | db-metrics (job_runs)                  |
| Hotel form hourly sweeps | 3h           | —                | db-metrics (job_runs)                  |
| Hotel form codes asked   | >50 in 1h    | —                | db-metrics (hotel_info_request_events) |

## Wedding-day mode

While one of AMPM's weddings is live, from its first function until somebody starts closing it (D-431), the
app exposes `ampm_wedding_live 1`, and the `Wedding*` rules re-check the same signals at the tighter
thresholds above. A demo's wedding never counts. The rules are gated on the flag, so they stay silent
whenever it is 0 or absent. The freeze on updates asks the database the same question
(`deploy/wedding-freeze.sh`).

Where Prometheus does not run, as on the shared box today, the worker's own disk check does the same
(`system.disk_check`): while a wedding is live it warns at twice the usual level, and again after three hours
instead of a day.

**Who is on call.** Before each wedding the Project Manager is told the name and number of AMPM's technical
contact, who gets these alerts, and writes them on the page for the folder
([wedding-day-on-paper.md](../../docs/wedding-day-on-paper.md)).

A `Wedding*` alert means a project is live **and** a tightened threshold was crossed — treat it as urgent
and act before the event. Follow the matching normal-mode section below (disk, memory, backup, WAL, cert)
for the remediation; the only difference is the lower trigger and higher urgency.

## Host alerts

### NodeExporterDown

Prometheus cannot scrape node-exporter — the host is unmonitored. Check `docker compose -f
infra/compose/<env>/compose.yml ps node-exporter` and its logs; restart it. If the whole box is
unreachable, the external uptime monitor (below) is the backstop.

### HostDiskFillingUp

Disk over 80%. Find the consumer: `docker system df`, `du -xhd1 /var/lib/docker`, check WAL in the pgdata
volume and the journal (`journalctl --disk-usage`). Prune images (`docker image prune`), rotate/limit the
journal, and confirm WAL is shipping (see WALArchiveLagging — stuck archiving fills `pg_wal`).

### HostMemoryHigh

Memory over 90%. `docker stats`; the usual cause is Postgres under load or an app leak. Confirm Postgres
stays within its 6g (prod) / 3g (staging) limit; if the app is leaking, restart the api/worker and open an
issue. The OOM killer hitting Postgres is the risk this heads off.

### HostCPUSaturated

CPU over 90% for 15m. Look for a runaway query (`pg_stat_activity`, long-running statements) or a job
backlog (the worker). Not always actionable on its own; correlate with job failures and latency.

## Backup alerts

### BackupTooOld

No successful pgBackRest backup in over 26h — the recovery point is slipping. Check the pgbackrest service
logs and the most recent `job_runs` row (`job_name='backup.pgbackrest'`). Run one by hand:
`docker compose -f infra/compose/<env>/compose.yml exec pgbackrest sh /usr/local/bin/backup.sh diff`. See
[backups.md](backups.md) if present, and the pgBackRest config in [`infra/pgbackrest/`](../pgbackrest/).

### A backup notice from AMPM itself

Where Prometheus does not run, as on the shared box today, the worker asks the same question every hour
(`system.backup_check`, D-451) and tells every Super Admin, in the app and by email, once a day until there is
a new copy. It reads `job_runs`, so a backup that failed, one that never started and one whose container is
gone all look the same: the newest good row is over 26 hours old.

- **"AMPM's database wasn't backed up"**: `job_name = 'backup.pgbackrest'`; follow BackupTooOld, above.
- **"AMPM's photos and documents weren't backed up"**: `job_name = 'backup.media'`, written by the box's
  nightly `backup-media.sh`. Its log says what went wrong (`ampm-backups/media-backup.log`); see "Media
  snapshots" in [production-setup.md](../../deploy/app-ampmverse/production-setup.md). A log that says a run
  "could not be written down" means that the snapshot is there and only the row is missing.

### BackupMetricsMissing

No backup metric at all for 2h — either the db-metrics collector is down or no backup has ever succeeded.
Check `docker compose ... ps db-metrics` and its logs (it logs when a query fails), and that the pgbackrest
schedule has run at least once (a fresh deploy takes an initial full on first start).

### WALArchiveLagging

No WAL archived for over 10m — point-in-time recovery is frozen and `pg_wal` is growing toward a disk-full.
Check `pg_stat_archiver` (`last_failed_time`, `last_failed_wal`) and the Postgres log for `archive_command`
errors; usually the S3 repo is unreachable, the cipher pass is wrong, or credentials expired. Fix the repo
reachability; WAL drains once archiving resumes.

### WALArchiveFailing

`archive_command` is returning errors (pg_stat_archiver.failed_count rising). Same causes and fix as
WALArchiveLagging — repo auth, cipher, or S3 reachability. This fires sooner than the lag alert.

### MetricsCollectorStale

The db-metrics collector heartbeat stopped advancing for >5m, so the backup/archive metrics are stale and
must not be trusted (they may look fine only because they are frozen). Check `docker compose ... ps
db-metrics` and its logs; it skips a cycle whenever a query fails (DB down, auth), so this is the catch-all
"metrics are not fresh" signal. Restart it if wedged; investigate Postgres if its queries fail.

## Edge alerts

### EdgeProbeDown

The in-box blackbox probe of the edge has failed for 5m — Caddy or the API is not serving 200. Check
`docker compose ... ps caddy api` and their logs, and the app health (`/health`, below). Correlate with the
external uptime monitor to tell "edge down" from "this probe is broken".

### CertificateExpiringSoon

The edge cert expires in under 14 days — Caddy's ACME auto-renewal has been failing for weeks. Check the
Caddy logs for ACME errors (rate limits, DNS, port 80 reachability for HTTP-01). Confirm 80/443 are open
and the domain resolves to the box. Caddy renews automatically once the cause is fixed.

## App alerts

### JobFailuresHigh

Background job failures are elevated (`ampm_jobs_failed_15m`). Check the worker logs and the `job_runs`
table for the failing job (`status = 'failed'`, its `job_name` and `error`); most jobs are idempotent and
retry. The count is one number across all jobs (D-247), of the last 15 minutes. A Super Admin sees the same without the server: Settings,
Developer, Failures lists each job that failed in the last 30 days, with its last problem and whether it has worked
since, and the messages that did not arrive (D-452). Redis keeps a job's last 1,000 failures, for 30 days.

### WebhookFailuresHigh

An incoming webhook event failed to process after its retries (`ampm_webhook_failures_15m`): a Razorpay
payment or a Resend email report. Look at `webhook_events` (`status = 'failed'`, its `provider` and `error`)
and the worker logs. A failed payment event can mean a client paid and their plan is not active: check it
against Razorpay and Finance's reconciliation (TW-80) first.

### RequestFailuresHigh

The API answered more than five requests in a quarter of an hour with an error of its own. The error tracker (below) has
each with its route and stack. Which routes: `slow-routes.py` ("Which route is slow", below) counts them in its last
column but one.

### RequestsSlow

A request takes more than a second on average. Find out which route ("Which route is slow", below), then look at
`ampm_process_event_loop_delay_seconds`: above 0.1 the API itself is busy and every route waits, and below that it is the
route's own queries, which `pg_stat_statements` ranks
([production-setup.md](../../deploy/app-ampmverse/production-setup.md)). An upload counts with the time its sender took.

### JobsPilingUp

More than a hundred jobs wait: mails, notices and clean-ups come late. `ampm_jobs_running` at 0 means that no worker takes
any (`/health` says so as well: start the worker again). Otherwise one kind takes long: the worker's log names it.

## Job alerts

These come as errors to the tracker ("Error tracking", below), from the worker.

### job.schedules_lost

Redis started again without the worker, so the jobs that run by the clock were gone. The worker has already
written them again, and run at once what came due in between (D-450): nothing is left to do for them. Check
that the messages of that minute went out (`notifications`), then find out why Redis started again
(`docker inspect`, its logs, memory).

### job.schedule_late

A job that runs by the clock is an hour past its time (`job`, `dueAt`): the run before it most likely never
ended. Look at its newest `job_runs` rows and the worker's logs; starting the worker again frees it.

## Hotel form alerts

The hotel information form's counters (Slice 14, D-201) come from db-metrics: requests by status
(`ampm_hotel_form_requests`), the oldest one waiting for review, request events by type and each
`hotel_form.*` job's newest success. Test requests are left out. The worker itself alerts the Super Admin
and the Hotel team for the SMS cap (in the app) and the disk (in the app and by email); a scanner outage and
upload refusals alert no one. These rules page the developer. They do not run on the Plesk production box
yet; its runbooks are in [deploy/app-ampmverse/runbooks](../../deploy/app-ampmverse/runbooks/README.md).

### HotelFormReviewBacklog

A submitted form has waited over five days for review. Nothing is broken: tell the Hotel team, whose
inbox (TW-99, "Waiting for review") lists it. The daily digest carries the same count.

### HotelFormJobStale

A `hotel_form.*` job has not succeeded in its window (the reminders and the digest daily, the challenge and
file sweeps hourly). Look at its newest `job_runs` rows (`status`, `error`, `detail_json`) and the
worker's logs: the worker container may be down, Redis unreachable, or the job failing on one request (the
reminder job marks its run failed if any reminder failed, and logs `hotel_form.reminder_failed`). The
challenge sweep clears personal data from abandoned code challenges, so do not leave it stalled.

### HotelFormCodeRequestSpike

Over 50 codes were asked for in an hour. The form's caps (per network, per mobile, per request and the
global SMS cap) still hold. Check which requests the `code_requested` events belong to: a leaked link is
reissued from TW-99 (the old one stops at once), and a request under attack can be revoked.

## External services (wired per environment)

These run off-box by design — an on-box monitor cannot page when the box itself is down.

- **Uptime check** (tells the developer from outside, D-247): `.github/workflows/uptime.yml` asks the
  website, the app and the API's health every five minutes from GitHub's machines, started by a Cloudflare
  timer (`infra/uptime-timer`, D-252) that asks them too (D-300). It is the backstop for NodeExporterDown / a
  dead box, and it independently validates the public TLS chain. See below.
- **Log shipping** (journald SSH + sudo logs off-box): `bootstrap.sh` (feature 6.5) ships the host journal
  to `LOG_UPLOAD_URL` via `systemd-journal-upload`. Point it at a journal-remote receiver or a hosted log
  service; set `LOG_UPLOAD_URL` in the bootstrap environment. Until it is set, host logs stay on the box.

## What /health says

`GET /health` asks each part of the server and needs no sign-in (D-454). `"status":"ok"` means that all of them answer.

| Part       | `down` means                                                   | Look at                                                                            |
| ---------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `database` | PostgreSQL does not answer                                     | `docker compose ... ps postgres` and its logs                                      |
| `redis`    | Redis does not answer: no job is handed out                    | `docker compose ... ps redis` and its logs                                         |
| `files`    | The folder of the stored files cannot be read or written       | that `STORAGE_LOCAL_DIR` is mounted and belongs to uid 1000; a full or broken disk |
| `worker`   | No worker was heard for two minutes: nothing is sent or tidied | `docker compose ... ps worker` and its logs; start it again                        |

`skipped` means that nobody can say: the worker while Redis is away. Without the database, Redis or the files the answer
is 503, and the API's container is unhealthy too. With only the worker silent it is 200 with `"status":"degraded"`: people
can still work, so the API's container stays healthy, but the uptime check looks for `"status":"ok"` and raises its alert.

The worker says every 20 seconds that it takes jobs, in Redis (`ampm:worker:beat`) and in a file in its container
(`/tmp/ampm-worker.beat`). Its own health check looks at the file, and an update waits for it.

## The limits of the database, and its slowest queries

Every connection of the API and of the worker has limits that PostgreSQL enforces (`apps/api/src/db/database-pool.ts`, D-455).
Read back what a running container has:

```bash
docker compose exec api node dist/database-limits.js
docker compose exec worker node dist/database-limits.js
```

| Limit                                       | API        | Worker     | When it runs out                                                                                  |
| ------------------------------------------- | ---------- | ---------- | ------------------------------------------------------------------------------------------------- |
| One statement                               | 15 seconds | 2 minutes  | `request.timed_out` with `limit: statement`: a slow query, find it below                          |
| The wait for a row that somebody else holds | 4 seconds  | 15 seconds | The same with `limit: lock`, a warning: two people at one record. Many at once: a long change     |
| The wait for a free connection, of 20       | 10 seconds | 10 seconds | The same with `limit: connection`: every connection is busy. Look at what `pg_stat_activity` runs |
| A transaction that does nothing             | 1 minute   | 1 minute   | The database closes it, so that what it held is free                                              |

The person gets a 503 that asks them to try again in a moment, and nothing of their change was kept. A job is tried again.

What the database spends its time on, slowest first. It counts from the last restart of PostgreSQL that loaded the library
(`shared_preload_libraries` in `infra/postgres/postgresql.conf`); before that the query answers with an error that says so:

```bash
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT calls, round(mean_exec_time) AS mean_ms, round(max_exec_time) AS max_ms,
  round(total_exec_time / 1000) AS total_s, left(regexp_replace(query, '\s+', ' ', 'g'), 120) AS query
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 20;
SQL
```

The queries carry no values (`$1` stands for them), so no name and no number is shown.

## Uptime check

**The alert means that AMPM answered neither Cloudflare nor two of GitHub's machines.** Every five minutes:

1. The Cloudflare timer asks the website, the app and the API once, starts the workflow and passes on what it
   saw (D-300).
2. One of GitHub's machines asks them, three tries each. If all three answer, that is the end of it.
3. If not, a second of GitHub's machines asks again (D-255).
4. If that fails too, and Cloudflare got no answer either, one GitHub issue, "AMPM is down", opens and is
   assigned to the repository's owner, whom GitHub emails if that account has email notifications on.

The alert opens within about ten minutes of an outage's start, and closes itself when everything answers again.
It names each address and what each side got:

- **no answer**, or from Cloudflare **HTTP 521, 522 or 523**: the box, its web server or the network is down.
  Open the address yourself first. From Cloudflare, 525 and 526 mean a certificate at fault, and 530 a name that
  does not resolve.
- **HTTP 502**: the web server is up and AMPM's container is not. Look at `docker compose ps` and the `api` and
  `web` logs.
- **HTTP 503**: the API is up, and the database, Redis or the files are not. Open the address: it says which
  ("What /health says", above).
- **HTTP 200 without the expected text**: the API is up and no worker is, so nothing is sent; the address says
  `"worker":"down"`. If it says nothing of the kind, something other than AMPM's API answers there.
- **"Only GitHub asked"**: the timer passed nothing on, so this may be the refusal below and no outage. Either
  someone started the run by hand, or the timer has stopped and GitHub's backup schedule ran: see "The timer". While
  the timer runs, a backup run that gets no answer opens nothing and leaves it to the timer's next run.

Ask by hand with `bash infra/scripts/uptime-check.sh`, or run the workflow from the repository's Actions
page. The repository is public, so the issue is too; it holds only public addresses. When AMPM moves to its
final domains, change them in the script and in `infra/uptime-timer/worker.mjs`, then deploy the timer again.

### GitHub's machines that the server refuses

About one run in six cannot connect from GitHub's first machine while AMPM is up. Measured over 31 hours on 21
and 22 December 2026: of GitHub's machines in Amazon's cloud 54 of 58 were refused, of those in Microsoft's 13
of 342, and all seven false alerts of those hours came from two Amazon machines in a row. The connection is
dropped without a word before it reaches the web server. It is not fail2ban, whose bans here answer "connection
refused" at once. What drops it, the server's firewall or the hosting provider's protection, only an
administrator of the server can see.

People at home or on a phone do not come from Amazon's cloud, but other services do. **Razorpay's published webhook
addresses are Amazon's**: when its webhook is registered, send a test event and see that it arrives in
`webhook_events`. If it does not, ask the server's administrator to let Razorpay's addresses in.

### The timer

GitHub's own schedule cannot be relied on: for hours after the check was merged it started no run at all
(21 Dec 2026). So a small Cloudflare Worker, `ampm-uptime-timer` ([`infra/uptime-timer`](../uptime-timer/)),
asks the three addresses, then asks GitHub to run the workflow with what it saw, every five minutes. The
workflow's `schedule` stays as the backup. The Worker has no public address and holds one secret,
`GITHUB_TOKEN`. **Merging does not deploy it**: until it is deployed again, an older Worker passes nothing on and
the alert opens on GitHub's word alone.

**Set it up** (once; Node 24):

1. Signed in to GitHub as the repository's owner, create a **fine-grained** token (Settings → Developer
   settings → Personal access tokens): this repository only, permission **Actions: Read and write** and
   nothing else, expiry one year. Put the expiry date in the calendar: on that day the timer stops.
2. From `infra/uptime-timer`, sign in to the Cloudflare account that holds the Turnstile widget and deploy.
   The last command asks for the token: paste it there, never on the command line. On a Cloudflare account
   that has never used Workers, open Workers & Pages in the dashboard first, or the deploy uploads the Worker
   but fails on its schedule ("You need a workers.dev subdomain"). The schedule and the secret can also be
   set in the dashboard: the Worker's Settings, "Trigger events" and "Variables and secrets".

   ```bash
   npx wrangler@4 login
   npx wrangler@4 deploy
   npx wrangler@4 secret put GITHUB_TOKEN
   ```

3. Within about 15 minutes, a `workflow_dispatch` run should appear every five minutes:

   ```bash
   gh run list --workflow uptime.yml --limit 5
   ```

After a change to the Worker, run `npx wrangler@4 deploy` again from an up-to-date `main`; the secret stays. If it
passes on something new, merge the workflow first: GitHub refuses a run with an input that the workflow does not
declare, and then nothing checks AMPM. To undo such a change, deploy the older Worker before reverting the workflow.
To renew the token, create a new one, run `secret put` again, then delete the old one.

**After a deploy, see what Cloudflare gets**: the step "What Cloudflare saw" of the newest run should list three
lines that start with `up`. If it says "Nothing was passed on", the older Worker still runs. If some runs say
`DOWN` while AMPM is up, the server refuses Cloudflare as well and false alerts can come back.

```bash
gh run view "$(gh run list --workflow uptime.yml --event workflow_dispatch --status success --limit 1 --json databaseId --jq '.[0].databaseId')" --log | grep "What Cloudflare saw"
```

**Nothing warns you when the checks themselves stop**, so look at the list above now and then. If the runs
have stopped, open the Worker in Cloudflare (Workers & Pages) and read its logs and past cron events:

- **HTTP 401**: the token has expired or was deleted. Renew it.
- **HTTP 422**: `main` does not declare the input that the Worker sends. Merge the workflow, or deploy the older
  Worker.
- **HTTP 403 or 404**: the token lacks the permission or the repository, or the repository was renamed (the
  address is in `worker.mjs`).
- **Any other refusal**: read GitHub's message in the log, and see on the Actions page whether the workflow
  is switched off. GitHub does that to a schedule after 60 days without a commit; switch it back on there.
- **No cron events**: the Worker is not deployed, or its trigger was removed. Deploy it again.

**If the token leaks**, delete it on GitHub at once. It cannot read secrets or change code, but it can start
any workflow here, Deploy's rollback included, cancel runs, delete their logs and switch workflows off.

The runs are free because the repository is public. If it goes private, a run every five minutes uses at
least 8,600 Actions minutes a month: run it less often or move the check first.

## Error tracking

GlitchTip (D-254) collects the errors of the API, the worker, the app and the website, and emails when a new
one appears. It runs beside the app, in the `errors` profile: about 250 MB of memory measured, 1.15 GB at
most, and 1.5 GB of disk for its two images. A deploy never starts it, and nothing waits for it.

- **What reaches it.** Everything the API and the worker log as an error, with the thrown error's stack, and an
  error that stops either process. The app and the website send theirs to `POST /error-reports`, which passes
  them on. A phone reports a crashed screen, not an error in a button's handler.
- **What does not.** Emails, phone numbers, tokens and the query of an address are masked first. A name typed
  into a message would not be, so error messages must not quote what a person typed. The signed-in person is
  told by record id only.
- **Limits.** At most 30 errors a minute from each source are sent; the log holds them all.

Production's copy has run since 21 December 2026. To set one up, on the box, with the `compose.box.yml` lines from
[`compose.production-box.example.yml`](../../deploy/app-ampmverse/compose.production-box.example.yml) in place:

1. Check that the memory is free (`free -m`) and that nothing else uses port 7103.
2. `bash deploy/app-ampmverse/prod-secrets.sh init-errors` makes `errors.env`.
3. In `infra/compose/production`, with both Compose files: `docker compose -f compose.yml -f compose.box.yml
--profile errors up -d --wait glitchtip`.
4. Make the one account, typing the password yourself: `docker compose -f compose.yml -f compose.box.yml exec
glitchtip python manage.py createsuperuser`.
5. On your computer, `ssh -L 7103:localhost:7103 <host>`, open `http://localhost:7103` and sign in. Turn on
   two-factor sign-in under Profile. Make the organisation "AMPM", a team with
   yourself in it, and one project, "platform", given to that team.
6. In the project's alerts, add one that emails for a new issue (1 event in 1 minute). Only members of the project's
   team get it, and an issue is told once, until it is resolved.
7. Copy the project's DSN and change its host to `glitchtip:8000` (`http://<key>@glitchtip:8000/1`). Store it
   with `bash deploy/app-ampmverse/prod-secrets.sh set app SENTRY_DSN`, then recreate the api and the worker.
8. Test it: open `http://localhost:7103` after sending one report to the API's `/error-reports`, and check
   that the email arrives: GlitchTip marks an alert as sent even when its email failed.

It must not reach AMPM's database, so it is not on the `egress` network, where postgres is. After changing its
networks, check from its container that a connection to `postgres` port 5432 fails.

If errors stop arriving, look for `error_tracking.failed` in the api's log: it names the reason once a minute.

## The API's metrics

The API answers `GET /metrics` on `METRICS_PORT` (9464 in the Compose files), a listener of its own that is
not published on the host, so only Prometheus on the Compose network reads it. Read it by hand from inside:

```bash
docker compose exec api node -e "fetch('http://localhost:9464/metrics').then((r) => r.text()).then(console.log)"
```

Besides the failed jobs and webhook events, which it reads from the tables, it tells what this API saw since it started
(D-471): the requests answered, those that failed and how long all of them took, without the health check; the jobs that
wait and run, left out while Redis does not answer; and the process: memory, processor time, how late its event loop is.

## Which route is slow

The API writes a line for each request (D-471): its route as a pattern, never the address, the status, and the
milliseconds from its first byte to the end of the answer. 499 is a caller who left before it. The health check is left
out unless it fails. `deploy/keep-logs.sh` keeps the lines for 90 days, over every release, and `deploy/slow-routes.py`
reads them. On the server:

```bash
python3 ~/ampm-prod/deploy/slow-routes.py                       # yesterday, the slowest route first
python3 ~/ampm-prod/deploy/slow-routes.py --day 2027-01-05      # another day
docker logs ampm-api-1 2>&1 | python3 ~/ampm-prod/deploy/slow-routes.py --day "$(TZ=Asia/Kolkata date +%F)" -   # today
```

One request, from the reference an error page shows or an answer's `x-request-id`:

```bash
zgrep -h <reference> /var/www/vhosts/app.ampmverse.com/ampm-backups/logs/ampm-api-1-*.log.gz
```

## Paging webhook (Alertmanager)

Alertmanager reads the paging URL from a file (`url_file`), produced from the sops `monitoring` zone by
`decrypt-secrets.sh`. To configure paging for an environment:

1. `cp infra/secrets/examples/monitoring.yaml infra/secrets/production.monitoring.yaml`, set
   `ALERT_WEBHOOK_URL` to the developer's paging webhook (Slack/Discord/PagerDuty/…).
2. Encrypt it: `sops infra/secrets/production.monitoring.yaml` → save as
   `infra/secrets/production.monitoring.enc.yaml` (see [secrets.md](secrets.md)).
3. Deploy. Without this zone the app still deploys and alerts still evaluate, but pages go to a placeholder
   that refuses connections (decrypt-secrets warns loudly) — paging is inert until it is set.

## Test an alert end to end

With a tunnel open, use Alertmanager's own test, or force a condition in a non-production environment (e.g.
stop node-exporter to trip NodeExporterDown after 5m). Confirm the alert shows in Prometheus
(`http://localhost:9090/alerts`), routes through Alertmanager (`http://localhost:9093`), and reaches the
webhook. The local `infra/scripts/smoke-monitoring.sh` proves the wiring (rules load, scrapes work,
Alertmanager is discovered, the collector metric flows) without a real box.
