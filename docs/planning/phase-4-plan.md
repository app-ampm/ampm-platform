# Phase 4 plan: the wedding day, and closing a wedding

**Date:** 26 December 2026 · **For:** the developer (AMPM's one-person team with Claude Code, D-012) · **Status:** agreed on 26 December 2026 with its order and its defaults (D-399). Built on one branch, a commit for each slice, and merged once. Gate G4: section 9. Switched off until AMPM's own walk on real phones.

Phase 4 takes a wedding from "everything is booked and the guests are on their way" to "the day went well, the accounts are settled and the wedding is closed". The team runs the day from the app, with or without a signal. The family then reads its wedding for three months, and AMPM archives it.

| | |
|---|---|
| Modules | 7, built one after another |
| Slices | 30, a commit each, in one pull request |
| New tables | 15: the 12 left in the data model and 3 it lacks |
| Screens | 10: 2 for the family, 8 for the team. Six pages that exist gain a part |
| Flows | 9 (the wedding day), 10 (closing), 12 (the family's last three months) |
| Ends at | Gate G4: a simulated wedding day run on real phones, partly without a signal, and closed |

The audit was taken on `main` at `8f491881`. It read the design package, AMPM's own answers, the Festival Night boards and the code, and ran the real permission and status rules on wedding-day cases. No tests were run, and no wedding or guest data on production was looked at.

## 1. Where it stands

**Already built and reused**

- The statuses of a wedding, a function's readiness, a room and an incident, with rules for who may move them (`packages/policy`).
- The family's read-only window after a wedding closes, and the refusal of changes to a closed wedding. Both work already; nothing closes a wedding yet.
- The arrivals page, finding any guest, rooms with who sleeps in them, cars, and headcounts per function (Phase 3).
- A vendor's work accepted and marked finished, invoices, payments and costs (Phase 2).
- Tasks, the team's calendar and home pages, files, versions shown to people, and the list of work a large change touches.
- The page Clean-ups, where a Super Admin says yes before anything old is deleted.
- Comment threads that already know incidents. Notices in the app and by email; push is built and off.
- Rules for tighter monitoring on a wedding day, which wait for the app to say that a wedding is live.
- The offline trial of sprint 2: how waiting changes are put in order and sent once.

**Not built:** the 15 tables, their API, the 10 screens, and anything that works without a signal.

**What would go wrong if we only added tables and screens**

| # | Found | Fixed in |
|---|---|---|
| 1 | A team member's sign-in ends 12 hours after they signed in, even while they are using the app. Someone who signs in at 10:00 is signed out at 22:00, in the middle of the Sangeet. | 4d |
| 2 | Whatever is kept on a phone must be wiped at sign-out. With item 1, updates still waiting for a signal would be lost. | 4d |
| 3 | The phone app keeps nothing today, and the trial's store is not encrypted. Encryption needs a new build of the app; it cannot be sent over the air. | 4a |
| 4 | A wedding stops at "getting ready". No code moves it to ready, live, closing or closed. | 5a, 6c |
| 5 | There is no way back. A wedding or a function set live by mistake stays live, and a ready wedding cannot return to getting ready. | 5a |
| 6 | Only the wedding's Project Manager can mark a wedding ready, start its closing, or end a function. If they are ill that day, not even a Super Admin can. | 5a, 6c |
| 7 | A problem solved on the spot cannot be written down as solved. It must first be given to someone, who must start it. | 3a |
| 8 | An incident that was escalated cannot be given to anyone, one that comes back cannot be reopened, and a Super Admin can neither escalate nor resolve one that is somebody else's. | 3a |
| 9 | Nobody can ask for a readiness exception. The rule says "request only", which grants nothing. | 1b |
| 10 | Checking a guest in at a function has no place to be kept. Writing it on their reply would change the numbers given to the hotel, and hospitality may not change replies. | 5d |
| 11 | A room checked in by mistake cannot be put back. | 5e |
| 12 | Hospitality, vendor and finance staff may tick their own item of the closing list but may not read the list. | 6c |
| 13 | Checklist items, cues, shifts, artists, production items, lost property and final accounts have statuses but no rules for who may move them. | 1 to 3, 6 |
| 14 | The "no updates while a wedding is live" switch guards a GitHub workflow. Production is updated with `deploy/redeploy-prod.sh`, which does not look at it. | 7b |
| 15 | On the day an alarm reaches only people who have the app open or read their email. Push is off, and there is no SMS or calling service. | 3a, and section 7 |

Items 5 to 9 and 11 to 13 were confirmed with the generated rules themselves. They change `docs/permission-matrix.md`, so each goes in its slice with the regenerated matrix.

## 2. The order, and why it differs from the build plan

| # | Module | Slices | Tables | Screens |
|---|---|---|---|---|
| 1 | Is every function ready? | 5 | 5 | 2 |
| 2 | Who does what, and when | 4 | 3 | 2 |
| 3 | When something goes wrong | 2 | 1 | 1 |
| 4 | Working without a signal | 5 | 1 | 0 |
| 5 | The day itself | 5 | 1 | 1 |
| 6 | After the wedding | 5 | 4 | 4 |
| 7 | Watching the day, and gate G4 | 4 | 0 | 0 |

The build plan makes the wedding-day console first and offline after it. This plan turns that round:

- **Offline comes before the live screens.** The live view and the door check-in are the screens most likely to lose their signal. Built on the phone's own store from their first day, they are written once.
- **Offline comes after readiness, cues and incidents.** It needs real records to keep, and those three are the ones AMPM asked for.
- **From slice 1a, every change made on the day carries its own number, the version it was based on and the time it really happened.** Offline then needs no change to the earlier slices.
- **Closing comes last,** because it checks what the day left behind.

## 3. The modules

Every slice follows the house order: contract, permission, table, API, hook, screen, tests.

### Module 1 · Is every function ready?

*Each function has its checks, each check has an owner, and nothing goes live with a hole in it unless a Super Admin says so.*
Tables: `checklist_templates`, `checklists`, `checklist_items`, `artist_bookings`, `production_items`.

| Slice | Delivers | Proves |
|---|---|---|
| 1a, built | Checklists in the API, behind a switch of their own that is off. A function gets its checks from a template AMPM edits. Its standing is worked out from them, and a late check joins what is late. (D-401) | AC-13.3, AC-29.4 |
| 1b, built | Exceptions: anyone who works on the checks asks, a Super Admin answers, with the reason, what covers it and until when. When that time passes, the check is open again. (D-402) | AC-13.2 |
| 1c, built | The readiness board at a desk and on a phone, asking for an exception and answering it, and the template under Settings. (TW-74, D-404) | AC-13.1, AC-13.2 on screen |
| 1d, built (D-405) | Artists and production items in the API, with an artist's fee kept from those who may not see it. An item that is tested ticks its check. | AC-13.4 |
| 1e, built (D-406) | The page for artists and production: slots, stage needs, and what is ordered, delivered, installed and tested. (TW-64) | AC-13.4 on screen |

### Module 2 · Who does what, and when

*Everyone knows their cue and their shift, and holds the same version.*
Tables: `run_of_show_items`, `staff_assignments`, and a new one for the versions sent to the crew.

| Slice | Delivers | Proves |
|---|---|---|
| 2a, built (D-407) | The run of show in the API: cues taken from the programme or written, each with who calls it. Sending it to the crew keeps that version. A large change of the wedding lists its cues. | AC-29.2 for cues |
| 2b, built (D-408) | The editor: order, overlaps, "move everything by 15 minutes", what is new since the crew's version, and a sheet to print. The family never sees it. (TW-73) | The leak test for cues |
| 2c, built (D-409) | Shifts in the API: who is where, from when to when. It warns of two places at once and of a day over the limit AMPM sets. Everyone reads their own; whoever runs the wedding reads all. | The roster rules, tested role by role |
| 2d, built (D-410) | The roster page, people against functions, "send everyone their times", and one's own shifts on Today and in the calendar. (TW-72) | The same, on screen |

### Module 3 · When something goes wrong

*A problem has an owner within minutes, and nothing is forgotten.*
Tables: `incidents`, `incident_updates`.

| Slice | Delivers | Proves |
|---|---|---|
| 3a, built (D-411) | Incidents in the API: report, give to someone, escalate, resolve, close, reopen, with a thread. One that nobody takes in time goes up the chain by itself. The family sees nothing unless it is switched on for that incident, and then its title and status only. | AC-14.1 to AC-14.4, AC-29.5 |
| 3b, built (D-411) | Reporting from a phone in a few presses, and the incidents page with who has it, when to look again and what fixed it. Tap to call whoever has it. (TW-75) | AC-14.1, AC-14.3 on screen |

### Module 4 · Working without a signal

*The app says so when there is no signal, keeps working, and loses nothing.*
Table: a new one for the changes phones send in and what became of each.

| Slice | Delivers | Proves |
|---|---|---|
| 4a, built (D-412) | An encrypted store on the phone, holding only the person's own weddings near their day and only what their role reads. It is wiped at sign-out and when they leave the wedding. The trial is removed. Needs a new build of the app, which also brings the camera. | AC-33.4 (rewritten), AC-33.5 |
| 4b, built (D-413) | Changes made without a signal: sent in order, once, with the time they really happened. The server's status wins, notes are kept, and every clash is written down. | AC-33.2, AC-33.3 |
| 4c, built (D-414) | Switched on for checks, the run of show, incidents, tasks and arrivals, with a line that says since when there is no signal and how many updates wait. | AC-13.5, AC-14.5, AC-33.1, AC-33.6 |
| 4d, built (D-415) | A sign-in that lasts a wedding day. Signing out with updates still waiting asks first. The list of clashes, for whoever runs the wedding. | AC-33.3 on screen, items 1 and 2 |
| 4e, built (D-416, D-417) | Photos of an incident, taken on the phone and sent when there is a signal. The family's wedding opens without a signal too, to read; approving and paying need one. (CP-20's offline state) | The board App-Offline, tested on the phone's store |

### Module 5 · The day itself

*One press for "done", and the whole team sees the same evening.*
Table: a new one for guests checked in at a function.

| Slice | Delivers | Proves |
|---|---|---|
| 5a, built (D-419) | The moves of the day, in the API and on the wedding's page and the Checks page: a wedding ready and live, a function live and finished, each with a way back that needs a reason. A function with an open check is refused, and the answer names the check. | AC-13.1 |
| 5b, built (D-420) | The live run of show on a phone, a tablet and a desk: now and next, "done", "5 minutes late", "skip" with a reason, and "undo last". (TW-73, TW-76) | AC-33.2 on screen |
| 5c, built (D-421) | The day's console: cues, incidents, who is on duty, arrivals and guests in the room together, and Today for each person. Going on and off duty. (TW-76, TW-01) | AC-14.1 on the console |
| 5d, built (D-422) | Checking guests in at a function, one by one or the household at once, with "181 of 236 are in". It never changes a reply. Works without a signal. (TW-50) | The count, tested against the replies |
| 5e, built (D-423) | Checking in and out of the hotel from the arrivals and rooms pages, with a way back. Hospitality opens an identity document at check-in only, and each opening is written down as today. (TW-55, TW-56) | Flow 8's last steps |

### Module 6 · After the wedding

*Everyone has gone home, everything is paid, and the family keeps its wedding to read.*
Tables: `guest_departures`, `lost_and_found_items`, `project_final_accounts`, `client_feedback`.

| Slice | Delivers | Proves |
|---|---|---|
| 6a, built (D-424, D-425) | Departures, and things lost and found with a photo and who took them back. | AC-15.1, AC-15.2, the data's half |
| 6b, built (D-426) | The final account: billed, paid, cost and margin added up from what is already there, prepared by one person and approved by another. A closing statement for the family, as a PDF without cost or margin. (TW-84) | AC-15.4, AC-36.5 |
| 6c, built (D-427) | The closing list, each item checked against the data and not only ticked, exceptions as in 1b, and closing the wedding. (TW-45) | AC-15.1 to AC-15.6 |
| 6d, built (D-428) | What the family sees then: the wedding to read, its statement to download, a short feedback form, and support as the only request. (CP-40, CP-41) | AC-15.5, AC-32's closing rows |
| 6e, built (D-429) | The end of the three months: a reminder, the Project Manager's proposal, a Super Admin's yes to archive, and reading again for 30 days when AMPM allows it. How long guests' details are kept now counts from closing. | AC-15.7, AC-15.8 |

### Module 7 · Watching the day, and gate G4

| Slice | Delivers | Proves |
|---|---|---|
| 7a, built (D-430) | Two reports, with their files: schedules with run of show and readiness; and overdue work, incidents, final accounts and closing. Margin only for Finance and the Super Admin. (TW-83) | AC-30 for these two |
| 7b, built (D-431) | Wedding-day mode: the app says that a wedding is live, the tighter alerts start, and `redeploy-prod.sh` refuses an update until it ends. Going back to the last version always works. A [one-page plan on paper](../wedding-day-on-paper.md) for the case that AMPM itself is down. | T-14 |
| 7c, built (D-432) | The whole wedding walked on phone, tablet and web, as a test of its own, and its faults fixed. The sample wedding for demos gets a run of show and a closed sister. | Flows 9, 10 and 12 |
| 7d, built (D-433) | Gate G4 on a copy of its own: the test pack, a simulated day with several people on real phones, part of it in airplane mode, and the closing. The breach runbook is walked once. | The G4 pack, AMPM's scenarios 12 to 16, 18 and 19, AC-27.4, AC-27.5 |

**Not in Phase 4:** the gallery of the wedding's photos and film, a DJ's song list, a phone system that rings people, and load, penetration, restore and store-release work, which is Phase 5.

## 4. Running beside the live app

- **A switch of its own,** off by default. It does nothing while weddings are off. Check-in at a function, hotel check-in and departures also need the guest tools on.
- **One new build of the phone app,** in 4a, with the encryption and the camera together. Phones on the older build keep working but get no more over-the-air updates until they install it.
- **The phone is the new risk.** For the first time guests' names, rooms and phone numbers are kept outside AMPM's server. Slices 4a, 4b and 4d each get a security review of their own.
- **A browser keeps nothing.** Working without a signal is for the phone and tablet apps. In a browser the pages say that there is no signal.
- **Real weddings wait for the gate.** Only made-up people are used until G4 passes.
- **The team's menus.** Until the old menu is removed, a new page goes on both lists, `staff-area-list.ts` and `staff-place-list.ts`, and in its section's file under `apps/mobile/src/areas/`. Pages are drawn in the light look; the boards for this phase are dark.
- **Migrations only add,** and a fix to the live app interrupts a slice, never the other way round, as in Phase 3.

## 5. How long

Phase 3 went from its first merge to its gate in 19 hours: 34 slices, with ten other changes in between. Phase 2 took about 55 minutes a slice. At Phase 2's slower pace these 30 slices are about 28 hours of building. Plan on **three days of building, and five to six with your reviews, the phone build and trying it on real phones**.

Module 4 is the part that could run over. It is the only one that is new in kind, and a phone without a signal can only be tried by hand. The build plan gives this phase 66 developer-days, 20 to 30 of them for offline.

Natural points to stop and look:

| After | You can show AMPM |
|---|---|
| Module 1 | A function that cannot go live until its last check is done, or a Super Admin allows it |
| Module 2 | A run of show sent to the crew, and everyone's shifts |
| Module 4 | A phone in airplane mode that keeps working and catches up |
| Module 5 | An evening run from a phone |
| Module 6 | A wedding closed, as the family sees it |

## 6. Gaps in the design, and the answer this plan takes

Each becomes a decision record in its slice, with `docs/data-model.md` or the matrix updated in the same pull request.

| Slice | Gap | Proposed answer |
|---|---|---|
| 1a | The board's checks have owners, due times and a "blocked" mark; the table has none of them. | Add them. An owner is someone on the team, or a name typed in, such as the hotel or the DJ. |
| 1b | AMPM's answer (Q10) and AC-13.2 let only a Super Admin allow an exception. AC-15.6, TW-74 and one line of the matrix still say the Project Manager may. | Only a Super Admin. Rewrite the three. |
| 1b | The board's exception has "until" and "covered by"; the table has neither. | Add both. |
| 1d | The board lists a DJ's songs and missing tracks. | A file on the artist's booking. No song list of its own. |
| 2a | The board sends numbered versions to the crew; the design keeps none. | A new table with each version as it was sent. |
| 2a | A cue after midnight. | A cue has its own day and time, and belongs to its function. |
| 2c | The board warns of a day over 12 hours; no document sets the rule. | A setting, 12 hours to begin with. It warns and never blocks. |
| 3a | The phone board has three levels, the design four. | Keep four. "Critical" is for danger to people or to the function, and needs notes to resolve. |
| 3a | The board says "rings Eva straight away". | A notice in the app, email, and push when it is on; and her number, one press away. No service that calls by itself. |
| 4a | AC-33.4 speaks of a browser's cache; the apps are native now. | Rewrite it for the phone's store. |
| 4a | Which weddings a phone keeps. | Those the person is on, from seven days before to two days after. |
| 4a | A phone that is lost. | The store cannot be read without the phone's own key. It closes after 72 hours without reaching AMPM, and is wiped the next time it does if the person was signed out or removed. |
| 4b | Nothing keeps the clashes. | One new table holds each change a phone sends and whether it was applied. |
| 4d | How long a sign-in should last. | On the phone app it renews while it is used, for up to three days. After 12 hours without use it ends, as today. |
| 4c | The rules ask for automatic airplane-mode tests. | The queue and its clashes are tested automatically. The airplane mode itself is walked by hand on an iPhone and an Android phone at each release of this part. |
| 5a | Who may go live and go back. | The Project Manager and the Super Admin for all of it. Hospitality may set a function live on its day, as the matrix has it. Going back needs a reason. |
| 5d | No table says that a guest is in the room. | A new table, apart from the replies. RSVP, hospitality, the Project Manager and the Super Admin check people in. |
| 6a | Departures, and lost and found, have no board. | Drawn like the arrivals page and the guest-help page. |
| 6b | In AC-15.4 and the matrix, Finance both prepares and approves the final account. | Two people. If AMPM has one finance person, the Super Admin approves. |
| 6c | The board's closing list has six items, the design four, and only one is the same. | Eight: departures, lost and found, vendors finished, vendors paid, the last invoice sent, the final account approved, photos and film delivered, feedback asked for. The last two are ticked by hand. |
| 6c | The board says guests' phone numbers "are deleted" after three months. AMPM's answer (Q17) is that nothing is deleted by itself. | "AMPM is asked what to delete." A Super Admin says yes on Clean-ups. |
| 6d | The family's board shows 612 photos and a film. | A link to them, typed in by the team. AMPM does not store them. |
| 6d | "AMPM may quote this, without our names." | The family's own tick, off to begin with. |

## 7. What is needed from you and AMPM

**Nothing blocks building.** Each open answer is a setting with a default. Three things do block using it on a real wedding: push or another way to reach people, someone on call that day, and a trial on real phones.

| Question for AMPM | Default until answered | First used |
|---|---|---|
| Who may allow an exception? "Eva's authorised personnel" (Q10) names nobody else. | Super Admins only | 1b |
| The checks before a function goes live, in AMPM's words | The ten on the board | 1a |
| Who is told of a serious incident, in which order and after how many minutes? | The Project Manager, then the Super Admins after 15 minutes | 3a |
| The longest day a team member may work | A warning over 12 hours | 2c |
| R19: who archives, and how a family reads its wedding again later | The Project Manager proposes, a Super Admin says yes; reading for 30 days, with the reason written down | 6e |
| R16: who is on call on a wedding day, and what happens if AMPM's system is down | No updates while a wedding is live, and a printed sheet | 7b |
| Two people for the final account? | Yes | 6b |
| The questions of the feedback form | A rating, what to keep doing, and the tick to quote it | 6d |

**AMPM's material, by module:** the checks and closing list it uses today (1, 6); a real run of show and stage plan with names changed (2); a real roster (2); a closing statement it has sent (6); the pilot wedding, with one person of each department willing to run the day on the app beside today's way (7). Made-up data stands in until then.

**From you**

1. The order in section 2, with offline before the live screens. *Default: as written.*
2. A switch of its own for the wedding day. *Default: yes, off.*
3. The sign-in that renews for up to three days on the phone app (4d). It is a small loosening of security. *Default: yes, phone app only.*
4. The new phone build at 4a. I ask before sending it. Apple asks about encryption at each upload, and that answer has to be checked again because the store on the phone is encrypted. *Default: the preview app through TestFlight, as now.*
5. An iPhone and an Android phone for the airplane-mode walks, at 4c and at the gate.
6. K17: can you be on call on a wedding day, and who stands in for you? *Needed before the first real wedding, not before building.*

## 8. Done means

- Flows 9, 10 and 12 run from a function's first check to an archived wedding, on phone, tablet and web.
- Every acceptance case named above passes as an automated test. The airplane-mode walk and AC-27.4 are done by hand and written down.
- A phone in airplane mode reads its wedding, takes three changes, and sends each one once with its own time when the signal is back. A clash is never silent.
- After signing out, nothing of a wedding can be read from the phone's store.
- No function goes live with an open required check unless a Super Admin allowed it, proven by asking the API directly.
- No cue, shift, incident note, artist's fee, cost or margin appears in any family response, proven on the responses themselves.
- Closing a wedding deletes nothing: every record is counted before and after.
- `pnpm check`, the API e2e suite and the generated authorisation suite are green on every slice.

## 9. Gate G4, 27 December 2026

Run on copies of its own on the developer's Mac, never on production. Every person and wedding in it is made up.

| What was checked | Result |
|---|---|
| Flows 9, 10 and 12 as one test: from a function's first check, through the day, to a closed and archived wedding its family can read | Passes, `apps/api/test/whole-wedding.e2e-spec.ts` |
| A wedding's evening on twelve phones at once: 300 households through four doors, 40 moments of the run of show, and what goes wrong. Every third phone has no signal for two fifths of it (AC-34.6) | 438 changes, each known once and at the time it was pressed. All 3 planned clashes were shown to whoever runs the wedding. 1,427 answers, none refused: 95% in under 43 ms (limit 400), the slowest 191 ms |
| Whether that check would notice a fault: a check-in, a note and a change deleted, and a time moved, while it ran | It named all four and failed |
| Aeroplane mode on an iPhone (iOS simulator) and an Android phone (emulator): a moment called and finished, an incident reported, the app closed and opened again | The wedding opens, and what was pressed is counted on the screen. All of it arrived by itself within seconds of the signal, once, with its own time |
| What a stolen Android phone gives away | The wedding's file can't be read. The account disabled, the phone signed itself out within a minute and the file was gone |
| Scenarios 12 to 16, 18 and 19: departments, offline information and changes, a readiness exception, requests and chat, reading for three months, retention | Each has its automated tests, and they pass ([test cases](../test-cases.md)) |
| No name, number, address or sign-in in the server's log (AC-27.5) | None in the 7,800 lines that the whole API suite writes. Every API test looks for them from now on |
| The breach runbook, walked for a rooming list sent to the wrong person and for a lost phone (AC-27.4) | Walked and written down [in the runbook](../../deploy/app-ampmverse/runbooks/breach.md) |
| WCAG 2.1 AA by axe: 35 pages at three widths, and 48 of the sheets that open over them | No fault. One kind of finding left, on purpose, as at gate G3: links whose spoken name says more than their text |
| Every page of the wedding day and its closing, read at three widths | No text cut off, nothing wider than the screen, no button under 44 points |
| Two reviews of the whole branch: what changes for the live app while the switch is off, and money, closing and what a family sees (D-434) | No leak, no missing permission, no migration that touches what is there. Seven faults, listed below |
| Every contract between the app and the server, 1,425 of them, beside those that are live | A newer app reads the older server. The app that people have now reads the newer server while the switch is off; with it on, phones need the new build |
| The whole suite | 2,086 API end-to-end tests, 3,767 API unit tests, 6,752 app tests, 1,052 of the component kit, 753 of the website and 13,710 of the shared packages pass |

**What the gate found, all fixed**

- An Android phone can keep the server's answers in a plain file of its own. Nothing went in any more, but what an older build had left stayed there. The app now turns that file off and empties it, as it did on the iPhone.
- The breach runbook had no roles, no words for a notice, and nothing for a guest file or a lost phone.
- A settled incident's row, read aloud, left out where it was, how bad, and who fixed it.
- A moment begun after its planned end read "Since 00:23, until 00:07".
- The time beside a photo, and beside what was done without a signal, was the phone's own. It is India's now, like every other time of a wedding's day. GitHub's checks found it, since their clock is not India's.
- The reviews (D-434): a wedding could close over something found or billed in the same moment. A supplier's bill on no budget line stopped neither the approval nor the closing, and a budget line could be taken off with its cost. The family's closing statement stayed after another invoice, and its "left to pay" was added up unlike everywhere else. The link to the photos was deleted rather than taken away. And a portal could not read the server from before it.

To play the evening again, see the head of `apps/api/scripts/day-load.ts`. It refuses any database whose name does not end in `_load`.

**Not covered**

- Real phones in several people's hands, in a real hotel's signal. The phones above were an iOS simulator and an Android emulator.
- The camera reading a guest's code, which neither has. The code typed by hand is tested.
- A screen reader on a real phone, by hand (AC-16.3).
- The alerts for a wedding day other than a full disk, which wait for the monitoring on the server.
- AMPM's own pilot wedding.

**Before a real wedding:** the walk on real phones by one person of each department; the names in the breach runbook and on [the paper for the day](../wedding-day-on-paper.md); who is on call (R16); and who is told of a serious incident, in which order.
