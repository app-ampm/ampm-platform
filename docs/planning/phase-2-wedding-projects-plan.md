# Phase 2 plan: wedding projects first

**Date:** 21 December 2026 · **For:** the developer (AMPM's one-person team with Claude Code, D-012) · **Status:** proposed

Phase 2 (Wedding planning) starts now, beside the hotel discovery launch (D-251). This plan sets the order of the whole phase and cuts its first module, **wedding projects and functions** (data-model modules E and F), into nine slices.

When the module is done, AMPM turns an account into a wedding, puts its team and the two family representatives on it, links its hotels, and plans its functions and programme. The family opens My Wedding and sees all of it.

The audit was taken on `main` at `111c7de5`. It read the design package and the code, and ran the real permission engine on wedding cases. No tests were run and production's data was not looked at.

## 1. Where it stands

**Already built, so not planned again**

| Piece | Where |
|---|---|
| Every wedding status and move, functions and readiness too | `packages/policy/src/statuses.ts`, `transitions.ts` |
| What a client may open while the wedding is active, on hold, closed or archived | `packages/policy/src/entitlements.ts` |
| Queries scoped to the weddings a person is on | `apps/api/src/db/scoping.ts` (`recordScope`) |
| `project_members`, and an API to invite the two representatives | `apps/api/src/modules/admin/client-logins/` |
| A `project_id` column waiting on enquiries, saved hotels, agreements, payments, booking milestones, documents and chat | `schema.prisma` |
| Agreements for any AMPM service, accepted by the client in the app | D-240 |

**Not built:** the six tables (`wedding_projects`, `project_hotels`, `external_venues`, `function_types`, `functions`, `function_programme_items`), the API modules, and every screen: TW-30 to TW-35 for the team, CP-20 to CP-23 for the client.

**What would break if we only added the tables and screens**

1. **A Project Manager cannot create a wedding or list their own.** The matrix gives them both on assigned weddings only. A new wedding has no team yet and a list names no wedding, so the engine answers `not_assigned`. The same rule refuses them the hotel enquiries queue today, although the app shows them that area.
2. **An existing client cannot become a representative.** The invite refuses an email that already has a login (409), and nearly every engaged client already has one from hotel discovery.
3. **A second representative would have no account.** The invite creates the user and the membership but no account contact, which is how the app finds a client's account.
4. **On hold and closed would change nothing for the client.** The API treats any active membership as an active wedding (`principal.service.ts`).
5. **An engaged client without a subscription sees no hotels.** `reachWhere` knows only "all hotels" and "demo hotels"; "the wedding's hotels" matches nothing (AC-06.7).
6. **Chats never carry the wedding,** so its Project Manager cannot see them: `chat-writes.service.ts` always sends no project.
7. **The seed and three e2e suites (`auth-activation`, `client-logins`, `demo-restore`) put people on weddings that do not exist,** which a foreign key will refuse.

## 2. The order of Phase 2

One change to the build plan (§3, Phase 2): **approvals come before budget and vendors.** A budget line locks when it is approved (flow 4), and so do vendor proposals, designs, menus and invitations (flow 5). Built last, approvals would mean reopening budget and vendors to add the lock.

| # | Module | Data model | Needs from AMPM first |
|---|---|---|---|
| 1 | **Wedding projects, functions and programme (this plan)** | E, F | nothing |
| 2 | Approvals and client requests | I, part | R6: does one representative approve, or both? R18: which changes count as material? |
| 3 | Budget, contracts and invoices | G | R7: which amounts does the client see? Budget categories |
| 4 | Vendors, proposals and deliverables | H | Vendor categories and sample vendors |
| 5 | Design studio and invitation editor | I, part of J | First design assets |
| 6 | Tasks, calendar, accounting export, reports | M | nothing |
| 7 | Flows 3 to 6 walked end to end, gate G2 | all | A pilot wedding chosen |

Each later module gets its own audit and plan when it starts.

## 3. The nine slices of module 1

Each slice is one pull request and follows the house order: contract, permission, table, API, hook, screen, tests.

| Slice | Delivers | Proves |
|---|---|---|
| **1a Foundation (API)** | `wedding_projects` with its code and foreign keys. Create, list, read and edit. Creating links the account's unlinked saved hotels, enquiries, agreements and booking milestones, and puts the lead on the wedding. The permission fix for gap 1. The off switch (§4). The seed and those three suites get a real wedding. | AC-06.1, 06.3, 06.4 |
| **1b Team screens** | A Weddings area. TW-30 list with filters, TW-31 create wizard (also from a client's account), TW-32 dashboard with the parts that exist. | AC-06.1 on screen |
| **1c Status** | Start planning, put on hold with a reason, resume to the earlier status. The client's access follows the wedding's status, at once. Notices to the team and the family. | Matrix §3 and §7 |
| **1d People** | TW-33: the team and the two representatives, with existing logins accepted and the account contact added. Removing someone ends their access on their next request. | AC-06.5; AC-06.2 rewritten for Q5 |
| **1e Hotels and venues** | The wedding's hotels by role, venues outside hotels, hotel contacts for Hospitality on their own weddings, and gap 5. | AC-06.7 |
| **1f Functions (API)** | Function types as reference data, functions, programme items. Date, time and venue rules; cancelling keeps the record. | AC-07.3, 07.4, 07.5 |
| **1g Function screens** | TW-34 list by day and TW-35 workspace, with Overview and Programme. Creative edits only theme and dress code, Hospitality only logistics notes. | Matrix §5.6 |
| **1h Client: the wedding** | My Wedding opens. CP-20 home with countdown and team, CP-21 overview and contacts. New chats carry the wedding. | CP-20, CP-21 |
| **1i Client: functions** | CP-22 list and CP-23 workspace (Programme, Venue). The read-only sample wedding in the demo. Flow 3 walked end to end on phone, tablet and web. | AC-03.5, Flow 3 |

**Left out on purpose**

- Readiness and closure checklists: their tables are Phase 4. AC-06.1 expects them at creation, so that line moves with them.
- Moves to pre-production, ready and closed: they wait for approvals, readiness and final accounts.
- Budget, vendor and guest cards on the dashboards: each arrives with its module, and nothing stands in for it until then.
- "Request a change" (CP-36): module 2. Until then the client uses live chat.

**Pace.** On 17 December, 19 slices merged in about 13 hours, some 45 minutes each. Nine slices at that pace are one to two working days; 1a, 1d and 1i are larger than most.

## 4. Running beside the discovery launch

- **Off in production until you turn it on.** Deploys ship from `main`, so wedding code will reach production with the next discovery fix. A configuration switch, off by default as the hotel form's is, hides the Weddings area and answers 404 on its routes. With it off no wedding can exist, so My Wedding stays locked.
- **Migrations only add.** Before the first deployment that carries 1a, count production's rows whose `project_id` matches no wedding. One such row would stop the foreign key, and the deployment with it.
- **The redesign.** Another session is changing colours and fonts in `packages/tokens` (Festival Night, D-259). Slice 1a touches no screen, so the two cannot collide. Merge the redesign before 1b if it is ready; if not, new screens use tokens only and change with it.
- **Launch work comes first.** A discovery fix interrupts a wedding slice, never the other way round.

## 5. Gaps in the design, and the answer this plan takes

Each becomes a decision record in its slice, with `docs/data-model.md` updated in the same pull request.

| Gap | Proposed answer |
|---|---|
| A Project Manager's "assigned" permission cannot cover a new wedding or a list | The route declares which it is. Creating is allowed if the role holds the permission, and whoever creates joins the team. Lists return only the person's own weddings. The matrix does not change. |
| The code `AMPM-YYYY-NNN`: which year? | The year it is created, so moving the wedding never changes the code. Numbers come from one database sequence, as the hotel form's do, so two people creating at once cannot clash. |
| The mocks show `AMPM-UDR-0217` | Follow the specification. |
| Resuming needs the status before the hold, and there is no column | Add `status_before_hold`, as account suspension has (D-215). |
| The hold reason is internal, but CP-20 shows the client a reason | Two fields: the internal reason, and an optional message to the client. |
| A second wedding on one account | The wizard lists the account's unlinked records, ticked, and links only those left ticked. |
| One client on two weddings with different statuses | The menu follows the more open one; each wedding's own pages check that wedding's status. |
| Cancelled functions show a date, and there is no column | Add `cancelled_at`. |
| Hospitality edits "logistics notes", and there is no column | Add `logistics_notes`, internal. |

## 6. Decisions wanted

**From you.** Slice 1a depends only on the first; the plan proceeds on the defaults unless you change one.

1. Wedding tools off in production until you turn them on. *Default: yes.*
2. Approvals before budget and vendors. *Default: yes.*
3. An optional message to the client when a wedding goes on hold. *Default: yes.*

**From AMPM, before module 2.** R6 (one approval or both), R18 (material changes) and R7 (amounts the client sees), then the vendor and budget categories. R5 (a separate login for each representative) is already built that way and waits for a countersign. None of these blocks module 1.

## 7. Done means

- Flow 3 runs from an accepted agreement to a wedding in planning, with the family looking at it, on phone, tablet and web.
- AC-06.1 (without checklists), 06.3, 06.4, 06.5, 06.7, 07.3, 07.4, 07.5 and 03.5 pass as automated tests.
- No internal note, contact or amount appears in any client response, proven by tests on the responses themselves.
- `pnpm check`, the API e2e suite and the generated authorisation suite are green on every slice.
