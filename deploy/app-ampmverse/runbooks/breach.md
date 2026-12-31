# A personal data breach (HF-G13)

Use this runbook when personal data AMPM holds may have reached someone who should not have it. That includes the hotel information form's contributors and the contacts they name, as well as staff, clients, leads, wedding guests and the drivers and vendors of a wedding. AMPM is the data fiduciary under the Digital Personal Data Protection Act 2023, so AMPM tells the Board and the people affected, not its processors.

**Counsel confirms the legal steps (HF-G2).** The time limits below are how this runbook reads the DPDP Rules 2025 and CERT-In's directions of April 2022. Counsel confirms them, the wording of each notice, and where to file, before real hotels get links. Until then, call counsel at step 3 of any real breach.

## What counts

A breach is any unauthorised processing, disclosure, alteration, loss of access to or destruction of personal data that compromises its confidentiality, integrity or availability. A suspected one is handled as a real one until shown otherwise. Examples:

- the database, a backup, a dump or the media store copied off the box;
- a staff account used by someone else, or an export sent to the wrong person;
- a hotel form link forwarded or posted where strangers can open it. Anyone with the link sees the shared draft: the contributors' names and designations and the named contacts' details;
- an email to the wrong hotel, or a merge notice to the wrong named contact;
- a lost laptop or phone that holds a signed-in session;
- data deleted or corrupted with no backup to restore it from.

## Who does what

Fill the names in before the first real wedding, print this page, and keep it with [the paper for a wedding day](../../../docs/wedding-day-on-paper.md). One person can hold two of these, but whoever contains it does not also write to the people.

| Part                   | Does                                                                                | Name and number |
| ---------------------- | ----------------------------------------------------------------------------------- | --------------- |
| Whoever notices        | Tells the lead at once, day or night, and touches nothing                           | anybody         |
| The lead               | Decides, keeps the timeline, and signs the notices. AMPM's privacy contact          |                 |
| The technical contact  | Contains it, keeps the evidence and answers what, whose and how many (steps 1 to 3) |                 |
| A Super Admin          | Switches accounts off, and reads the audit log                                      |                 |
| Counsel                | Says which reports apply, and signs off each notice                                 |                 |
| Whoever runs a wedding | Rings its family, when a wedding's guests are in it                                 |                 |

## 1. Contain (first hour)

Do what fits the cause, without waiting for the full picture.

| Cause                                                                                           | Contain with                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A hotel form link in the wrong hands                                                            | Reissue the request's link ([link support](hotel-form-links.md#reissue)): the old link stops and every session on it ends. Revoke the request instead if the hotel no longer needs it                                                                                                                                                                                     |
| The hotel form being abused, or the cause unknown                                               | The kill switch: set the form's mode to **off** ([abuse and the kill switch](hotel-form-abuse.md#the-kill-switch)). Every form route answers 404 and no form email goes out                                                                                                                                                                                               |
| A staff account misused                                                                         | A Super Admin sets the staff user's status to disabled, which ends every session it holds. Before it is enabled again, the person resets their password, and a Super Admin resets their authenticator; each reset also ends sessions                                                                                                                                      |
| A file with guests' names sent to the wrong person: a rooming list, the drivers' list, a report | Ask whoever has it to delete it and to say so in writing. Find which file it was and whose names it holds (step 3). Where somebody took it who should not have, switch their account off as below                                                                                                                                                                         |
| A phone of the team lost or stolen                                                              | A Super Admin sets the account to disabled, which signs the phone out. What it keeps of a wedding is encrypted, cannot be opened once 72 hours passed without reaching AMPM, and is wiped the next time it does. Ask the owner to lock and erase it from Apple's or Google's own page too. Then the account is enabled again, with a new password and a new authenticator |
| A guest's link in the wrong hands                                                               | On the wedding's "Household links", make a new link or stop the one there: the old one stops at once, and what was opened with it ends. A link for a whole wedding is under "Shared links"                                                                                                                                                                                |
| A secret exposed (database, Redis, Resend, Turnstile, the backup cipher)                        | Rotate it: [production-setup.md §2](../production-setup.md#2-secrets-d-140). The database password also needs `ALTER ROLE`; Turnstile's old secret works for two more hours                                                                                                                                                                                               |
| The box itself compromised                                                                      | Take the sites off the internet in Plesk (suspend the domain), keep the box running for evidence, and plan a rebuild on a fresh host                                                                                                                                                                                                                                      |

## 2. Keep the evidence

Never delete or edit anything that shows what happened.

- `audit_events` is append-only: it records who did what, when and from which address.
- The hotel form's own history is in `hotel_info_request_events`.
- `ampm-backups/logs` keeps 90 days of the containers' logs, and a release keeps what is new before it replaces a container ([production-setup.md](../production-setup.md), "The logs"). Copy that folder too, before its files age out. What the containers hold now:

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

To see which files were taken from AMPM in the last week, by whom, and how many people they name. Every one is written down, and so is every opening of what only a few may read:

```bash
docker exec -i ampm-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
BEGIN READ ONLY;
SELECT a.occurred_at, u.name AS who, a.action, a.entity_type, a.entity_id, a.ip_address,
       coalesce(a.after_json->>'guests', a.after_json->>'rowCount') AS people_or_rows
FROM audit_events a LEFT JOIN users u ON u.id = a.actor_user_id
WHERE a.action IN ('export', 'restricted_read') AND a.occurred_at > now() - interval '7 days'
ORDER BY a.occurred_at DESC;
ROLLBACK;
SQL
```

A rooming list is kept as it was taken, so whose names it holds can be read afterwards, even if the rooms have changed since. Put the `entity_id` from above in place of the zeros:

```bash
docker exec -i ampm-postgres-1 sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
BEGIN READ ONLY;
SELECT f.name AS household, g.first_name, g.last_name
FROM guests g JOIN family_groups f ON f.id = g.family_group_id
WHERE g.id::text IN (
  SELECT jsonb_array_elements_text(room->'guestIds')
  FROM rooming_lists l, jsonb_array_elements(l.rooms_json) room
  WHERE l.id = '00000000-0000-0000-0000-000000000000')
ORDER BY 1, 2;
ROLLBACK;
SQL
```

Of any other file only the count is kept: take the same file again to see whose names it holds now.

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

### What to write

Drafts, for counsel to sign off. Fill in what stands in brackets, and leave out what is not known yet rather than guess.

**To each person, by email or message:**

> Dear [name],
>
> On [day] at [time] a list with your [name, room and dates of stay] was sent to somebody who should not have it. We found out on [day] at [time], and [the file was deleted / the account was closed] by [time].
>
> The list did not have your [phone number, identity document or payment details]. You might [get a call or a message from somebody who knows where you are staying]. AMPM never asks for a password, a code or a payment that way. If it happens, please tell us.
>
> We are sorry. If you want to know more, or want us to correct or erase what we hold of you, write to [address] or ring [name] on [number].
>
> AMPM

**To the family of the wedding, by phone first:** what was on the list, how many of their guests are on it, that AMPM writes to each of them itself, and by when.

**To the Board, first report:** what happened; when it happened and when AMPM knew; which kinds of data and of how many people; where it went; what it may lead to; what was done so far, with times; who answers for AMPM, with a number.

**To CERT-In, for a cyber incident:** the time, the systems and addresses touched, what was seen, what was done, and a contact. Their form asks for the rest.

## 5. Recover and record

- Fix the cause, ship the fix, and check it on production.
- Restore anything lost from backups: [production-setup.md §5](../production-setup.md#5-backups-and-restore-d-139).
- Write a dated note in the vault: what happened, how it was noticed, what was done, the notices sent, and the follow-ups. Personal data stays out of it: name the request reference and the counts, never the people.
- Record a decision (`python3 docs/tools/new_decision.py`) for any lasting change in how AMPM works.
- Keep the evidence for as long as counsel advises (CERT-In asks for 180 days of logs).

## Drills

Walk this page once a year, and before the first wedding of a season. A drill uses a copy with made-up people, never production.

| Day                                 | What was played                                                                                                                                | How it went                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 27 December 2026 (gate G4, AC-27.4) | A rooming list with three made-up guests, taken by one of the team and sent to the wrong person. On a local copy, by the developer with Claude | Who took it, when and from where was found with the query above; the account was off and its sign-in refused on every page within a minute; whose names it held was read from the kept list; the notices above were written for it. A phone holding a wedding was then "lost": with its account disabled it signed itself out in 48 seconds and its wedding file was gone. **Found and put right:** the runbook had no roles, no words for a notice, and nothing for a guest file or a lost phone. **Not played:** ringing the real people, because the names above are still empty |
