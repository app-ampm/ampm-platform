# Secrets runbook (feature 6.4, D-051)

Secrets are encrypted with [sops](https://github.com/getsops/sops) + [age](https://github.com/FiloSottile/age)
and committed as ciphertext; the host decrypts them at deploy. The age **private** key lives only on the
host and in the password manager — never in the repo, a log, an image or a test fixture (`.claude/rules/security.md`).

## Layout

- `.sops.yaml` — creation rules; the age **public** key (recipient) every `infra/secrets/*.enc.yaml` is encrypted to.
- `infra/secrets/<env>.<zone>.enc.yaml` — the encrypted secrets, committed. `<env>` ∈ {production, staging}, `<zone>` ∈ {postgres, redis, app, monitoring}.
- `infra/secrets/examples/<zone>.yaml` — plaintext templates listing the keys (placeholders only).
- `infra/scripts/decrypt-secrets.sh <env>` — run on the host at deploy; writes `infra/compose/<env>/{postgres,redis,app}.env`, the minimal `dbmetrics.env` (only `DATABASE_URL` + `PGPASSWORD`, for the db-metrics collector, feature 6.7), and `monitoring-secrets/webhook_url` (the Alertmanager paging URL, chowned to the container uid) — all gitignored.

One file per **trust zone**, so each container loads only the secrets it needs:

| Zone       | Encrypted file              | Consumed by          | Why separate                                                                   |
| ---------- | --------------------------- | -------------------- | ------------------------------------------------------------------------------ |
| postgres   | `<env>.postgres.enc.yaml`   | postgres, pgbackrest | DB + backup tier; must not hold app/provider keys                              |
| redis      | `<env>.redis.enc.yaml`      | redis                | a cache compromise must not leak DB, S3 or app keys                            |
| app        | `<env>.app.enc.yaml`        | api, worker          | app + provider keys; must not hold the raw DB password or the backup cipher    |
| monitoring | `<env>.monitoring.enc.yaml` | Alertmanager         | the paging webhook only (optional; a missing zone never blocks the app deploy) |

## Secret registry

| Secret                                                                                     | Zone                              | Used by                                                                                                                                                                                         | Rotation                                                                                                                  |
| ------------------------------------------------------------------------------------------ | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD` / `PGPASSWORD`                                                         | postgres                          | Postgres auth; pgBackRest + the job_runs recorder                                                                                                                                               | on suspicion; yearly otherwise                                                                                            |
| `DATABASE_URL`                                                                             | postgres, app                     | the app and the backup sidecar; the owner of the tables in the postgres zone, which migrations read                                                                                             | follows `POSTGRES_PASSWORD`                                                                                               |
| `PGBACKREST_REPO1_CIPHER_PASS`                                                             | postgres                          | encrypts the backup repository                                                                                                                                                                  | **never** rotate without re-encrypting the repo (losing it loses the backups)                                             |
| `PGBACKREST_REPO1_S3_KEY` / `_KEY_SECRET`                                                  | postgres                          | pgBackRest → the Mumbai S3 bucket                                                                                                                                                               | yearly; immediately if the IAM user is exposed                                                                            |
| `REDIS_PASSWORD` / `REDIS_URL`                                                             | redis, app                        | Redis auth                                                                                                                                                                                      | yearly                                                                                                                    |
| `AUTH_TOKEN_SECRET`                                                                        | app                               | signs the access tokens of AMPM's own sign-in (D-142)                                                                                                                                           | yearly; at once on suspicion. Nobody is signed out ([below](#change-one-of-ampms-own-three))                              |
| `AUTH_ENCRYPTION_KEY`, with `AUTH_ENCRYPTION_KEY_NUMBER` and `AUTH_ENCRYPTION_KEYS_BEFORE` | app                               | seals the staff's authenticators and the providers' keys of the Developer page; the keys of recovery codes, sign-in codes and guests' links are worked out from it (D-142, D-147, D-364, D-436) | on suspicion, or when somebody who could read it leaves. Nothing sealed is lost ([below](#change-one-of-ampms-own-three)) |
| `MEDIA_SIGNING_SECRET`                                                                     | app                               | signs the 15-minute links to files (D-106)                                                                                                                                                      | yearly; at once on suspicion. Open links go on working ([below](#change-one-of-ampms-own-three))                          |
| `RESTRICTED_STORE_KEY`                                                                     | app                               | seals guests' identity documents (D-392); only once they are set up                                                                                                                             | a key of its own, in the password manager too                                                                             |
| `EDGE_PROXY_SECRET`                                                                        | app, and the portal's `.htaccess` | the web server proves itself to the API with it                                                                                                                                                 | on suspicion ([below](#change-the-others))                                                                                |
| `BOT_CHECK_SECRET`                                                                         | app                               | Cloudflare Turnstile, on the public forms                                                                                                                                                       | on suspicion, in Turnstile's settings                                                                                     |
| `RESEND_WEBHOOK_SECRET`, `RAZORPAY_WEBHOOK_SECRET`                                         | app                               | prove that a report comes from the provider                                                                                                                                                     | on suspicion, on the provider's page                                                                                      |
| `SMTP_USER` / `SMTP_PASSWORD`                                                              | app                               | transactional email (SES)                                                                                                                                                                       | yearly; immediately on exposure                                                                                           |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`                                                  | app                               | payments (when they land)                                                                                                                                                                       | per Razorpay policy; test keys on staging only                                                                            |
| `SENTRY_DSN`                                                                               | app                               | GlitchTip's project key: api/worker error tracking (D-254); optional                                                                                                                            | on a new GlitchTip project; separate DSN per environment                                                                  |
| `ALERT_WEBHOOK_URL`                                                                        | monitoring                        | Alertmanager paging (feature 6.7)                                                                                                                                                               | on channel change or exposure; separate URL per environment                                                               |
| `GITHUB_TOKEN` (the uptime timer)                                                          | Cloudflare Worker                 | `ampm-uptime-timer` starts the uptime check (D-252, [monitoring.md](monitoring.md#the-timer))                                                                                                   | yearly, before it expires; immediately on exposure                                                                        |
| age private key                                                                            | host + password manager           | sops decrypt at deploy                                                                                                                                                                          | on operator change or exposure (re-encrypt every file)                                                                    |

Keep this table current: every new secret gets a row before it ships.

## One-time: the age key

```bash
age-keygen -o /etc/ampm/age.key   # on the host, OUTSIDE the repo checkout; prints the public key (age1...)
```

Put the public key in `.sops.yaml` (`age:`), commit that. Keep the private key at `/etc/ampm/age.key`
(mode 600) and in the password manager — never in the repo checkout. Point sops at it with
`SOPS_AGE_KEY_FILE=/etc/ampm/age.key`. Even if one is ever written inside the checkout it stays protected:
`.gitignore` blocks `age.key`/`*.key`/`*.agekey`, and the CI scan (`docs/tools/scan_secrets.py`) refuses
any `.key` file and any file whose body contains `AGE-SECRET-KEY-`.

## Create or edit a secret file

```bash
cp infra/secrets/examples/app.yaml /tmp/production.app.yaml   # fill real values in /tmp (not in the repo)
# --filename-override makes sops match the .sops.yaml creation rule (the target path ends .enc.yaml), so it
# encrypts to the real age recipient; without it sops matches the /tmp input path and finds no rule.
sops --encrypt --filename-override infra/secrets/production.app.enc.yaml /tmp/production.app.yaml \
  > infra/secrets/production.app.enc.yaml
shred -u /tmp/production.app.yaml                             # remove the plaintext

sops infra/secrets/production.app.enc.yaml                    # later edits: decrypts in your editor, re-encrypts on save
```

Commit only the `*.enc.yaml`.

## Deploy (on the host)

```bash
SOPS_AGE_KEY_FILE=/etc/ampm/age.key infra/scripts/decrypt-secrets.sh production
docker compose -f infra/compose/production/compose.yml up -d
```

`decrypt-secrets.sh` writes `postgres.env`, `redis.env` and `app.env` into the Compose directory (umask 077);
they are gitignored. The deploy workflow (feature 6.6) runs this between fetching the release and starting
the stack.

## Change a secret on the server

On AMPM's server the secrets are the files of [`prod-secrets.sh`](../../deploy/app-ampmverse/prod-secrets.sh) (D-140). It
never shows a value, and writes every change down in `changed.log` beside the files: when, which file, which key. That log
is the record of what was changed when; it stays on the server, not in this public repository.

```bash
T=~/ampm-prod/deploy/app-ampmverse/prod-secrets.sh
cd ~/ampm-prod
C="docker compose -f infra/compose/production/compose.yml -f infra/compose/production/compose.box.yml"
```

### Change one of AMPM's own three

`AUTH_ENCRYPTION_KEY`, `AUTH_TOKEN_SECRET` and `MEDIA_SIGNING_SECRET` are changed with the old one kept beside the new one
(D-480). New things are signed and sealed with the new one, and what the old one signed or sealed still works. Nobody is
signed out, and nobody scans their authenticator again. Not on a day with a wedding.

1. **The new value.** `bash $T renew AUTH_ENCRYPTION_KEY` (or one of the other two). It refuses while the API that runs is
   from before D-480.
2. **`AUTH_ENCRYPTION_KEY` alone: into the password manager**, with its number and the date. Read it with `less` in a
   terminal of your own. Leave the older one there as well, with its number: backups made until today need it.
3. **Start the API and the worker, both at once**, so that neither reads what the other sealed with a key it lacks:

   ```bash
   $C up -d --force-recreate --wait api worker && curl -fsS http://127.0.0.1:7101/health
   ```

   This takes as long as the end of any update, some seconds. The apps ask again by themselves.

4. **`AUTH_ENCRYPTION_KEY` alone: seal again.** The worker does it every night at 02:15 UTC; this does it now, and says
   what still needs an older key:

   ```bash
   docker exec "$($C ps -q api)" node dist/seal-again.js
   ```

5. **Try it.** Sign out and in with an authenticator. Open a photo and a document. On the Developer page, Keys must say
   nothing about keys that can't be read.
6. **Take the old one out**, and start both again as in step 3:

   | Secret                 | When                                                                                  | How                                           |
   | ---------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------- |
   | `MEDIA_SIGNING_SECRET` | after an hour                                                                         | `bash $T forget MEDIA_SIGNING_SECRET`         |
   | `AUTH_TOKEN_SECRET`    | after 30 days, when the last session from before has run out                          | `bash $T forget AUTH_TOKEN_SECRET`            |
   | `AUTH_ENCRYPTION_KEY`  | after 14 days, when the last backup from before is gone, and once nothing hangs on it | `bash $T forget AUTH_ENCRYPTION_KEY <number>` |

**What hangs on an older encryption key.** Everything sealed moves to the new one in step 4. Two things can't: a recovery
code is only known by its hash, and a guest's link is worked out from the key it was made with. `forget` asks the API and
refuses while either is left. That is no harm: the older key stays in `app.env` as long as it is needed. Guests' links end
with their wedding. Recovery codes go when they are used, or when a colleague's sign-in is set up anew.

**When somebody else may have the old one**, don't wait. After step 4:

- `AUTH_TOKEN_SECRET` and `MEDIA_SIGNING_SECRET`: `forget` at once. The first signs everybody out.
- `AUTH_ENCRYPTION_KEY`: set up the sign-in of everybody on the team anew (Team, the colleague, Reset sign-in), which also
  replaces their recovery codes. Paste the providers' keys of the Developer page again, new ones from each provider. Then
  `AMPM_FORGET_ANYWAY=yes bash $T forget AUTH_ENCRYPTION_KEY <number>`. A guest's link from before still opens for whoever
  has it; the team can no longer show it, and the next message to that household brings a new one. Follow
  [breach.md](../../deploy/app-ampmverse/runbooks/breach.md) as well.

**Going back to an earlier version.** One from before D-480 can't open what was sealed since the change.
`roll-back-prod.sh` refuses it, unless it is run with `AMPM_WITHOUT_KEYS=yes`: AMPM then runs, but nobody can sign in with
an authenticator until a newer version is back.

**A backup from before the change** is sealed with the older key. After restoring one, run step 4 again. If the older key
was taken out meanwhile, put it back first: in `app.env`, `AUTH_ENCRYPTION_KEYS_BEFORE=<number>:<key>` from the password
manager, several of them with a space between.

### Change the others

| Secret                          | How                                                                                                                                                                                                                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The API's own database password | `bash ~/ampm-prod/deploy/app-ampmverse/app-db-user.sh`, then step 3                                                                                                                                                                                         |
| The database owner's password   | Take `POSTGRES_PASSWORD`, `PGPASSWORD` and `DATABASE_URL` out of `postgres.env`, run `bash $T init`, give the role the same password (`\password ampm` in psql) and start `postgres`, `pgbackrest`, `api` and `worker` again. Sign-in stops for that minute |
| `REDIS_PASSWORD`                | Take it out of `redis.env` and `REDIS_URL` out of `app.env`, run `bash $T init`, and start `redis`, `api` and `worker` together                                                                                                                             |
| `EDGE_PROXY_SECRET`             | Take it out of `app.env`, run `bash $T edge <the portal's .htaccess>`, then step 3 at once: until then the API counts every visitor as one                                                                                                                  |
| A provider's key                | Make a new one on the provider's page, paste it on the Developer page (or `bash $T set app <KEY>`, then step 3), try it, and only then end the old one there                                                                                                |
| `PGBACKREST_REPO1_CIPHER_PASS`  | **Never** by itself: it opens every backup made so far. It goes with a new repository of backups                                                                                                                                                            |

## Change a secret kept with sops

A value duplicated across zones must change in every file that holds it, or the app keeps the stale copy
and fails to connect after redeploy. The split duplicates two: the DB password (postgres zone AND the app
zone's `DATABASE_URL`) and the Redis password (redis zone AND the app zone's `REDIS_URL`).

1. Change it at the source (the DB, the IAM user, the provider). For AMPM's own three, do as above by hand: the old value
   goes into `AUTH_TOKEN_SECRET_BEFORE`, `MEDIA_SIGNING_SECRET_BEFORE` or `AUTH_ENCRYPTION_KEYS_BEFORE` (as
   `<number>:<key>`, with `AUTH_ENCRYPTION_KEY_NUMBER` one higher) in the same edit.
2. Edit every zone file that holds it with `sops`, and commit:
   - DB password → `<env>.postgres.enc.yaml` (`POSTGRES_PASSWORD`, `PGPASSWORD`, `DATABASE_URL`) **and** `<env>.app.enc.yaml` (`DATABASE_URL`).
   - Redis password → `<env>.redis.enc.yaml` (`REDIS_PASSWORD`) **and** `<env>.app.enc.yaml` (`REDIS_URL`).
   - Anything else → its single zone file.
3. Re-deploy (decrypt + `up -d`); verify the app connects. The commit is the record of the change.

## CI guard

`docs/tools/scan_secrets.py` runs in CI (the `secrets-scan` job). It reuses the transcript redactor's
detector over every tracked file and refuses any plaintext-secret file by location, so no plaintext secret
can be committed. Run it locally before pushing: `python3 docs/tools/scan_secrets.py`.
