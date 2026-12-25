# Phase 2 plan: planning a wedding end to end

**Date:** 21 December 2026, updated 25 December · **For:** the developer (AMPM's one-person team with Claude Code, D-012) · **Status:** built. Modules 1 to 7 (slices 1a to 7a, D-304 to D-344) are on `main` and on production since 24 December 2026, with weddings switched off. Gate G2 (7b, D-346) was run the same day on a copy of its own. Its fixes, and those found after it (D-347, D-349), are on `main` and on production too.

Phase 2 takes a client from "we have appointed AMPM" to a wedding that is planned, budgeted, staffed with vendors and approved by the family. It is built beside the hotel discovery launch (D-260).

| | |
|---|---|
| Modules | 7, built one after another |
| Slices | 36, one pull request each |
| New tables | 30 |
| Screens | 39: 15 for the client, 24 for the team |
| Flows | 3 (engagement), 4 (vendors), 5 (designs and invitations), 6 (client requests) |
| Ends at | Gate G2: a sample wedding planned and approved end to end |

The audit was taken on `main` at `111c7de5`. It read the design package, the code and the new Festival Night boards, and ran the real permission and status rules on wedding cases. No tests were run and production's data was not looked at.

## 1. Where it stands

**Already built and reused**

- Wedding, function, approval, vendor, task and request statuses, and the client's access while a wedding is active, on hold, closed or archived (`packages/policy`).
- Queries limited to the weddings a person is on (`recordScope`), and `project_members`.
- Agreements for any AMPM service (D-240), payments, notices by app, email and push, the audit log, configuration.
- Files with signed links and media with rights. Vendor, design and invitation files are already known owner types.
- One comments table that already knows design, proposal, request and task threads.
- The lead funnel and subscription reports, and the drag-and-drop leads board to turn into a shared part.

**Not built:** the 30 tables, their API and all 39 screens.

**What would go wrong if we only added tables and screens**

| # | Found | Fixed in |
|---|---|---|
| 1 | A Project Manager cannot create a wedding or list their own. The rule grants "assigned" weddings only, and a new wedding or a list has no assignment. It also refuses them the hotel enquiries list today. | 1a |
| 2 | A client who already has a login cannot be made a family representative (409). Most engaged clients will have one from hotel discovery. | 1d |
| 3 | A second representative gets no client account, because the invite adds no account contact. | 1d |
| 4 | On hold and closed change nothing for the client. | 1c |
| 5 | An engaged client without a subscription sees no hotels, not even their wedding's. | 1e |
| 6 | New chats never carry the wedding, so its Project Manager cannot see them. | 1h |
| 7 | The seed and three e2e suites put people on weddings that do not exist. | 1a |
| 8 | A task that has been started can only be cancelled, never completed or blocked. | 2c |
| 9 | A support request can never be answered, a request sent back for clarification can never return to review, and none can reach "closed", which AMPM asked for (Q21). | 2d |
| 10 | A client cannot choose a vendor from the options in one step, or turn one down after shortlisting it. | 4c |
| 11 | Budget lines, contracts, invoices, payment milestones, vendor proposals, designs and invitations have statuses but no rules for who may move them. | 3 to 5 |

Items 1 and 8 to 11 were confirmed with the generated rules themselves. Items 8 to 11 change `docs/permission-matrix.md` §7, so each goes in its slice with the regenerated matrix.

## 2. The order, and why it differs from the build plan

| # | Module | Slices | Tables | Screens |
|---|---|---|---|---|
| 1 | Weddings, people and functions | 9 | 6 | 10 |
| 2 | Approvals, tasks and client requests | 5 | 5 | 7 |
| 3 | Budget and finance | 6 | 7 | 6 |
| 4 | Vendors | 6 | 8 | 8 |
| 5 | Designs, invitations and files | 4 | 4 | 6 |
| 6 | Calendar, reports and exports | 4 | 0 | 2 |
| 7 | End to end and gate G2 | 2 | 0 | 0 |

The build plan has approvals and tasks after budget and vendors. This plan moves them to second, for two reasons:

- **Approvals.** Budget lines, vendor proposals, designs and invitations all lock when the family approves them. Built last, approvals would mean reopening each of those.
- **Tasks.** A large change creates review tasks for the people it affects, and the dashboards count overdue ones.

In the code, approvals and tasks become modules that sit below budget and vendors. `docs/architecture.md` §5 draws them above, so slice 2a corrects that diagram.

## 3. The modules

Every slice follows the house order: contract, permission, table, API, hook, screen, tests.

### Module 1 · Weddings, people and functions

*AMPM turns an account into a wedding and the family sees it.*
Tables: `wedding_projects`, `project_hotels`, `external_venues`, `function_types`, `functions`, `function_programme_items`.

| Slice | Delivers | Proves |
|---|---|---|
| **1a Foundation (API)**, built 22 December | Create, list, read and edit a wedding, with its code. Creating links the account's unlinked saved hotels, enquiries, agreements and booking milestones, and puts the lead on the team. Fixes 1 and 7. The off switch (§4). | AC-06.1, 06.3, 06.4 |
| **1b Team screens**, built 22 December | Weddings area. TW-30 list, TW-31 create, TW-32 dashboard with the parts that exist. The notice to a wedding's lead, which opens it. | AC-06.1 on screen |
| **1c Status**, built 22 December | Start planning, hold with a reason and an optional message to the family, resume. The client's access follows at once. The team is told of all three; the family of a hold and a resume. | Matrix §3, §7 |
| **1d People**, built 22 December | TW-33: the team and the two representatives, on a tab of the wedding. Removing someone ends access on their next request. | AC-06.5 |
| **1e Hotels and venues**, built 22 December | TW-33: the wedding's hotels by role and the venues outside them, on a tab of the wedding. Hotel contacts for Hospitality on their own weddings. A family sees its wedding's hotels without a plan. | AC-06.7 |
| **1f Functions (API)**, built 22 December | Function types, functions, programme items. Cancelling keeps the record. A function keeps its hotel, its venue and its day on the wedding. What the family reads of them, ready for 1i. | AC-07.3, 07.4, 07.5 |
| **1g Function screens**, built 22 December | TW-34 list by day, on a tab of the wedding and on its overview. TW-35 page of one, with its programme. Creative edits only theme and dress code, Hospitality only logistics notes and the programme's lines. | Matrix §5.6 |
| **1h Client: the wedding**, built 22 December | My Wedding opens: CP-20 home, CP-21 overview and contacts. New chats carry the wedding, and the staff chat names it. The family is told that planning has started and that a representative has joined, and the notices of a hold and a resume open the wedding instead of the portal's home. | CP-20, CP-21 |
| **1i Client: functions**, built 22 December | CP-22 the programme, CP-23 a page for each function, with one way to ask for a change. The read-only sample wedding in the demo, restored every night. | AC-03.5, Flow 3 |

### Module 2 · Approvals, tasks and client requests

*The three tools every later module uses.*
Tables: `approvals`, `approval_decisions`, `tasks`, `task_steps`, `task_dependencies`, `client_requests`.

| Slice | Delivers | Proves |
|---|---|---|
| **2a Approvals (API)**, built 23 December | Ask for a decision on one exact version. Approve, ask for changes, or reject. A new version cancels the old approval. How many approvals each type needs is a setting. Staff may record a decision given on a call. The wedding's hotel proposals are the first type to use it. | AC-06.6, 09.3, 09.4, 29.1 |
| **2b Approval screens**, built 23 December | The client's Approvals tab opens (CP-35, soonest answer first) with the shared approve panel and version timeline. TW-43 tracker with reminders. A wedding moves to pre-production once its key approvals are in. | CP-35, TW-43 |
| **2c Tasks**, built 23 December | TW-70 board and list, TW-71 task. "Yours today" on the team home, and what is next on a wedding's own page. Fix 8. The Tasks menu opens these instead of the field-notes trial. | Matrix §7, tasks |
| **2d Client requests**, built 23 December | CP-36 and CP-37: ask a question, ask for a change, get help, from the menu or from a function's own page. Fix 9. The team's side of the API is built with it; its screens are 2e. | Flow 6 |
| **2e Request queue**, built 23 December | TW-42 for the team: the list, the page to answer on, handing one to somebody, notes among the team. A chat message becomes a tracked request. Chat itself can never approve anything. | AC-37.2, 37.3 |

### Module 3 · Budget and finance

*Client amounts and AMPM's costs live side by side and never mix.*
Tables: `budget_categories`, `budget_lines`, `cost_entries`, `contracts`, `payment_milestones`, `invoices`, `invoice_lines`.

| Slice | Delivers | Proves |
|---|---|---|
| **3a Budget lines (API)**, built 23 December | Categories and lines. Three separate answers: client, team, finance. An approved amount is locked; only Finance may override it, and that is audited. Asking the family about lines goes through Approvals. | AC-07.2, 36.1, 36.2 |
| **3b Budget workbook**, built 23 December | TW-36 grid with AMPM's costs in a marked band, TW-37 one line with its history. Lines can be filled from an accepted hotel proposal. Asking the family gets its button here, so the page their approval opens has to come with it. | TW-36, TW-37 |
| **3c Contracts and costs**, built 23 December | Contracts with clients, vendors and hotels; cost entries. Replaces the interim contract file on a booking milestone, for an enquiry that is on a wedding. | Flow 2's confirmed step |
| **3d Milestones and invoices**, built 23 December | TW-81, TW-82. Finance records an invoice made in AMPM's accounts software, attaches its PDF and records bank transfers against milestones. Reminders and overdue. | AC-36.6 |
| **3e Client budget**, built 23 December | CP-24 and CP-25, showing only what the visibility setting allows. Bank-transfer details, no online payment. Statement download. | AC-06.2, 36.1 |
| **3f Large changes**, built 23 December | A change above the thresholds, or a new date or venue, flags the wedding and creates a review task for each person it affects. | AC-25.2, 29.2 |

### Module 4 · Vendors

*AMPM presents options, the family chooses, and the choice becomes a contract.*
Tables: `vendor_categories`, `vendors`, `vendor_category_links`, `vendor_availability`, `vendor_assignments`, `vendor_quotes`, `vendor_proposals`, `vendor_deliverables`.

| Slice | Delivers | Proves |
|---|---|---|
| **4a Vendor master (API)**, built 23 December | Vendors, categories, availability. Contacts, rating, notes and bank details each behind their own permission. | AC-08.5 |
| **4b Vendor screens**, built 23 December | TW-60 list with bulk status, TW-61 profile with portfolio, and "see what the client sees". | AC-23.3 |
| **4c Options**, built 23 December | TW-38: present vendors per function. A booked vendor warns the team but does not block. No minimum or maximum number of options. Fix 10. | AC-08.1 to 08.4 |
| **4d Quotes and proposals**, built 23 December | TW-62 raw quotes, TW-39 versioned proposals. The family's approval locks the version and fills the budget line. | AC-07.1, 09.2 |
| **4e Client: vendors**, built 23 December | CP-26 options with prices, CP-27 proposal. Never a quote, a margin or a phone number. | AC-08.1, 08.2, 08.5 |
| **4f Contracts and delivery**, built 23 December | TW-63: contract, deliverables, completion, payments to vendors. Sharing a vendor's contact is a choice AMPM makes per case. | Matrix §7, vendors |

### Module 5 · Designs, invitations and files

*Creative work in versions that never change once shared.*
Tables: `design_items`, `design_versions`, `invitations`, `invitation_versions`.

| Slice | Delivers | Proves |
|---|---|---|
| **5a Design studio (team)**, built 23 December | TW-40: items, versions, internal review, share. | AC-09.1 |
| **5b Design studio (client)**, built 23 December | CP-28 and CP-29 with comments pinned to the picture. | AC-09.5 |
| **5c Invitations**, built 23 December | TW-41 editor and CP-30 approval. Sending to guests is Phase 3. | AC-09.7 |
| **5d Files and schedules**, built 23 December | CP-38: shared files, and each function's programme as a PDF and a calendar file. | AC-20.5 |

### Module 6 · Calendar, reports and exports

| Slice | Delivers | Proves |
|---|---|---|
| **6a What is late**, built 23 December | Overdue tasks, unpaid milestones and unconfirmed vendors on the team home and the wedding dashboard, each only for roles that may see it. | AC-29.4 |
| **6b Calendar**, built 24 December | TW-02 month and week, plus a personal feed for the phone's calendar with titles and times only. | TW-02 |
| **6c Reports and exports**, built 24 December | TW-83: wedding progress, approvals, budget, margin, vendors, hotel requests, beside the two reports that exist. One export path that strips what a role may not take and records who took it. | AC-12.6, 30.1, 30.2 |
| **6d Accounting export**, built 24 December | Invoices, payments and costs of any days up to a year as an Excel file for AMPM's accountant. | Architecture §10 |

### Module 7 · End to end and gate G2

| Slice | Delivers | Proves |
|---|---|---|
| **7a Walk-through**, built 24 December | Flows 3 to 6 on phone, tablet and web, with fixes. The sample wedding filled in completely. | AC-31.1, 32.1 (engaged rows) |
| **7b Gate G2**, run 24 December | Load test with 100 staff on 40 weddings, the G2 test pack, a short guide for AMPM's team. Results in §9. | AC-34.3, AMPM's scenarios 8, 9, 10, 17 |

**Not in Phase 2:** guests, RSVP and sending invitations, menus, rooms and travel (Phase 3); run of show, readiness, incidents, artists, closing and final accounts (Phase 4). Online milestone payments and GST invoices are out of the first release (Q10, Q16). The build plan lists AC-36.5 under G2, but it tests final accounts, so it moves to G4.

## 4. Running beside the discovery launch

- **Off in production until you turn it on.** Deploys ship from `main`, so wedding code reaches production with the next discovery fix. A switch, off by default as the hotel form's is, hides the wedding areas and answers 404 on their routes. With it off no wedding can exist, so nothing changes for clients.
- **Nothing merges before the demo.** AMPM sees Phase 1 on 24 December 2026, and every deployment ships from `main`. Until then Phase 2 stays on its branch, with its own databases and port, so it cannot reach the live site or the developer's test copy.
- **Migrations only add.** 1a's new links between tables do not check the rows already there, so a leftover row cannot stop a deployment. Count production's rows whose `project_id` matches no wedding, then a later migration checks them all.
- **Launch work comes first.** A discovery fix interrupts a wedding slice, never the other way round.

**The redesign.** Festival Night has a board for 38 of these 39 screens (all but CP-28). It merged on 21 December 2026 (pull request 291), so 1b can start on it.

## 5. How long

From 16 to 21 December, 44 pull requests merged in under five days. At that pace 36 slices take four to five days of building. These slices carry more new screens, so plan on **about a week and a half, with reviews and answers**. The build plan's own size for Phase 2 is 102 developer-days.

Natural points to stop and look:

| After | You can show AMPM |
|---|---|
| Module 1 | A wedding with its functions, seen by the family |
| Module 3 | The family approving a budget |
| Module 4 | Vendor options, a choice and a contract |
| Module 5 | Designs and invitations approved |

## 6. Gaps in the design, and the answer this plan takes

Each becomes a decision record in its slice, with `docs/data-model.md` or the matrix updated in the same pull request.

| Slice | Gap | Proposed answer |
|---|---|---|
| 1a | "Assigned" cannot cover a new wedding or a list | Built: the route says which it is, and a list returns only the person's own weddings. A Project Manager who creates a wedding joins its team; Sales and the Super Admin reach every wedding, so they do not. |
| 1a | The code: the specification says `AMPM-2026-001`, both designs show `AMPM-UDR-0217` | Built: follow the specification, with the year it was created, so a new date never changes the code. |
| 1a | A second wedding on one account | Built in the API: the create screen lists the account's unlinked records, ticked, and links only those left ticked. |
| 1c | Nothing remembers the status before a hold; the hold reason is internal but the client sees one | Built: the earlier status is kept for the resume, and the family reads a separate optional message, never the reason. |
| 1c | One client on two weddings with different statuses | Built: menus follow the most open wedding; every enquiry, proposal, visit and agreement checks its own. |
| 1d | Whether a removed representative keeps their sign-in | Built: it ends with the wedding it was made for, unless they are the client's main contact or on another wedding. The page says which before it is done. |
| 1d | The boards show a third family member who reads the guest list only | Left out: AMPM decided on two representatives, one a side, with equal rights (Q5). |
| 1f | No cancelled date, no field for logistics notes | Built: both are there. Logistics notes are internal. |
| 1f | The matrix says a Super Admin may change a function's status (§5.6), and that only the Project Manager confirms one (§7) | Built on §7, the narrower: a Super Admin cancels and does not confirm. To confirm with AMPM. |
| 1g | The boards colour four functions; AMPM has seven kinds and can add more | Built: every other kind shares one colour, the deep peacock. |
| 1g | The kinds of function have an API and no screen | Built in 7a: a panel on the Lists page, where the Super Admin adds, renames and retires them. |
| 1h | Which home a client sees once AMPM plans their wedding | Built: the wedding's, whatever their plan. Finding a hotel keeps its tab, and the plan its page under More, where a client with no plan can now buy one. |
| 1h | How a family corrects something of the wedding | Built: they read it and tell AMPM in the chat, which carries the wedding. The team makes the change. |
| 1h | A client's new hotel enquiry does not say which wedding it is for, so a hold does not stop it when they also have a plan of their own | Built after G2 (D-347): an enquiry, a saved hotel or an agreement made later takes the client's wedding when they have one that is not finished, and a hold stops an enquiry. With two weddings nothing is guessed: the team adds it from the wedding's page, where anything older or left out can be added too. |
| 1i | What the sample wedding is made of | Built: real rows marked as demo, written by the nightly restore, read through the family's own pages. After a deploy it appears with the first night's run. |
| 1i | The boards show a function the family can print, share and add to a calendar | Left to 5d, where the programme is published. |
| 1f | "RU theme, dress code" and "RU logistics notes" refused Creative and Hospitality the function itself | Built: the note narrows what they edit, not what they read. |
| 2a | A decision recorded for the client: the test demands a document, AMPM said a note or a document (Q5) | Built: either will do, and the test now says so. |
| 2a | The boards show "answer by" dates; there is no field | Built: seven days unless AMPM chooses another, one reminder two days before, both settings. Nothing closes when the day passes. |
| 2a | Which hotel proposals need an approval | Built: those on a wedding. A client with no wedding yet answers as they do today. |
| 2a | A family where nobody may approve yet | Built: the proposal is not sent, and AMPM is told to give someone that right first. |
| 2b | "Its key approvals are in" needs a list of which approvals are key | Built: a setting in Rules, hotel proposals to begin with. A kind the family was never asked about holds nothing back. |
| 2b | Who moves a wedding to its approvals, and on to getting ready | Built: its own Project Manager alone, as the matrix says. The Super Admin sees that it may move and leaves it to them. |
| 2b | How often the team may remind a family | Built: once a day about everything that waits, never on the day they were asked. |
| 2c | The boards tick a task whatever state it is in; the matrix let a started one only be cancelled (fix 8) | Built: a task may be finished from any open state, and one ticked by mistake opens again. A task waiting for another can't be started or finished before it. |
| 2c | Whether a family sees tasks (`client_visible`, milestones) | Built: never. What a family must decide is an approval; what it looks forward to is a function. |
| 2c | The Team-Tasks board ticks with no signal | Left to Phase 4, with the rest of the team app's offline work. Until then a tick that can't reach AMPM says so and is taken back. |
| 2c | The boards filter by owner and priority, move several tasks at once and ask for an exception | Left out: the list opens on one's own or everyone's, by wedding, by day or by progress, with a search. Exceptions belong to the live event, Phase 4. |
| 2c | No notice on the morning a task is due | Left out: home and the menu count what is late or due. A daily message can come with the notification settings if the team asks. |
| 2d | A help request could never be answered, one sent back never returned to review, and none could close (fix 9) | Built, in the matrix: whoever has it answers, a family that writes back returns it to review, and whoever has it, the Project Manager or a Super Admin closes it. Writing back also reopens an answered one: AMPM to confirm. Nothing closes by itself. |
| 2d | Who gives a request to whom | Built: whoever may answer it takes it. The Project Manager or a Super Admin can take one over. Handing it to somebody else came with 2e. |
| 2d | Clients with no wedding, and demos (CP-36 let them ask) | Built: they write in the chat, as today. Nothing changes for them. |
| 2d | The boards ask for a title, and let the family add a photo | One box for the words, and the title is made from them. Photos are left out until files (5d): no client page can upload one yet. |
| 2d | The boards show what a change costs and moves | Built with 3f: the team says it on a line of the budget, before the yes. |
| 2d | Where Requests stands in the menu | Built: in a browser it takes the place of "More", whose pages are behind the avatar. On a phone it is the first line under More, and a gold card on the wedding's home when AMPM waits for a reply. |
| 2e | Whose request a chat message becomes | Built: the client's own, in their words, written down by whoever turned it. The chat then says so in one line and links to it. One message, one request. |
| 2e | Something a family asks on a call has no way in | Built: "Write one down for them", for the Project Manager and the Super Admin. The matrix let the Project Manager answer requests and not create one: AMPM to confirm. |
| 2e | What the family reads about who wrote it down | Built: that AMPM did, never who. |
| 2e | Who hands one on, and to whom | Built: whoever has it, the Project Manager or a Super Admin, and only to somebody who may answer that request. |
| 2e | The board lists requests under one wedding only | Built twice over: on the wedding's own tab, and under Weddings for all of them, with a gold count of what waits for the reader. |
| 2e | The board's budget impact, material flag and review tasks | Built with 3f. The queue has no "Touches" column: the request's own page says it. |
| 3a | Amounts carry their own currency | One currency per wedding. |
| 3d | AMPM does not issue GST invoices from the platform (Q16) | The platform records an invoice and holds its PDF; it never makes one. |
| 3e | The board has an "I've paid" button | It tells Finance. Only Finance records the payment. |
| 3f | The test asks for flags stored on each record a change touches | Built as tasks: one for each person, with a step for each of their records. A change is open while one of them is. |
| 3f | The board says "Say yes and send the cost" in one step | Built as two. The yes answers the family; the new amount is planned into the line and asked for there, like any other. |
| 3f | "Senior management too" above 15% | Built: a Super Admin alone asks the family for that much, and alone says yes to a request that costs it. |
| 3f | The family's budget board promises "If a line moves by more than 10%, we ask you again" | Left out. We ask for every new amount, and Finance may still correct one without asking. AMPM to word the promise. |
| 3f | A function called off | Left out: it asks nobody to look again. The Project Manager calls it off and tells the team. AMPM to say if it should. |
| 4a | The matrix lets the Vendor Coordinator read a vendor's bank details; its own rule on bank details names Finance and the Super Admin alone | Built to the rule: the Vendor Coordinator cannot open them. AMPM to confirm. |
| 4a | A Project Manager and Hospitality read a vendor's contact, and a Project Manager its rating and notes, on their own weddings | Built with 4c: from the wedding, while the vendor is offered or chosen there, and not from the vendor's own page. |
| 4a | How old a vendor's word about its dates may be | 30 days, in Settings, Rules. After that the list says it is old, and never hides the vendor. |
| 4a | The boards show a vendor's papers with their end dates, and how each wedding went | The contracts came with 4f, each with its own days. Other papers with an end date, and "How it went", are in no data design and are left out until AMPM asks for them. |
| 4b | The boards show a vendor's weddings, its next job, its contract, "Work with us" and "Ask for a quote" | Each came with the slice that has it: 4c a wedding, 4d what they asked us, 4f a contract. "Ask for a quote" is left out: nothing is sent to a vendor from the platform. |
| 4b | The board has no page for the pictures of a vendor's work, or for what vendors do | Both added. The pictures are kept as a hotel's are, and are never for everyone. |
| 4b | What a family sees of a vendor | Its name, what it does, where, AMPM's words and the cleared pictures. Not its website or Instagram: a family deals with vendors through AMPM. AMPM to confirm. |
| 4b | One status for many vendors | All of those picked change, or none does; 200 at most at once. |
| 4c | The matrix has the family say "interested" or "shortlisted" before a yes, and no way back from the shortlist | Built: a yes at once, and a no after shortlisting (fix 10). |
| 4c | Who writes a family's yes down for them | The Project Manager or a Super Admin. The Vendor Coordinator writes down interest, a shortlist or a no. AMPM to confirm. |
| 4c | A vendor another of our weddings has on the same days | The team is warned, without the other wedding's name, and may offer it all the same. |
| 4c | The board shows quotes, a margin, "Our pick" and "Remind them" beside the options | The first three are built with 4d. A price that waits is reminded about from Approvals; reminding them of an option itself came with 4e. |
| 4c | Vendors can be sent before the family has a page for them | Built with 4e. The team can still write an answer down for them. |
| 4a | The categories, and the vendors AMPM works with | Ten categories from the data design. The vendors in the sample data are made up: AMPM's own list is needed before weddings go live. |
| 4d | A proposal approved with no budget line | Built the other way round: sharing a price says where it goes in the budget. A new line is planned at once, seen by the team alone, and the family's yes approves it. So the budget shows what is being decided. |
| 4d | Several vendors for the same work | Their prices can wait on one line, and the family chooses. A yes to one ends the question about the others. |
| 4d | The price changes after a yes | The next version goes to the family again, for the same line; what they agreed to stands until they say yes. |
| 4d | A vendor taken off after the family agreed to its price | The amount stays in the budget, and the line can be asked about again. |
| 4d | Who sets what a vendor's work costs AMPM | The Vendor Coordinator and the Super Admin. A Project Manager reads it, and may change the words and the price of a draft and share it. AMPM to confirm. |
| 4d | The quotes of the data design have a status of their own | Left out. The latest is the one that counts; one past its last day says so. |
| 4d | A thread beside a proposal, and "Ask for a quote" | The thread came with 4e. Quotes are asked for by phone and written down; nothing is sent to a vendor from the platform. |
| 4d | The family's page of a vendor's price | Built with 4e: the question under Approvals opens it. |
| 4e | The matrix lets a family say it is "interested" | Left off their pages. It decides nothing, and the board has only "Not for us", "Shortlist" and "Choose". The team can still write it down. |
| 4e | The boards say "Priya's pick", count each vendor's photos, and say that all are free and that tax is in the price | It says "Our pick". The rest is left out: whether a vendor is free is the team's own, and AMPM has not said what a price holds of tax. |
| 4e | What "None of these feels right" does | It says no to every vendor on the page, with what is missing, and AMPM looks again. |
| 4e | A conversation for each version of a price, or for each vendor | One for each vendor, so it goes on when the price changes. The Vendor Coordinator and the Project Manager on the wedding answer, and the Super Admin. AMPM to confirm. |
| 4e | How often a family is reminded of its vendors | Once a day at most, never the day they were sent, and only when somebody presses the button. |
| 4e | A price past its last day | It can't be agreed any more. The family asks for a new one, or says no. |
| 4e | Vendors in the demo's sample wedding | Invented ones, without prices. The prospect looks, and can answer nothing. |
| 4f | The data design keeps one contract on a vendor's place in a wedding | Built the other way round: a contract, and an invoice, says which vendor of the wedding it is with. So a vendor can have more than one. One with a vendor AMPM never offered is still written by name. |
| 4f | Who moves a vendor to "contracted" and "delivering" | The system, from what people do: signing the contract, and starting the work. Ending the contract takes the vendor back to "chosen". |
| 4f | A vendor with a signed contract is taken off the wedding | Refused until the contract is ended, by whoever may end it. Contracts not signed yet end with the vendor. |
| 4f | The test plan has a vendor finished by the last thing accepted | A person says it: "They're done", by the Project Manager, once everything is accepted and a contract is signed. There may be more to come, and there is no way back. AMPM to confirm. |
| 4f | Who may take something off the list of what a vendor brings | The Super Admin alone, as the matrix has it. The Vendor Coordinator and the Project Manager can change what it says. AMPM to confirm. |
| 4f | Whose choice it is that a family may ring a vendor | The Vendor Coordinator's or the Super Admin's, one wedding at a time, only for a vendor that family chose. It can be taken back. AMPM to confirm. |
| 4f | A reminder about something a vendor owes | None is sent. The page says how late it is. |
| 5a | The tables have no word for a design AMPM takes back | `withdrawn` is added. The family isn't asked about it any more and doesn't see it. |
| 5a | A family agreed to a version, and AMPM shares a newer one | The one they agreed to stands until they say yes to the newer one. A no, or a change asked for, leaves it standing. |
| 5a | Who sets where a design stands | Nobody by hand: it follows from its versions. Somebody only puts a design away, or brings it back. |
| 5a | The matrix let the Project Manager share designs, but not add a picture | The Project Manager may keep the pictures of a wedding's designs too, and no other pictures. AMPM to confirm. |
| 5a | What a version is made of | Pictures: 1 to 12, as JPEG, PNG or WebP. PDFs and drawings to download come with the files (5d). |
| 5a | The review inside the team, before a design goes out | Notes on each version, which no family reads. No sign-off by a second person: whoever may share it decides. AMPM to confirm. |
| 5a | The board shows the family's numbered marks on the picture, and "Answer Kabir" | Built with 5b. |
| 5b | Which version a family can write on | The newest it was shown, whether it has answered or not. The ones before it are only read. |
| 5b | Who at AMPM reads and answers what a family says of a design | The Creative lead and the Project Manager on the wedding, and the Super Admin, as the matrix has design threads. The rest of the team reads the design without the conversation. AMPM to confirm. |
| 5b | A wedding on hold | The family reads its designs and writes nothing. The team may still write to it. |
| 5b | AMPM has begun a next version | The family isn't told. It reads "Being changed" once it has asked for a change, and nothing new until a version is shared. |
| 5b | The board's tick, "Done in this version" | Left out. The tables have no word for a comment that was dealt with; AMPM answers it in words. |
| 5b | The board's "Compare with version 1" | Choosing a version shows it with its own comments. Two side by side are left out. |
| 5b | The board's "Add a photo you like" | Files from the family come with 5d. |
| 5b | Designs in the demo's sample wedding | Three invented ones, with AMPM's own drawings and the invented family's comments. The prospect looks, and can answer nothing. |
| 5c | An invitation had no word for "with the family", and a version none for "asked to change", "said no" or "taken back" | An invitation stands as a design does: `review` is added, and a version has the words of a design's version. One set of rules for both. |
| 5c | The tables have one text for each version; the boards show words for the bride's side and the groom's | One text for everyone, or one for each side. The family says yes to both sides at once. |
| 5c | A version had one file, needed before the yes | Up to 12 pictures, and none is needed: a reminder is often words alone. |
| 5c | Who may write and share | The Creative lead and the Project Manager on the wedding, and the Super Admin. The RSVP team changes the words of a draft and the details, and shares nothing. The matrix gave the Creative lead no right to share one. AMPM to confirm. |
| 5c | What the family wants changed | It says so with its answer. There are no pins and no conversation on an invitation. |
| 5c | The boards' sending: the day, the counts, resending, the language, "See what they see" | Phase 3, with the guests. Until then both sides read that nobody has been sent anything. |
| 5c | A yes to an invitation | Settles the words and the pictures. It makes no recipient and no link, and sends nothing (AC-09.7). |
| 5c | Invitations in the demo's sample wedding | None, and the prospect sees no tab for them. |
| 5d | Files that belong to the wedding and to no record of it had no owner | They are kept with the wedding itself. Three kinds of file are added: a guest list, a picture or idea, and a calendar. |
| 5d | Files on records: contracts, invoices, bills, prices, quotes | Listed on the same page and changed where they are. Each is there only for whoever may open that record. |
| 5d | Who shares a file with the family | Whoever runs the wedding: the Project Manager on it and the Super Admin. Finance shares a contract. Everyone on the wedding may add one, for the team alone. AMPM to confirm. |
| 5d | A list of guests and a client contract kept as loose files | Read only by those who read the guests, or that contract, elsewhere. |
| 5d | A newer version of a file the family has | Stays with the team until it is shared. The family goes on opening the one it was given, and isn't told there is another. |
| 5d | What the family sends | A contract, a guest list, a picture or idea, another file. It stays as they sent it, and they can't take it off: they ask AMPM. AMPM to confirm. |
| 5d | The boards' "Download everything", the number of pages, "See what they see", the search on a phone | Left out. A list this long doesn't need them yet. |
| 5d | The board's "Add a photo you like" on a change to a design (5b) | They send the picture as a file. The phone app can't pick a file yet: it says to use the website. |
| 5d | The programme as a file | Made when it is asked for, from what the family reads. A PDF of one function only once its timings are shared. |
| 6a | The test speaks of an hourly job | None. What is late is worked out when somebody looks, so it is never an hour old. |
| 6a | Nobody said when a vendor counts as "unconfirmed" | From 30 days before its work: a vendor the family chose that hasn't signed, and work with vendors to choose from and none chosen. The 30 days are a setting in Rules. AMPM to confirm. |
| 6a | A wedding on hold | Nothing on it is late until it goes on. |
| 6a | Bills AMPM is late in paying, failed invitations, readiness, incidents | Not in this panel. The bills are on Finance's payments page; the others come with their own slices. |
| 6a | The apps on phones today read the home's answer to the letter | What is late has an address of its own, so they go on working. |
| 6b | Nowhere to keep a calendar feed's private link | The login-token table, with a new purpose. A person has one link, shown once, and can replace or end it. It ends by itself 90 days after a phone last asked. |
| 6b | The board's calls and meetings, "Who's away", rates to check and proposals about to end | Left out. Nothing records the time of a call yet, and shifts come in Phase 4. |
| 6b | The board's "Add" | Left out. Each thing is added where it belongs, and opens there. |
| 6b | What a phone shows to whoever picks it up | Titles, days and times, with the wedding's name. Of the tasks only the person's own. No place, client or amount. |
| 6b | A wedding's day with no function on it yet | It is on the calendar all the same, under the wedding's name. |
| 6c | The board shows AMPM's margin against a target, and nobody gave one | A setting in Rules, not set. Until it is, the report gives the margins and measures them by nothing. AMPM to set. |
| 6c | "Wedding progress, deadlines, approval tracker" is one row of the table | Two reports: how the weddings are going, and what the families answered. |
| 6c | Costs beside what the family pays | Two reports, so the one with the client's amounts never holds a cost. |
| 6c | Lines approved with no cost yet | Left out of the margin, and counted in words beside it. |
| 6c | The board's one "Download" for the hub | On each report, so that a file is what its page shows and its filters are kept with it. |
| 6c | The two reports that exist | Not changed. The lead funnel still has no file to take, though Sales may (§5.16). |
| 6c | Who finds the reports | They are a page of Finance, which now opens for Project Managers, the Hotel team and Vendor Coordinators too, once weddings are on, for the pages their roles have. |
| 6d | Which money is in the accountant's file | All of it: plans and milestones clients paid, what was given back, and what hotels and vendors were paid. The gateway's fees are not kept as payments, so they are not in it. |
| 6d | A cost can be on a hotel's or vendor's invoice too | Both sheets have it, and the cost names the invoice. The totals say how much of the costs that is. |
| 6d | A cancelled invoice | It stays in the file, marked, since its number was used, and is in no total. A draft is left out. |
| 6d | More than one file can hold | The file is refused and asks for fewer days. Half of the books would look like all of them. |
| 7a | The family's home said nothing of an invoice, an agreement or vendors that wait for them | Built: its one gold card names the most pressing of all that waits. |
| 7a | The team's home said "no family is waiting" while families' requests waited | Built: its gold card says how many of their requests wait for the reader, and opens them. |
| 7a | A client's page had no way to their wedding | Built: a Weddings panel, and "New wedding" with the client already chosen. |
| 7a | Weddings are switched on by typing a word on the Rules page | Built: a switch, named in words. |
| 7a | A family that agreed a vendor's price was told they had accepted the hotel's proposal | Built: the line names the vendor and the price they agreed. |
| 7a | Files in the demo's sample wedding | Three made-up ones, drawn by the platform itself, to open. |
| 7a | Finance is not told on its home of an invoice that waits for its file | Left out. Finance is told by a notification; the home's numbers belong to the discovery launch and stay as they are until it is over. |
| 7a | A phone's calendar has days a little narrower than 44 points | Left. Seven days have to fit side by side; each is 43 wide and 48 tall. |
| 7b | A family's open question about a price changed to a newer price under their thumb | Fixed. The question belongs to the version it was asked about, and closes when another takes its place. |
| 7b | A design or an invitation was approved by one press | Fixed. It is asked once more, as a price or a hotel is (D-250). |
| 7b | A client's home did not show an agreement that waits, and sold a plan to one who had just said yes to full management | Fixed. The agreement comes first; after the yes the home and the Wedding tab say the wedding is being set up. |
| 7b | The family's home named an approval due next week above an invoice due today | Fixed. Whichever is wanted first comes first. |
| 7b | "Check the highlighted fields" stayed on screen after the form was put right | Fixed. It goes with the next message, or with its form. |
| 7b | The same vendor for two functions read the same in approvals, questions and lists | Fixed. The function is named. |
| 7b | Nothing said that a function is on a day outside the wedding's | Fixed. The form, the list and the function's page say so. It is still allowed: dates may be rough. |
| 7b | The first visit downloaded 8.4 MB of script | Cut to 6.5 MB: only the icons in use, and the words of one language in the checks of forms. |
| 7b | The app is one download, so a first visit on slow 4G takes about 13 seconds | Fixed on 25 December (D-349): 5.5 seconds to sign-in, 7 to a family's home and 9.5 to the team's. A browser fetches the clients' or the team's screens, not both, and much smaller font files. Shortened again the same day (D-351): 3.2 seconds to sign-in, 4.7 to a family's home and 4.3 to the team's, with AMPM's name on screen after 1.1. Later visits take under a second. |
| 7b | After an answer is written down for a family, the old row stays about a second | Fixed on 25 December (D-349). The row moves as soon as the answer is saved, before the lists are read again. |

## 7. What is needed from you and AMPM

**Nothing blocks building.** Each open AMPM answer is a setting with a default, so a late answer changes a value, not code.

| Question for AMPM | Default until answered | First used |
|---|---|---|
| R5: a separate login for each representative | Yes | 1d |
| R6: does one approval settle it, or both? | One, for everything | 2a |
| R7: which amounts does the family see? | Planned and approved amounts, invoices and payment status; not actual spend | 3e |
| R9: which staff see AMPM's costs? | As the permission matrix has it | 3a |
| R18: how big a change needs review? | 10% on a line, 5% of the total, any new date or venue; above 15% of the total, a Super Admin decides. Three days to look again. All in Settings, Rules | 3f |
| Which accounting software? | Built: an Excel file, as the developer chose on 26 October. A format of Tally's or Zoho's can follow if the accountant asks. | 6d |

**AMPM's material, by module:** budget categories (3), vendor categories and sample vendors with portfolios (4), first designs (5), the pilot wedding (7). Synthetic data stands in until then.

**From you**

1. The order in section 2. *Default: as written.*
2. Wedding tools off in production until you turn them on. *Default: yes.*
3. One new code library to make PDFs, for the budget statement (3e) and programmes (5d). The repository had none; you chose PDFKit on 23 December (D-326).

## 8. Done means

- Flows 3 to 6 run from an accepted agreement to an approved plan, on phone, tablet and web.
- Every acceptance case named above passes as an automated test. AC-06.1's checklists wait for their Phase 4 tables, and AC-06.2 is rewritten for the two equal representatives (Q5).
- No cost, margin, quote, vendor contact or internal note appears in any client response, proven on the responses themselves.
- `pnpm check`, the API e2e suite and the generated authorisation suite are green on every slice.

## 9. Gate G2, 24 December 2026

Run on a copy of its own on the developer's Mac, never on production. Every person and wedding in it is made up.

| What was checked | Result |
|---|---|
| Flows 3 to 6 on phone, tablet and web, as a client, both representatives, a demo, a prospect and each staff role | They run from an accepted agreement to signed contracts. 20 faults found, 19 fixed at the gate and the last one on 25 December (the main ones are in §6) |
| AC-34.3: 100 staff on 40 weddings, 50 seconds | 6,565 answers, no error; 95% in under 40 ms (limit 400) and 99% in under 61 ms |
| AC-34.3: a dashboard on 4G (9 Mbps) | 2.9 s on a first visit, 0.9 s after it (limit 3) |
| The same on slow 4G (1.6 Mbps) | About 13.5 s on a first visit, over the limit; 1.0 to 1.5 s after it. Since D-349, 9.5 s on the team's first visit and 7 s on a family's, still over it; 1.0 s after it. Since D-351, 4.3 s on the team's first visit and 4.7 s on a family's; 0.7 s after it |
| No cost, margin, quote, contact or note reaches a client | 130 raw answers searched for planted secrets: none |
| One family and another's wedding, on the same client account (AC-06.3) | Every address of a family's answers 404, by a test that finds the addresses itself |
| Clients on 275 staff addresses | All 404 |
| WCAG 2.1 AA on 63 pages, by axe | One kind of finding left, on purpose: links whose spoken name says more than their text |

To run the load test again, see the head of `apps/api/scripts/wedding-load.ts`. It refuses any database whose name does not end in `_load`.

**Checked again on 25 December,** on `main` at `7b0e8496`, before Phase 3, with weddings on: 1,527 API tests and 4,737 app tests pass, and 422 page views as seven people and the demo showed no crash, no page too wide and only the refusals the matrix asks for. This was the first look at the split app (D-349) with weddings on. Nothing had to be fixed.

**Not covered:** a real phone with a screen reader, and AMPM's own pilot wedding. AC-31.3 (renaming a status label) has no test, as labels are in the code and nobody can rename one.
