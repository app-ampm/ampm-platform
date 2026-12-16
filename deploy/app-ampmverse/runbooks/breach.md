# A personal data breach (HF-G13)

Use this runbook when personal data AMPM holds may have reached someone who should not have it. That includes the hotel information form's contributors and the contacts they name, as well as staff, clients, leads and guests. AMPM is the data fiduciary under the Digital Personal Data Protection Act 2023, so AMPM tells the Board and the people affected, not its processors.

**Counsel confirms the legal steps (HF-G2).** The time limits below are how this runbook reads the DPDP Rules 2025 and CERT-In's directions of April 2022. Counsel confirms them, the wording of each notice, and where to file, before real hotels get links. Until then, call counsel at step 3 of any real breach.

## What counts

A breach is any unauthorised processing, disclosure, alteration, loss of access to or destruction of personal data that compromises its confidentiality, integrity or availability. A suspected one is handled as a real one until shown otherwise. Examples:

- the database, a backup, a dump or the media store copied off the box;
- a staff account used by someone else, or an export sent to the wrong person;
- a hotel form link forwarded or posted where strangers can open it. Anyone with the link sees the shared draft: the contributors' names and designations and the named contacts' details;
- an email to the wrong hotel, or a merge notice to the wrong named contact;
- a lost laptop or phone that holds a signed-in session;
- data deleted or corrupted with no backup to restore it from.

## 1. Contain (first hour)

Do what fits the cause, without waiting for the full picture.

| Cause                                                                    | Contain with                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A hotel form link in the wrong hands                                     | Reissue the request's link ([link support](hotel-form-links.md#reissue)): the old link stops and every session on it ends. Revoke the request instead if the hotel no longer needs it                                                |
| The hotel form being abused, or the cause unknown                        | The kill switch: set the form's mode to **off** ([abuse and the kill switch](hotel-form-abuse.md#the-kill-switch)). Every form route answers 404 and no form email goes out                                                          |
| A staff account misused                                                  | A Super Admin sets the staff user's status to disabled, which ends every session it holds. Before it is enabled again, the person resets their password, and a Super Admin resets their authenticator; each reset also ends sessions |
| A secret exposed (database, Redis, Resend, Turnstile, the backup cipher) | Rotate it: [production-setup.md §2](../production-setup.md#2-secrets-d-140). The database password also needs `ALTER ROLE`; Turnstile's old secret works for two more hours                                                          |
| The box itself compromised                                               | Take the sites off the internet in Plesk (suspend the domain), keep the box running for evidence, and plan a rebuild on a fresh host                                                                                                 |

## 2. Keep the evidence

Never delete or edit anything that shows what happened.

- `audit_events` is append-only: it records who did what, when and from which address.
- The hotel form's own history is in `hotel_info_request_events`.
- Container logs are lost when a container is recreated, so save them before any redeploy:

  ```bash
  ts=$(date -u +%Y%m%dT%H%M%SZ); mkdir -p ~/ampm-prod-state/incident-$ts
  for c in ampm-api-1 ampm-worker-1 ampm-web-1; do docker logs --since 168h "$c" > ~/ampm-prod-state/incident-$ts/$c.log 2>&1; done
  chmod -R go-rwx ~/ampm-prod-state/incident-$ts
  ```

- Plesk keeps the web server's access logs for each domain under Logs. Download the days that matter before they rotate.
- Write a timeline as you go (UTC and IST): when it was noticed, by whom, and each step taken.

These copies hold personal data. They stay on the box or in AMPM's encrypted storage, never in the repository, the vault or a chat.

## 3. Assess (within 24 hours)

Answer each question in the timeline note:

- What data, and whose? Name the tables, files or emails, and count the people.
- Is any of it sensitive? Mobile numbers, IP addresses, identity documents, payment or bank details, guest data.
- Was it read, copied, changed or lost, and is it still exposed?
- What could happen to the people: fraud, phishing, embarrassment, impersonation of a hotel?

To count the hotel form people on one request:

```bash
docker exec -i ampm-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
BEGIN READ ONLY;
SELECT r.reference, count(p.id) AS people
FROM hotel_info_requests r LEFT JOIN hotel_info_request_people p ON p.request_id = r.id AND p.deleted_at IS NULL
WHERE r.reference = 'HIR-2026-0000'
GROUP BY 1;
ROLLBACK;
SQL
```

## 4. Report

| To                                 | When                                                                                                                     | What                                                                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Data Protection Board of India | Without delay, then a full report within 72 hours of becoming aware (DPDP Rules 2025, rule 7)                            | First: what happened, when, how far it reached and the likely impact. Within 72 hours: the facts, the cause, what was done to limit it, who was responsible if known, the steps taken against a repeat, and the notices sent to the people affected |
| Each person affected               | Without delay, in plain language, by email (or their mobile for a hotel contributor)                                     | What happened and when, what data, the likely consequences, what AMPM has done, what they can do to protect themselves, and who at AMPM to contact                                                                                                  |
| CERT-In                            | Within 6 hours of noticing, for a cyber incident such as a compromised box, account or data leak (April 2022 directions) | Their incident form, by email to incident@cert-in.org.in                                                                                                                                                                                            |
| The hotel                          | With the people's notices, when its link or its people's data was involved                                               | The same facts, and that its link has been reissued or revoked                                                                                                                                                                                      |

Counsel confirms which of these apply and signs off on each notice before it goes. Resend, Cloudflare, Hostinger and the off-box backup service are processors: if one of them reports a breach to AMPM, this runbook still applies, and AMPM does the reporting.

## 5. Recover and record

- Fix the cause, ship the fix, and check it on production.
- Restore anything lost from backups: [production-setup.md §5](../production-setup.md#5-backups-and-restore-d-139).
- Write a dated note in the vault: what happened, how it was noticed, what was done, the notices sent, and the follow-ups. Personal data stays out of it: name the request reference and the counts, never the people.
- Record a decision (`python3 docs/tools/new_decision.py`) for any lasting change in how AMPM works.
- Keep the evidence for as long as counsel advises (CERT-In asks for 180 days of logs).
