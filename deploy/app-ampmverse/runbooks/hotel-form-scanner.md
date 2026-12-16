# The virus scanner is down (HF-G13)

Every file a hotel sends through the form, and every upload staff make, is streamed to ClamAV and kept only if it comes back clean. How the scanner runs, its limits and its smoke test are in [production-setup.md, "Antivirus"](../production-setup.md#antivirus). This runbook is what to do when it stops answering.

## How you find out

**Nothing alerts on a scanner outage.** The worker tells staff about the disk and the SMS cap, but not about the scanner, and the Prometheus rules do not run on this box. You learn of it from:

- a hotel or a colleague reporting that uploads fail;
- `clamav` or `freshclam` not healthy in `docker ps`, worth a look after every deploy (`redeploy-prod.sh` reports the scanner's health at its end);
- `storage.av_scan.unavailable` lines in the API's log (the check below).

## What people see

Uploads fail closed: nothing is stored unscanned.

- **On the hotel form,** a photo or document fails with "The virus scanner is unavailable, so the file was not stored. Try again in a minute." The file is not refused: the page may send it again, and the hotel's answers and other files are untouched.
- **In the staff app,** a gallery photo or a document upload gets the same 503 and message.
- **Everything else works,** the form's sections, submit and review included. The API starts and serves without the scanner.

A file refused as a threat is different: it gets "The file failed the antivirus scan and was not stored". That is the scanner working, not an outage.

## Check

On the box, from `~/ampm-prod`:

```bash
C="docker compose -f infra/compose/production/compose.yml -f infra/compose/production/compose.box.yml"
docker ps --format '{{.Names}} {{.Status}}' | grep -E 'clamav|freshclam'
$C exec -T clamav sh -c 'echo VERSION | nc -w 5 127.0.0.1 3310'
$C logs --tail=50 clamav freshclam
docker logs --since 1h ampm-api-1 2>&1 | grep -cE 'storage.av_scan.(unavailable|no_verdict)'
```

- `clamav` healthy and `VERSION` answering: the scanner is up. If uploads still fail, look in the API's log for `storage.av_scan.no_verdict`: a file longer than clamd's 32M stream limit gets no verdict (no hotel form file is that large).
- `clamav` restarting or unhealthy: clamd is its container's main process, so a crash or an out-of-memory kill restarts it. Check the memory (`free -m`): clamd needs about 1 GB, and 1.5 GB is its limit.
- `freshclam` unhealthy: the daily signatures are over three days old because updates fail, often a CDN cool-down after HTTP 429. Scanning still works on the old signatures. Its logs say when it will retry.

## Fix

1. Restart the scanner: `$C up -d clamav`, then wait about 10 seconds for it to load the signatures. Run `VERSION` again.
2. If it will not start, read its log, then recreate the pair: `$C up -d --force-recreate freshclam clamav`. clamd starts once freshclam has checked the signatures (about a minute). Never remove the `ampm_clamav-db` volume by hand: a fresh download is 113 MB and can draw a CDN cool-down.
3. If memory is short, find what is using it (`docker stats --no-stream`) before restarting anything else. Other tenants share this box.
4. Run the EICAR smoke test from production-setup.md, then upload one photo to a test hotel's gallery to prove the API reaches clamd.

## While it is down

- Tell the Hotel team, so they can tell a hotel that calls to send its files again later. No hotel data is lost: answers save without the scanner.
- If the outage will last hours and hotels are actively filling the form in, leave the form on. Only files wait. Turn the form off ([the kill switch](hotel-form-abuse.md#the-kill-switch)) only if something else is wrong too.
- Never switch the API to the stub scanner in production: `env.ts` refuses it, and `redeploy-prod.sh` stops when `AV_PROVIDER: clamav` is missing.

## After

Write a dated note in the vault: when it started and ended, the cause, and how many uploads failed (the count of `storage.av_scan.unavailable` in the API's log over that time).
