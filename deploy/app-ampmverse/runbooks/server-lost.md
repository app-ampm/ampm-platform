# AMPM is down, or its server is gone

For the server AMPM runs on today, the shared Plesk box of [production-setup.md](../production-setup.md). [rebuild.md](../../../infra/runbooks/rebuild.md) and [incident.md](../../../infra/runbooks/incident.md) in `infra/runbooks/` are written for a server of AMPM's own, and their paths, secrets and backups are not this one's.

Who to call, which logins open what, and the clients' telephone numbers are not in this repository. They are on the private sheet **If AMPM is down** in the vault. Keep a printed copy: the vault is no help when the laptop is the thing that is lost.

## 1. The first ten minutes

1. **Is a wedding live?** Then call the project lead now. They decide whether the team goes over to paper ([wedding-day-on-paper.md](../../../docs/wedding-day-on-paper.md)). The team's phones keep the day's lists and send what was changed once the server answers again.
2. **Find out what is down.** From any computer:

   ```bash
   curl -sS -m 10 https://app.ampmverse.com/_api/health; echo
   ssh -i ~/.ssh/ampm_test_vps -o ConnectTimeout=10 app_ampmverse@31.97.62.74 'uptime; df -h / | tail -1; docker ps --format "{{.Names}}  {{.Status}}"'
   ```

   | What you see                                                 | What it is                    | Go to                                                                          |
   | ------------------------------------------------------------ | ----------------------------- | ------------------------------------------------------------------------------ |
   | `/health` names a part that is down, and SSH works           | One part of AMPM stopped      | [Section 3](#3-the-server-is-there-but-ampm-doesnt-answer)                     |
   | `/health` gives 502 or 503 and SSH works                     | The API or Plesk stopped      | [Section 3](#3-the-server-is-there-but-ampm-doesnt-answer)                     |
   | `/health` is well, but the data is wrong                     | A bad change, not a lost disk | [restore.md](../../../infra/runbooks/restore.md), section 4 here for the paths |
   | Neither answers, and the provider's panel shows the server   | It is off, or cut off         | Start it in the panel; ask the provider's support                              |
   | Neither answers, and the provider says that the disk is gone | The server is lost            | [Section 4](#4-the-server-or-its-disk-is-lost)                                 |

3. **Write down the time.** The clients' message, the report afterwards and, if personal data may have got out, [breach.md](breach.md)'s 72 hours are all counted from it.

## 2. Telling people

Tell them within 30 minutes when it isn't back by then, and again when it is. One person sends, from a telephone, because AMPM's own messages go out from the server that is down.

| Who                                    | How                                     | When             |
| -------------------------------------- | --------------------------------------- | ---------------- |
| Couples whose wedding is within 7 days | A call from their PM                    | At once          |
| The team                               | The team's group                        | At once          |
| Other clients                          | WhatsApp from their PM                  | After 30 minutes |
| Hotels with an open information form   | Email from the hotel team's own mailbox | After 2 hours    |

> Hello <name>, the AMPM app is not reachable at the moment. We are working on it and your wedding's details are safe with us. If you need anything now, please call <PM> on <number>. I'll write again by <time>.

> Hello <name>, the AMPM app works again. If something you entered today between <time> and <time> is missing, please tell us and we will put it back.

Send the second one only after the check in [section 5](#5-check-it-before-you-say-that-it-works). Don't say that nothing is lost before you know the time of the last copy.

## 3. The server is there, but AMPM doesn't answer

On the server, from `~/ampm-prod`:

```bash
C="docker compose -f infra/compose/production/compose.yml -f infra/compose/production/compose.box.yml"
$C ps                                  # what is up, unhealthy or restarting
$C logs --tail=80 api worker postgres redis | cut -c1-400
df -h /; free -m
```

- **A part is stopped or unhealthy:** `$C up -d --wait <its name>`, then look at its log.
- **After an update:** `bash deploy/roll-back-prod.sh` says what it can go back to.
- **The disk is full:** production-setup.md, section 6.
- **Everything is up, and `curl -s http://127.0.0.1:7101/health` is well, but the address from outside is not:** it is Plesk (nginx or Apache), the certificate or DNS. Its services are started again in Plesk, under Tools & Settings, Services Management.
- **The whole server was started again:** the containers start by themselves. Give them five minutes; the virus scanner is last.

## 4. The server, or its disk, is lost

### Where every copy is

| What                                                       | On the server                                                | Off the server                                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| The whole disk, once a day                                 |                                                              | The provider's backup, in its panel                                                 |
| The database, to the last minute                           | `ampm-backups/pgbackrest-prod` (encrypted)                   | In the provider's backup, as it was at that time                                    |
| The database, before each update                           | `ampm-backups/pgdump`, 14 days                               | The same                                                                            |
| Photos and documents                                       | `ampm-prod-storage`, and 14 nights in `ampm-media-snapshots` | The same                                                                            |
| Secrets                                                    | `ampm-prod-secrets/*.env`                                    | The same, and those of the list below in the password manager                       |
| The code, the containers' recipe and the server's settings | `ampm-prod`                                                  | GitHub                                                                              |
| `compose.box.yml` and the two `.htaccess`                  | `ampm-prod/infra/…`, `httpdocs`                              | Their examples in `deploy/app-ampmverse` and `deploy/site-ampmverse`                |
| Addresses (DNS)                                            |                                                              | The domain's registrar ([test-deploy.md](../../../docs/engineering/test-deploy.md)) |

**These secrets can't be made anew**, so they belong in the password manager too. Each line names the file and what is lost without it:

- `postgres.env`: `PGBACKREST_REPO1_CIPHER_PASS`. No backup of the database can be read.
- `app.env`: `AUTH_ENCRYPTION_KEY`, with `AUTH_ENCRYPTION_KEY_NUMBER` and `AUTH_ENCRYPTION_KEYS_BEFORE` once it was changed. Nobody's authenticator works any more, and the providers' keys of the Developer page have to be pasted again.
- `app.env`: `RESTRICTED_STORE_KEY`, once identity documents are switched on. They can't be opened.

Every other one is made new by `prod-secrets.sh init`, or fetched from its provider's page. New ones sign everybody out once and end the links that are open.

### A. The provider puts the disk back (first choice)

1. In the provider's panel, restore the newest daily backup to this server, or to a new one of the same size. Write down the time that the backup was made: everything after it is lost.
2. **A new server has a new address.** At the domain's registrar set the `A` records of `app` and `site` to it. They reach everybody within their TTL.
3. Start it and do [section 3](#3-the-server-is-there-but-ampm-doesnt-answer)'s look. PostgreSQL repairs itself from its own log at the start; that takes a minute or two.
4. If the database doesn't start, its disk copy was made in the middle of a write. Restore it from pgBackRest, whose copies are whole:

   ```bash
   $C stop api worker postgres pgbackrest
   $C --profile restore run --rm restore        # to the last minute that the copy holds
   $C up -d --wait postgres
   $C exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Atc "SELECT pg_is_in_recovery()"'   # f when done
   $C up -d --wait
   ```

5. If that fails too, restore the newest file of `ampm-backups/pgdump`, as in B, step 6.

### B. A new, empty server

Only when the provider has no backup that can be used, or the account itself is lost. What you need: the secrets above, a copy of `ampm-backups` or one dump file, and a copy of `ampm-prod-storage`. Without a copy of the database there are no accounts and no weddings to bring back, only an empty AMPM.

1. **Rent it:** Ubuntu 24.04, 4 processors, 16 GB of memory, 200 GB of disk, in Mumbai, with Plesk and Docker.
2. **Make the two sites** in Plesk, `app.ampmverse.com` and `site.ampmverse.com`, with the system user `app_ampmverse`, SSH, and a Let's Encrypt certificate each. Point the `A` records at the new address first, or the certificates are refused.
3. **Send the code** from a checkout of the commit that ran: production-setup.md, section 3, step 1. The Developer page's last entry, or the newest merged pull request marked live in the vault, names it.
4. **The settings and folders:** steps 2 and 3 there. **The secrets:** `~/bin/prod-secrets.sh init`, then put the ones that can't be made anew over what it made, before anything is started.
5. **With a copy of pgBackRest's folder:** put it into `ampm-backups/pgbackrest-prod`, give it to uid 999, and restore as in A, step 4.
6. **With a dump alone:** start only the database (`$C up -d --wait postgres`), then:

   ```bash
   $C exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE ROLE ampm_app NOLOGIN"'
   $C exec -T postgres sh -c 'pg_restore --exit-on-error --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < <the newest>.dump
   ```

   The dump gives rights to the role `ampm_app` and doesn't make it, so an empty server needs that first line. AMPM starts as the tables' owner; run `deploy/app-ampmverse/app-db-user.sh` once it runs, and the API has its own user again.

7. **The files:** copy them into `ampm-prod-storage`, owned by uid 1000.
8. **Start AMPM:** `bash deploy/redeploy-prod.sh`. It builds, applies what is missing, starts everything and waits until it is well.
9. **The web:** production-setup.md, section 3, step 7, with both `.htaccess` files and section 7's limits in Plesk.
10. **The night's copy of the files:** put `backup-media.sh`'s line into the user's cron again. The line is in the script's header.

## 5. Check it before you say that it works

1. `curl -s https://app.ampmverse.com/_api/health` says that every part is well.
2. Sign in as a Super Admin with the authenticator, as a team member, and as the test client.
3. Open the newest wedding, a hotel's photos and one document.
4. Find the last thing that is there: the newest entry in the activity log. **Everything after its time is lost.** That is the time to give to the PMs.
5. Send a message to yourself from Settings, and see that it arrives.
6. `$C logs --tail=30 pgbackrest` shows a new backup, and the next morning no Super Admin has the message that one is missing.
7. Payments: compare the provider's list since that time with AMPM's. A payment that AMPM doesn't know is sent again from the provider's page (Webhooks), or recorded by hand.

## 6. Afterwards

- Write into the vault what happened, what noticed it, how long each step took, and how much was lost.
- Whatever was done by hand and isn't on this page goes onto it the same day.

## Rehearsals

Once a quarter, on a machine that isn't this one, with section 5 as the test. Write down how long it took and how much was lost.

| When             | What                                                                                                                                                                                      | Result                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Every change     | CI backs the database up, destroys it, and restores it to a chosen minute (`infra/scripts/smoke-restore.sh`)                                                                              | Runs in CI                                                                   |
| 31 December 2026 | Section 4 B, step 6, on a scratch database server with made-up data: the dump restored, the migrations up to date, AMPM started on it as the API's own user, a sign-in and the leads read | Works, under a minute. It found the missing role in the first line of step 6 |
