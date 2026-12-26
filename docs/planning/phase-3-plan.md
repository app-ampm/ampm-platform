# Phase 3 plan: guests, replies, rooms and travel

**Date:** 24 December 2026, updated 25 December · **For:** the developer (AMPM's one-person team with Claude Code, D-012) · **Status:** built, and gate G3 passed on 26 December. Nothing is live or switched on.

Phase 3 takes a wedding from "the family has approved the plan" to "AMPM knows who is coming, what they eat, where they sleep and when they land". Guests reply from a private link, without an account or a password.

| | |
|---|---|
| Modules | 8, built one after another |
| Slices | 31, one pull request each |
| New tables | 22: the 19 in the data model and 3 it lacks |
| Screens | 22: 9 for guests, 4 for the family, 9 for the team. One more, the team's menu page, has no board |
| Flows | 7 (invitations and replies), 8 (rooms, travel and hospitality) |
| Ends at | Gate G3: a sample wedding's guests invited, answered, housed, fed and met at the airport |

The audit was taken on `main` at `08f9ffe4`, and the plan was brought up to date with `7b0e8496`. It read the design package, AMPM's own answers, the Festival Night boards and the code, and ran the real permission and status rules on guest cases. No tests were run and production was not looked at.

## 1. Where it stands

**Already built and reused**

- Weddings, functions, hotels, people, approvals, tasks, requests, the calendar and reports (Phase 2, live and switched off).
- The invitation's words and design, up to the family's yes (D-338). Sending was left for this phase.
- The hotel form: a page opened from a private link, with hashed links, short sessions, rate limits, a robot check, safe uploads and a virus scan. The guest pages follow its pattern.
- The hotel import (check first, then apply) and Excel files written by the server.
- "Shown versions" and approvals, which menus will use as designs and invitations do.
- Permission rows for guests, rooms, travel, menus and identity documents, and the plan entitlements for guests and menus.

**Not built:** the tables, their API, all 22 screens, and anything that lets a guest reach the server.

**What would go wrong if we only added tables and screens**

| # | Found | Fixed in |
|---|---|---|
| 1 | Weddings have one switch. Turned on before this phase is finished, it would show half-built guest tools. | 1a |
| 2 | A wedding has nowhere to keep its reply deadline, the RSVP team's phone and hours, or whether it asks about travel, rooms or identity documents. | 1a; identity documents in 7a |
| 3 | The server cannot read an Excel file, and families' guest lists arrive as Excel. The reader in the code is for tests only. | 1d |
| 4 | The audit log can name a hotel-form visitor but not a guest. | 2a |
| 5 | A guest may not correct their own phone or email. The rule allows them attendance and food only, though the second guest page asks them to check their contact details. | 2b |
| 6 | A message to a guest has no address. The sender looks people up among users, and guests are not users. | 3a |
| 7 | No WhatsApp or text-message provider is connected. Only email is live. | 3a |
| 8 | Nothing records a phone call to a guest, so "tried twice, call again tomorrow" has no home. | 3c |
| 9 | Headcounts hang off a menu, so a function without a menu yet could have no numbers. | 4a |
| 10 | The team has no screen for writing a menu: no wireframe and no board. | 4b |
| 11 | Only room allocations have rules for who may move their status. Links, help requests, room blocks, travel, pickups, menus and sending have none. | each slice |
| 12 | A confirmed room cannot go back to "proposed", even for a Super Admin. A mistake can only be cancelled and made again. | 5b |
| 13 | A large change to the wedding does not know about guests, rooms, pickups or menus, so their owners would not be asked to look again. | 1a, 4a, 5a, 6c |
| 14 | Nobody can be given the special permission to open identity documents. The rule asks for it; nothing sets it. | 7a |
| 15 | The separate store planned for identity documents was on Amazon, which AMPM left (D-168). | 7a |
| 16 | The apps and the website have English only, and the website has no translation layer at all. | 2c, 2f |

Items 5, 12 and 14 were confirmed with the generated rules themselves. Items 5, 11 and 12 change `docs/permission-matrix.md`, so each goes in its slice with the regenerated matrix.

## 2. The order, and why it differs from the build plan

| # | Module | Slices | Tables | Screens |
|---|---|---|---|---|
| 1 | The guest list | 4 | 4 | 4 |
| 2 | Replying from a link | 6 | 4 | 9 |
| 3 | Sending, reminders and calls | 4 | 2 | 5 |
| 4 | Menus and the numbers for the hotel | 4 | 4 | 1, and the team's menu page |
| 5 | Rooms | 4 | 3 | 1 |
| 6 | Travel and pickups | 4 | 4 | 2 |
| 7 | Identity documents and one person's data | 3 | 1 | 0 |
| 8 | End to end and gate G3 | 2 | 0 | 0 |

The build plan puts rooms and travel straight after the guest pages, and leaves menus, reminders and the call list to the end. This plan changes that for three reasons:

- **Sending comes before rooms.** Rooms and pickups depend on who is coming, and that is only known once links go out and people are chased.
- **Menus come before rooms.** They need only the replies, and the hotel's kitchen asks for numbers early.
- **Identity documents come last.** AMPM has not decided how long to keep them (R12), they need a store of their own, and a wedding can run without them.

## 3. The modules

Every slice follows the house order: contract, permission, table, API, hook, screen, tests.

### Module 1 · The guest list

*The RSVP team has every household, every person and the functions each is invited to.*
Tables: `family_groups`, `guests`, `guest_function_attendance`, and a new one for the wedding's guest settings.

| Slice | Delivers | Proves |
|---|---|---|
| 1a, built | Households and guests in the API, with the wedding's guest settings and a switch of their own, off by default. Lists show only the weddings a person is on. (D-353, D-354) | AC-23.1, AC-23.2, the team's half of AC-10.7 |
| 1b, built | The app's side of 1a: its hooks, and a Guests area with a wedding picker, the guest list and the household page. Invite many people to functions at once. (TW-50, TW-51, D-357) | AC-23.3 |
| 1c, built | Headcount per function, and replies the team writes down after a call. The same numbers on the function, the wedding and the overview. (TW-52, D-359) | AC-10.2, AC-11.5, AC-11.6 |
| 1d, built | Import from Excel or CSV: match the columns, check, then add. Possible duplicates are flagged, never merged. Aadhaar and other identity columns are left out. (TW-58, D-360) | AC-35.2 (rewritten), AC-35.3, AC-35.4 |

### Module 2 · Replying from a link

*A guest opens a link, finds their household and answers once, in English or Hindi.*
Tables: `rsvp_tokens`, `rsvp_responses`, `guest_support_requests`, and a new one for guest sessions.

| Slice | Delivers | Proves |
|---|---|---|
| 2a, built | Links for a household, a side or the whole wedding, and the guest's short session, in the API. An exact match opens; a near match waits for the RSVP team and shows nothing. Links can be stopped and replaced. (TW-54, TW-57, D-364) | AC-10.5, AC-10.6, AC-10.11, AC-10.12, AC-17.7 |
| 2b, built | The reply itself, in the API: sent once, then locked, with a copy kept and the privacy wording's version. Extra people only within the household's allowance. Corrections become requests. (D-365) | AC-10.1, AC-10.4, AC-10.7, AC-10.8, AC-10.13, AC-26.1, AC-27.1; AC-10.3 rewritten |
| 2c, built | Guest pages: welcome, household, who is coming, and the page for a link that no longer works. A refresh keeps what was typed. (GR-01, GR-02, GR-03, GR-08; D-367) | AC-26.2 |
| 2d, built | Guest pages: food, check and send, thank you with calendar and programme, bringing somebody along, and asking for a correction. (GR-04, GR-06, GR-07, GR-09; D-369) | AC-10.1, AC-10.4, AC-10.13, AC-26.1, AC-26.2 on screen |
| 2e, built | Guest help for the team: corrections, near matches and questions, each with an owner. (TW-57; D-370) | AC-10.12, AC-10.13 on screen |
| 2f, built | Hindi on the guest pages, and a full pass at three widths and with the keyboard. The walk with a screen reader on a phone, and AMPM's reading of the Hindi, are done by hand before a guest gets a link. (GR-01 to GR-09; D-371) | AC-16.1 to AC-16.4 for guests |

### Module 3 · Sending, reminders and calls

*Invitations go out, the quiet households are chased, and the family can see how it is going.*
Tables: `invitation_batches`, `invitation_recipients`, and a new one for calls.

| Slice | Delivers | Proves |
|---|---|---|
| 3a, built | Messages to guests in the API. Email goes out for real. For WhatsApp the team opens the message with its words and link ready and sends it by hand, until AMPM's provider is connected. Nothing is sent between 21:00 and 09:00. (D-372) | AC-28.3, AC-34.4 |
| 3b, built | Sending an approved invitation in batches, who got it and who did not, and the links page. A household says yes to WhatsApp with its reply, or the team writes it down. (TW-41's sending part, TW-54; D-373) | AC-09.7, the team's half; AC-10.5 on screen |
| 3c, built | Reminders by a schedule the team switches on, and the call list with each attempt and its result. A home is on the list for a reason worked out each time, and leaves it when it answers. (TW-41, TW-53; D-375) | AC-10.10; AC-11.4 (rewritten, with 2b) |
| 3d, built | What the family sees once AMPM shows it: how many come to each function and what each household said, read only. The report "How guests answered" and its file. Guests in the sample wedding for the demo. (CP-31, CP-32, CP-33, TW-83; D-377) | AC-30.1 to AC-30.3 for guests |

### Module 4 · Menus and the numbers for the hotel

*The family approves a menu, and the hotel gets a number everyone agrees on.*
Tables: `menus`, `menu_versions`, `menu_items`, `menu_headcounts`.

| Slice | Delivers | Proves |
|---|---|---|
| 4a, built | Menus in the API: versions, dishes, sharing and approval, and expected numbers by food choice for each function. Also who cooks, what a plate costs for those with a part in the budget, and the menus among the work a large change touches. (TW-35; D-378) | AC-11.1 for menus |
| 4b, built | The team's pages for menus: a wedding's menus, each of them course by course with its versions, and the menus on a function's own page. New and changed dishes are marked in gold, and guests with nothing marked for them are warned of. It has no board, so it follows the family's (App-Menu, Portal-Menu). (TW-35; D-379) | AC-08.1 and AC-09.1 for menus, on screen |
| 4c, built | The family's menus: every dish of the versions they were shown, with what changed in gold, and their yes, changes or no. A menu stands on its function's page and in Approvals too, and a demo's sample wedding has three. No comments: the permission matrix gives none for menus, so "Ask for changes" carries their words. (CP-34; D-380) | AC-09.1 for menus, as the family reads it |
| 4d, built | Numbers given to the hotel: fixed on the day they are given, with what has changed since, and an Excel file to send. The Project Manager and the Super Admin give them; everybody who reads headcounts sees them. (TW-35, TW-52; D-381) | AC-09.6; AC-11.1, the guaranteed count |

### Module 5 · Rooms

*Rooms held at each hotel, and who sleeps in which.*
Tables: `room_blocks`, `room_allocations`, `room_allocation_occupants`, `household_stays`, `rooming_lists`.

| Slice | Delivers | Proves |
|---|---|---|
| 5a, built | Rooms held by hotel, category and dates, with the release deadline, on a page "Rooms" of the wedding. AMPM's own rate stays apart. The team is told a week before rooms go back, a hotel with rooms held stays on the wedding, and a change of dates or main hotel has them looked at again. (TW-55; D-382) | AC-36.1 for rooms |
| 5b, built | Who sleeps where in the API: beds, nights and the number held are checked, and a room can be kept back or booked apart. Hospitality confirms, and a later change by somebody else asks it again. A changed reply flags the room and tells hospitality once. Homes that have no room yet are listed, with what they wish. (D-383) | AC-11.2 |
| 5c, built | The rooming board: who has no room yet beside the rooms by wing and floor. The team places people, by a press or with the mouse; the app never does it for them (Q19). A household's page says where it sleeps. (TW-55, TW-51; D-384) | AC-11.2 |
| 5d, built | The rooming list for each hotel as an Excel file, with names, dates and room category only. The team writes down who at the hotel has it, and sees what changed since. The family reads how many rooms are given out, and where each household sleeps, on its guests page. (TW-55, CP-31, CP-32; D-385) | AC-30.4 |

### Module 6 · Travel and pickups

*Who lands when, and which car meets them.*
Tables: `travel_segments`, `travel_segment_guests`, `vehicles`, `transfers`, `transfer_passengers`.

| Slice | Delivers | Proves |
|---|---|---|
| 6a, built | How each household comes and goes home, in the API and on the team's travel page: a day's flights, trains and drives in the order of the clock with who is on them, and the homes that have not said yet. Somebody on one who no longer comes is marked. A household's page has its own journeys. (TW-56, TW-51; D-386) | |
| 6b, built | The guest's travel and room page, shown only when the wedding asks for it: with the reply, or later through the same link. Each part is told once, then the team changes it. The page shows a confirmed room with its hotel and nights. (GR-05; D-387) | |
| 6c, built | The wedding's cars and their rides, in the API: seats are counted, a car is out on one ride at a time, and a guest is in one car each way. A journey that is called off or moves flags the seat, and the hospitality team hears it once. A large change of the wedding lists the rides. (TW-56; D-388) | AC-11.3 |
| 6d, built | The cars on the travel page: which car meets whom, who has none yet, a day of the cars, and a sheet for the drivers. A household's page names its car. (TW-56, TW-51; D-389) | AC-11.3 on screen |
| 6e, built | The day the guests come, on a phone and at a desk: who is here, who is due and which flight is late, by time and by the car that meets them, with one press to say that a household is here. The cars follow a flight that is late. (TW-56; D-390) | AC-11.3 on the day |
| 6f, built | Finding any guest of the wedding by name, family or number, on the phone and at a desk: their room, how they come, what they eat and whom to ring. What the family reads of its guests' journeys. (TW-50, CP-31, CP-32; D-391) | AC-12 for what the family reads |

### Module 7 · Identity documents and one person's data

*Only where a hotel needs them, only for the people allowed, and never Aadhaar.*
Table: `identity_documents`.

| Slice | Delivers | Proves |
|---|---|---|
| 7a, built | An encrypted store with its own key, a permission given person by person, and every opening written down and told to the Super Admins. (D-392) | AC-10.9, AC-12.10 |
| 7b, built | Asking for a document on a guest's page of its own, after the reply, and showing it on the household page. (D-393) | AC-10.9 on screen |
| 7c, built | Everything held about one guest, as a file to hand to them; erasing one guest for good while every count stays. (D-394) | AC-27.2 |
| 7d, built | Proposals to delete what has been kept long enough, which a Super Admin approves or puts off with a reason: identity documents, the guests of a past wedding, old leads. (D-395) | AC-27.3, AC-15.8 |

### Module 8 · End to end and gate G3

| Slice | Delivers | Proves |
|---|---|---|
| 8a, built | The whole journey walked on phone, tablet and web with a sample wedding, and its faults fixed. The same journey is a test of ten steps, `apps/api/test/guest-journey.e2e-spec.ts`. (D-396) | Flows 7 and 8 |
| 8b, built | Gate G3 on a copy of its own: the test pack, 1,500 replies in an hour, and a wedding with every private cell planted. Its results are in section 9. (D-397) | AC-34.2, the G3 pack, scenario 11 |

**Not in Phase 3:** hotel check-in and check-out, check-in at the door of a function, working without a signal, departures, and lost and found. They are Phase 4. The arrivals and find-a-guest screens come without their check-in buttons until then.

## 4. Running beside the live app

- **What held weddings back is fixed.** A later hotel enquiry, saved hotel or agreement joins the wedding, and staff on no wedding can open the Inbox (D-347). Guests belong to a wedding, so they build on that.
- **The team's new dashboard changes the same menu.** Its [plan](team-dashboard-plan.md) was passed on 25 December, and its new menu and light look are in the code behind their own switch (D-350, D-352). Until its last step a new team page goes on both menus' lists, `staff-area-list.ts` and `staff-place-list.ts`; Guests stands after Weddings. Slice 1a has no pages. From 1b on, pages are drawn in the light look.
- **Two halves of the app.** Since D-349 a browser fetches only the clients' or the team's screens, and each section of them by itself (D-351), so each new page is added to its section's file under `apps/mobile/src/areas/` in its slice.
- **Two switches.** Weddings keep theirs. Guest tools get their own, off by default, and it does nothing while weddings are off. AMPM can start using weddings before this phase is finished.
- **The public page is the new risk.** Everything until now sits behind a sign-in, except the hotel form. The guest pages take that form's protections, and slices 2a, 2b and 7a each get a security review of their own.
- **Real guests wait for the gate.** Only made-up people are used until G3 passes and AMPM approves the privacy wording.
- **Migrations only add,** as in Phase 2.
- **Launch work comes first.** A fix to the live app interrupts a slice, never the other way round.

## 5. How long

Phase 2's first 35 slices took about 32 hours from start to finish, measured from their commits: about 55 minutes each. At that pace the 31 slices first planned are about 28 hours of building. Plan on **three days of building, and four to five days with your reviews and AMPM's answers**.

Two slices could run over: 2a, because it is open to the public, and 7a, because its store is new. The build plan's own size for this phase is 65 developer-days.

Natural points to stop and look:

| After | You can show AMPM |
|---|---|
| Module 1 | A family's Excel list turned into households and headcounts |
| Module 2 | A guest replying from their own phone |
| Module 3 | A batch sent, the quiet ones chased, and the family watching the numbers |
| Module 5 | A rooming list ready for the hotel |

## 6. Gaps in the design, and the answer this plan takes

Each becomes a decision record in its slice, with `docs/data-model.md` or the matrix updated in the same pull request.

| Slice | Gap | Proposed answer |
|---|---|---|
| 1a | The boards put Guests in the menu; the wireframes put it inside the wedding, which already has 13 tabs. | Its own area with a wedding picker, as the boards show. The wedding page links to it. |
| 1a | The table keeps "adult, child or infant" but the household page shows a child's age. | Add an optional age, for children only. |
| 1a | No language is kept for a household, so the page and messages cannot choose one. | Add it: English or Hindi, English if empty. |
| 1c | The team can record "maybe"; the guest pages offer only yes and no. | Keep it so. "Maybe" is for the team, is never counted as coming, and stays on the call list. |
| 1d | AC-35.2 has the family importing guests, but AMPM's answer (Q7) leaves that to the RSVP team. | The family sends the file; the team imports it. Rewrite the test. |
| 1d | Reading Excel safely: a file can be crafted to exhaust the server. | A small reader of our own for values only, with limits on size, rows and unpacked size. |
| 2a | A side link asks for a name and phone. The page must not confirm who is invited. | An exact match shows only the household's name and size, then asks "Is this you?". Anything else gets the same "we will confirm your invitation". |
| 2a | A guest with an expired link can ask for a new one, but nothing can send it yet. | The request goes to the RSVP team, who send it. |
| 2b | AC-10.3 and AC-11.4 have a guest changing a sent reply; AMPM's answer (Q7) forbids it. | Rewrite both. A second send is refused. A first reply after the deadline is accepted and the team is told. |
| 2b | A guest's half-finished answers have nowhere to go. | Kept in the browser's tab until sent, never on the server. |
| 2d | The guest page shows fewer food choices than the table holds. | Vegetarian, non-vegetarian and Jain for the guest; the full list for the team. |
| 2f | The site's Hindi font is for greetings, not for reading. | Done (D-371): Noto Sans Devanagari, fetched only by who reads Hindi. |
| 3d | "Approved guest updates" (AMPM's words) is not defined. | AMPM turns the family's view on for each wedding. From then on it is live. |
| 3d | How much of a guest the family sees. | Household, side, names, functions and replies. No phone, food, allergies or notes. |
| 3d | CP-32, one household for the family, has no board. | Opened from the guest list as a panel, not a page of its own. |
| 4a | Headcounts belong to a menu version. | They belong to the function. A menu shows its function's numbers. |
| 4a | The menu has no price for a plate. | Add one, for the team only, that can link to a budget line. |
| 4c | The board shows Jain and nut-free counts; the wireframe keeps counts for the team. | The family sees dishes and their food marks, not the counts. |
| 4d | The tests say that approving a menu fixes its headcount. | A person gives the numbers, when they tell the hotel. A yes to a menu moves no number. |
| 5b | The board shows wing, floor and "kept for the couple"; the table has none of them. | Wing and floor as text, and a mark for a room kept back. The room number stays optional. |
| 5c | The board has a "Fill the rest for me" button; AMPM said allocation is not automatic (Q19). | Leave the button out. |
| 5d | "Send to hotel" has no channel. | Download the file, then mark it as given, with who and when. |
| 7a | The separate Amazon store does not exist. | An encrypted folder on AMPM's server with its own key, outside the ordinary files and never in an export. |
| 7a | There is no backup of our own outside the server (D-139, D-177). | Say so to AMPM. Do not switch identity documents on for a real wedding until one exists. |
| 7a | Where the special permission is kept. | On the wedding's team list, beside "can see finance". Only a Super Admin gives it. |

## 7. What is needed from you and AMPM

**Nothing blocks building.** Each open AMPM answer is a setting with a default, so a late answer changes a value, not code. Two of them do block using it with real guests: the privacy wording, and a phone number guests can call.

| Question for AMPM | Default until answered | First used |
|---|---|---|
| R11: a link per side, or one for the wedding? | One per side, and one per household where AMPM has their number. One for the wedding can be chosen | 2a |
| R12: how long is guest data kept, and the privacy wording | 12 months after the wedding closes; identity documents 30 days after checkout. Nothing is deleted without a Super Admin's yes. Draft wording marked as a draft | 2b, 7c |
| R14: the largest wedding, in guests | 1,500 | 1a, 8b |
| R15: which WhatsApp and SMS provider? | Email, and WhatsApp sent by hand | 3a |
| The RSVP team's phone number and hours | Empty, and a wedding cannot send links until it is filled in | 2a |
| What may the family see of each guest? | As in section 6, 3d | 3d |
| Does any wedding need identity documents? | No. Off for each wedding | 7a |
| Who checks the Hindi? | Someone at AMPM reads every line before a guest does, on [the sheet of both languages](../guest-pages-hindi.md) | 2f |

**AMPM's material, by module:** a real guest list with its names changed, to test the import (1); the invitation and reminder words, and WhatsApp's approval of them, which takes time and can start now (3); sample menus (4); a hotel's own rooming-list form (5); the pilot wedding (8). Made-up data stands in until then.

**From you**

1. The order in section 2. *Agreed 25 December, as written (D-353).*
2. A separate switch for guest tools. *Agreed 25 December (D-353).*
3. Module 7: build it now, or leave identity documents until a wedding needs them? *Default: build it last, switched off. Slice 7c is needed either way.*

## 8. Done means

- Flows 7 and 8 run from an approved invitation to a rooming list and a passenger list, on phone, tablet and web.
- Every acceptance case named above passes as an automated test. AC-16.3 is walked by hand, and AC-27.2 is a scripted walk. AC-28.3 runs against a stand-in for WhatsApp until AMPM's provider is chosen.
- A guest can never see another household, proven by asking for one by its number.
- No phone number, allergy, identity document, internal note or room rate appears in any family or guest response where it does not belong, proven on the responses themselves.
- 1,500 replies in an hour, ten a second at the peak, with 95% answered in under 800 milliseconds.
- `pnpm check`, the API e2e suite and the generated authorisation suite are green on every slice.

## 9. Gate G3, 26 December 2026

Run on copies of its own on the developer's Mac, never on production. Every person and wedding in it is made up.

| What was checked | Result |
|---|---|
| Flows 7 and 8, walked on the web at three widths, an iPhone, an iPad and an Android phone | They run from the family's file to the arrivals. The faults found are fixed (D-396) |
| The same journey as a test of ten steps | Passes, `apps/api/test/guest-journey.e2e-spec.ts` |
| AC-34.2: 1,500 households in an hour, ten a second at the peak | 13,333 answers, no error; 95% of replies in under 51 ms (limit 800). The slowest took 3 s, with the whole test suite running on the same computer |
| The same 1,500 in two and a half minutes, ten a second throughout | 7,857 answers; 95% of replies in under 41 ms, the slowest 77 ms |
| Nothing there twice, and the numbers right | One reply for each household, though one in 20 pressed Send twice and one in 50 sent from a second tab. The headcount is what the guests said, read right after the last of them |
| Scenario 11: another household, and the team's list | 404 for another household, 401 on the team's addresses, no row changed (AC-10.6) |
| No phone, allergy, note, identity document, driver or rate where it does not belong | Every private cell of a wedding was given a value of its own. None came back to a guest, the family or the hotel (`apps/api/test/guest-secrets.e2e-spec.ts`) |
| One family and another's wedding | Every address of a family's answers 404, by a test that finds the addresses itself |
| WCAG 2.1 AA by axe: 28 pages at three widths, and the sheets that open over them, 46 on a phone and 51 on a desk | One fault, fixed: the list of allergies was not a list to a screen reader. One kind of finding left, on purpose: links whose spoken name says more than their text |
| Spoken names against the words on the screen | Six fixed. The main one: a row of the guest list never said the guest's reply |
| The whole suite | 1,867 API end-to-end tests, 3,656 API unit tests, 6,214 app tests, 1,026 of the component kit, 753 of the website and 13,176 of the shared packages pass |

**What the gate found:** one link for a whole wedding turned guests away after 600 tries in an hour. Of 1,000 households that came through it, 400 were told to try again later. It now takes 3,000 an hour. The limits on one number and one network, which are what stops a guesser, stay as they were.

To run the load test again, see the head of `apps/api/scripts/rsvp-load.ts`. It refuses any database whose name does not end in `_load`.

**Not covered**

- A screen reader on a real phone, by hand (AC-16.3).
- Every line of Hindi, read by somebody at AMPM ([the sheet of both languages](../guest-pages-hindi.md)).
- WhatsApp and SMS, which run against a stand-in until AMPM chooses a provider (R15).
- AMPM's own pilot wedding.

**Before real guests:** AMPM's approval of the privacy wording (R12), and a phone number guests can ring. Identity documents also wait for a backup outside the server.
