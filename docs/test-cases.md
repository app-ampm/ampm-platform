# AMPM Platform — Test Cases Mapped to Acceptance Criteria

**Status:** DRAFT v0.2, 25 October 2026. AMPM's decisions of 25 October applied where they change a test (§0a) and stamped on every assumption in §0. Not yet signed off.
**Companions:** [requirements-audit.md](requirements-audit.md) (Q numbers), [data-model.md](data-model.md) (A-1 to A-30), [permission-matrix.md](permission-matrix.md) (P-1 to P-11, §7 transitions, §8 automation, §9 audited actions), [field-matrix.md](field-matrix.md) (validations), [architecture.md](architecture.md) (T-1 to T-14, §6 enforcement, §12 delivery), [user-flows.md](user-flows.md) (Flow 1 to 12, U-1 to U-12), [wireframes.md](wireframes.md) (screen IDs, W-1 to W-15).
**Source of truth being extended:** SPEC §12 (fifteen acceptance test scenarios), §14 ("test cases mapped to acceptance criteria"), §10 (technical and non-functional requirements), §11 (phase exit criteria), §7 (statuses), §8 (automation), §9 (reports and exports).

The fifteen scenarios in SPEC §12 are acceptance criteria AC-01 to AC-15. SPEC §10, §7, §8 and §9 and the audit's findings imply further criteria the spec does not list as scenarios; they are AC-16 to AC-36 and each names its source. Every criterion has at least one test, every test cites the flow and screens it exercises, and the traceability matrix in §2 is the index.

---

## 0. Assumptions register

Verification-specific assumptions. Data-model (A), permission (P), technology (T), flow (U) and wireframe (W) assumptions are cited where they apply.

| ID | Audit ref | Assumption adopted in this draft | If AMPM decides otherwise |
|---|---|---|---|
| V-1 | Q2, A-2, T-3 | Payment tests run against the gateway's sandbox with test keys and simulated webhooks, plus the manual bank-transfer path. No real card or bank data is ever used. **AMPM (2026-10-26): Confirmed. Razorpay sandbox for the contract tests.** | Offline-only payments deactivate the gateway tests; a different gateway swaps the sandbox. |
| V-2 | Q11, A-11, T-4 | Messaging tests use provider sandboxes. WhatsApp template delivery is stubbed until templates are approved; delivery-status webhooks are simulated. **AMPM (2026-10-25): Partly decided. Provider sandboxes depend on the provider choice.** | Dropping a channel removes its tests. |
| V-3 | Q13, A-13, U-9 | Authentication tests cover email and password, authenticator codes for staff, optional phone OTP for clients, and guest token links. There is no registration test because there is no registration. **AMPM (2026-10-25): Changed. OTP sign-in tests for clients and prospects.** | Phone-OTP-only for clients changes AC-17 only. |
| V-4 | Q1, T-11 | Offline tests (AC-33, AC-13.5, AC-14.5) run in Phase 4 using browser offline emulation in the end-to-end runner. **AMPM (2026-10-25): Changed. Offline tests move to the first release and run on native builds.** | Without offline support those tests are removed. |
| V-5 | Q15, A-15, T-12 | Load tests run at twice the sizing assumptions: 100 concurrent staff users, 1,500 guests responding within one hour, 500 hotels searchable, with the targets of T-12. **AMPM (2026-10-25): Changed. Load profiles rescaled to 200 hotels and 20 weddings; staff and guest numbers to be confirmed.** | Different volumes rescale the profiles; different targets rescale the thresholds. |
| V-6 | Q17, A-17 | Retention tests use accelerated clocks: retention periods are configuration and are set to minutes in the test environment. **AMPM (2026-10-25): Changed. Retention tests cover the approval workflow, not automatic deletion.** | Periods change the configuration, not the tests. |
| V-7 | Q8, A-8, P-5 | Identity-document tests use synthetic images and a syntactically valid but fictitious Aadhaar-format number to prove rejection. No real identity document ever enters a test environment. **AMPM (2026-10-25): Confirmed. Synthetic identity test data.** | None. |
| V-8 | Q4, A-4, P-3 | Finance-leak tests assert the absence of internal fields by comparing every client-facing response against the serialiser schema, not by spot checks. **AMPM (2026-10-25): Confirmed. Finance-leak tests across screens, exports, notifications and APIs.** | A transparent fee model keeps the tests; the internal fields still exist. |
| V-9 | Q7, A-7, U-5 | RSVP tests assume one token per household. A dormant test set for a single open wedding link is listed under AC-10 and activated only if AMPM chooses that model. **AMPM (2026-10-25): Changed. The per-side link tests activate; household-token tests become the alternative.** | Activate the dormant set. |
| V-10 | Q3, Q10, A-28, P-7 | Demo isolation tests assume demo data in the same database behind flags; the tests prove that no query path reaches non-demo rows. **AMPM (2026-10-26): Changed. Demo content: three real hotels with indicative prices and no expiry; isolation tests stand.** | A separate demo database replaces these with an environment-separation check. |
| V-11 | Q10, A-10 | Phase exit packs assume the Phase 1 scope of A-10 (demo, full consultancy statuses, online payment, built-in CMS). **AMPM (2026-10-25): Changed. Exit packs follow the first-release scope.** | Items leaving Phase 1 move their tests to the later phase's pack. |
| V-12 | Q16, A-16 | GST invoice tests assume AMPM issues invoices from the platform. **AMPM (2026-10-25): Dropped. No GST invoices from the platform.** | If invoices come from an accounting system, AC-36.3 and AC-36.4 are dormant. |
| V-13 | Q14, T-13 | Backup and restore drills run quarterly in staging; the first drill is a Phase 5 exit gate. Recovery point and time are measured, not assumed. **AMPM (2026-10-26): Changed. The restore drill is the monthly pgBackRest rehearsal into staging and the quarterly rebuild; AC-22 measures the recovery point and time.** | Tighter targets change the thresholds. |
| V-14 | Q5, P-9 | On-behalf decision tests require an evidence document and assert the audit badge. **AMPM (2026-10-25): Confirmed. On-behalf decision tests stand.** | Forbidding on-behalf decisions turns those tests into denial tests. |
| V-15 | Q17 | Test data is synthetic: fictitious names, phone numbers in reserved ranges, example-domain emails, generated images. Staging never holds real guest data (architecture §12). **AMPM (2026-10-25): Not addressed, stands. Not addressed; stands.** | None. |
| V-16 | SPEC §12 last scenario, architecture §4 row 20 | The authorisation suite is generated from permission-matrix.md §5 and §6, so a change in the matrix changes the tests without hand editing. **AMPM (2026-10-25): Not addressed, stands. Not addressed; stands.** | None. |

---

## 0a. Changes from AMPM's decisions (25 October 2026)

| Decision | Test changes |
|---|---|
| Q7 links per side or combined; no editing after submission | AC-10.11 to AC-10.13 are activated as the per-side tests and rewritten below; AC-10.3 (guest edits) becomes a denial test; AC-10.1 identifies the household on a side link |
| Q20 live chat | New criterion AC-37 below |
| Q6 department-based access | New criterion AC-38 below |
| Q3 renewal restores data | New test AC-02.11 below; AC-02.8 (trial) is dormant because the demo serves as the trial |
| Q10 only Eva's authorised personnel approve exceptions | AC-13.2 and AC-15.6: the Project Manager's authorisation attempt must return 403; only SA succeeds |
| Q13 mobile OTP for prospects and clients | New test AC-17.9 below; AC-17.2 becomes the OTP path for every client sign-in; AC-17.6 applies to staff only |
| Q1 native apps with offline use at launch | AC-33 and the offline tests AC-13.5 and AC-14.5 move to the first release and run on native builds (V-4 changed); two tests added, AC-33.5 and AC-33.6 |
| Q8, Q17 no automatic deletion | AC-15.8 and AC-27.3 become approval-workflow tests: the retention job proposes, nothing is deleted until SA approves |
| Q16 no GST invoices | AC-36.3 and AC-36.4 are dormant |
| Q4 milestone payments not online in the first release | Any test paying a milestone online (CP-25) is dormant; AC-28.1 covers subscription payments only |
| Q12 no website editing | No CMS tests remain active; AC-25.1 covers reference data only |
| Q15 about 200 hotels and 20 weddings | AC-34 profiles rescaled: 200 hotels, 40 concurrent staff, 20 weddings, guest numbers to confirm |
| AMPM's own acceptance checklist (20 items) | Mapped to tests in the table at the end of this section |

#### AC-02.11 Renewal restores access and preserves data
- **Type and priority.** End to end with the gateway sandbox, P1, Phase 1, automated.
- **Principal.** CR; SYS.
- **Steps.** Let a subscription expire with six saved hotels and two enquiries; purchase a new subscription; complete payment.
- **Expected.** A new `subscriptions` row active for one month from activation; the six saved hotels and both enquiries are reachable again with their history; nothing was deleted in between.
- **References.** Flow 1 revised; CP-11, CP-01; Q3. Automated in `apps/api/test/renewal-keeps-records.e2e-spec.ts`.

#### AC-10.11 Side link: a guest identifies their household
- **Type and priority.** End to end, P1, Phase 3, automated.
- **Principal.** GU.
- **Steps.** Open the bride-side link; enter a name and phone; enter the code that comes; proceed. Then with a name that is nearly right, a number that is nobody's, a household of the groom's side, and a name and number that two households have.
- **Expected.** The name of a guest or of the household, with the number of one of its guests, gets a 6-digit code on that number, and by email where the list has one, when exactly one household of that side has both; the code opens it, once, within five minutes and five tries. Capitals, accents, stops and spaces do not matter. Everybody reads the same, that a code is on its way if they are on the list; anything else makes a request for the RSVP team, and so does "I didn't get a code"; a groom-side household is not found through the bride-side link. Only the household's name and how many it is are shown before the guest says that it is theirs. Ten tries an hour for a number, and a check that a person is trying.
- **References.** Flow 7 revised; GR-01, GR-02; P-4 changed (Q7); D-364. Automated in `apps/api/test/rsvp.e2e-spec.ts`.

#### AC-10.12 Unmatched guests are held for review
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Steps.** Give a name and phone not on the list, twice; as the team, say whose household it is, and close another with a reason.
- **Expected.** One request for the team with how often it was asked and the households it could be; no household and no guest is made of it, so nothing is counted. A match that was wrong can be taken back: the name and number open the household no more, and pages opened with them end. The RSVP team on the wedding is told, at most once an hour. Once the team has said whose household it is, the same name and number opens it with a code sent to that number, and another name with that number does not.
- **References.** TW-57 (Q7); D-364, D-370. Automated in `apps/api/test/guest-help.e2e-spec.ts`; the guest's page in `apps/web/e2e/rsvp.spec.ts`, the team's in `apps/mobile/src/features/guest-help/guest-help-screen.test.tsx`.

#### AC-10.13 Submitted responses are locked; corrections go through the team
- **Type and priority.** End to end, P1, Phase 3, automated.
- **Principal.** GU; RG (a).
- **Steps.** Submit a response; reopen the link and attempt to change it; submit a correction request; RG applies the correction.
- **Expected.** The reopened link shows the submitted summary and no editable fields, and a second reply is refused (409); the correction request creates a `guest_support_requests` row of type correction with the household known, which the team marks as sorted; RG's change writes the same attendance rows with `response_source` ampm_call and a new snapshot.
- **References.** GR-07, GR-09, TW-51, TW-57 (Q7); D-365. Automated in `apps/api/test/rsvp-reply.e2e-spec.ts`, the pages in `apps/web/e2e/rsvp-reply.spec.ts` (D-369), the journey and the room, told once and then the team's (D-387), in `apps/api/test/rsvp-travel.e2e-spec.ts` and `apps/web/src/features/rsvp/travel-page.test.tsx`, and who looks after a request in `apps/api/test/guest-help-owner.e2e-spec.ts` (D-370).

#### AC-17.9 One-time code sign-in for prospects and clients
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Principal.** DP; CR.
- **Steps.** Enter an authorised number, one from another country, and an authorised email; enter the code; enter a wrong code; enter an expired code; enter a number AMPM never invited.
- **Expected.** One code goes to the mobile and the email on file, whichever was typed (for a demo somebody opened on the website, to the typed one alone, which then keeps the demo); session created on the correct code; wrong and expired codes refused with the same words; the uninvited number receives a neutral message and no session; codes are single use, expire in five minutes and are spent after five wrong tries.
- **References.** AUTH-06; P-6 changed (Q13); D-147, D-442. Automated in `apps/api/test/client-sign-in.e2e-spec.ts` and `apps/api/test/sign-in-expiry.e2e-spec.ts`.

#### AC-33.5 Local data is protected
- **Type and priority.** Security on native builds, P1, first release, automated.
- **Steps.** Inspect the app's local store on a device after use; sign out; inspect again.
- **Expected.** The store is encrypted at rest with a key that never leaves the phone, and an app built without the cipher keeps nothing; only the user's role-scoped data is present; the file and its key go on sign-out, at once and without a signal too. A sign-in that AMPM ended takes away all it answered, and only what its owner did and AMPM hasn't heard of waits for them; nobody else is shown it. What is kept can't be read after 72 hours without AMPM (setting `wedding_day.phone`), nor by turning the phone's clock back.
- **References.** Architecture §0a (Q1); D-412. Automated in `apps/mobile/src/lib/day-store/` (`day-file.native.test.ts`, `day-keeper.test.ts`, `day-keeper.changes.test.ts`) and `apps/mobile/src/navigation/sign-out.test.tsx`.

#### AC-33.6 Offline state and pending changes are visible
- **Type and priority.** End to end on native builds, P1, first release, automated.
- **Steps.** Go offline; make three changes; observe the indicator; reconnect.
- **Expected.** The app shows an offline banner and the count of pending changes; after reconnect the count drains to zero and each change appears on the server with its original time; no change is lost. A sign-out while some wait asks first. On the phone app a sign-in lasts up to three days while it is used, and says so before it ends.
- **References.** TW-73, TW-74, TW-76 (Q1); D-414, D-415. Automated in `strip-words.test.ts`, `sent-card.test.tsx` and `updates-question-host.test.tsx` of `apps/mobile/src/features/day-phone/`, and in `apps/api/test/phone-sign-in.e2e-spec.ts`; airplane mode itself is walked by hand on an iPhone and an Android phone.

### AC-37 Live chat alongside tracked requests (Q20)

#### AC-37.1 A client conversation reaches staff in real time
- **Type and priority.** End to end, P1, first release, automated.
- **Principal.** CR; SM.
- **Steps.** Open CP-42 and send a message; as SM watch TW-98.
- **Expected.** The conversation appears in the queue within two seconds; the reply reaches the client without a refresh; read receipts update; a push notification is sent when the client app is in the background.
- **References.** CP-42, TW-98; data-model §18a; D-223. Automated in `apps/api/test/chat.e2e-spec.ts`, `apps/api/test/chat-gateway.e2e-spec.ts`, `apps/api/src/modules/admin/notification/notification.push.spec.ts` and `apps/api/src/modules/chat/chat-away.spec.ts`.

#### AC-37.2 A message becomes a tracked request
- **Type and priority.** API integration, P1, first release, automated.
- **Steps.** As SM turn a message into a change request.
- **Expected.** A `client_requests` row with the message as description and `messages.client_request_id` set; the request follows Flow 6; the conversation shows the link.
- **References.** TW-98, CP-36.

#### AC-37.3 Chat never carries an approval
- **Type and priority.** API integration, P1, first release, automated.
- **Steps.** Attempt to approve a proposal or set a budget figure from a chat endpoint.
- **Expected.** No such capability exists; approvals come only through the approval routes.
- **References.** Permission-matrix §0a.

#### AC-37.4 Conversations are isolated
- **Type and priority.** Generated authorisation suite, P1, first release, automated.
- **Principal.** CR of account A; DP.
- **Steps.** Request account B's conversation and message ids.
- **Expected.** 404. A demo has no chat: its "Talk to AMPM" goes to Sales, on the lead.
- **References.** Architecture §6; D-206. A chat about a wedding ends for its family with their time to read it: `apps/api/test/chat-of-a-wedding.e2e-spec.ts` (D-448). Automated in `apps/api/test/chat.e2e-spec.ts`, `apps/api/test/chat-gateway.e2e-spec.ts` and `apps/api/test/demo-reach.e2e-spec.ts`.

#### AC-37.5 Unanswered conversations surface
- **Type and priority.** Job test, P2, first release, automated.
- **Steps.** Leave a conversation unassigned beyond the configured minutes.
- **Expected.** Highlighted on TW-98 and TW-01; the department lead notified.
- **References.** TW-98. The highlight is automated in `apps/mobile/src/features/chat-console/chat-console.test.tsx` and `apps/mobile/src/features/dashboard/dashboard.format.test.ts`.

### AC-38 Department-based access (Q6)

#### AC-38.1 A department sees only its own sections
- **Type and priority.** Generated authorisation suite, P1, first release, automated.
- **Principal.** HT; RG (a); VC; HL (a).
- **Steps.** As each, request guest records, vendor quotes, hotel rate cards and rooming for an assigned wedding.
- **Expected.** Each receives only the resources permission-matrix §5 grants its role; everything else is 404; the mobile navigation shows only those areas.
- **References.** Permission-matrix §5; W-2. Automated in `packages/policy/src/staff.golden.test.ts`.

#### AC-38.2 Project membership bounds every department
- **Type and priority.** Generated authorisation suite, P1, first release, automated.
- **Principal.** RG (a) on wedding A.
- **Steps.** Request wedding B's guests.
- **Expected.** 404.
- **References.** Permission-matrix §1 layer 3; D-309. Automated in `packages/policy/src/staff.golden.test.ts` and `apps/api/test/weddings.e2e-spec.ts`.

#### AC-38.3 Cost visibility is limited to authorised users
- **Type and priority.** Schema assertion, P1, first release, automated.
- **Principal.** Every staff role.
- **Steps.** Fetch vendor quotes, hotel internal amounts and budget internal cost as each role.
- **Expected.** Only the roles of permission-matrix §4 receive the fields; all others receive responses without them.
- **References.** Permission-matrix §4; Q6 open point. Automated in `apps/api/test/budget-audiences.e2e-spec.ts`, `apps/api/test/hotel-audiences.e2e-spec.ts` and `packages/policy/src/engine.golden.test.ts`.

### AMPM's acceptance checklist mapped to tests

| AMPM's scenario (25 October 2026) | Tests |
|---|---|
| A prospect cannot access the full hotel database without AMPM-authorised access | AC-03.2, AC-03.3, AC-17.9 |
| A verified demo user sees only the permitted demo information | AC-03.2, AC-03.5, AC-03.8 |
| A client can purchase the Rs 50,000 hotel discovery subscription online | AC-02.1 |
| Successful payment activates the one-month subscription | AC-02.1, AC-02.5 |
| Expiry changes access without deleting saved hotels or enquiries | AC-02.7, AC-32.2 |
| Renewal restores active discovery access and preserves previous data | AC-02.11 |
| A hotel-discovery-only subscriber cannot access vendor selection | AC-02.2 |
| AMPM can activate wedding management after the client appoints the company | AC-06.1, AC-32.1 |
| Client screens and APIs never reveal internal costs, margins or private vendor rates | AC-05.2, AC-08.5, AC-12.3, AC-36.1 |
| Only authorised family representatives can access the client wedding portal | AC-06.2, AC-06.3, AC-06.5 |
| Guests cannot access another household's information or edit the master RSVP list | AC-10.6, AC-10.11, AC-10.13 |
| Department managers cannot access unrelated departments | AC-38.1, AC-38.2 |
| Essential operational information remains accessible offline | AC-33.1 |
| Offline updates synchronise when connectivity returns | AC-33.2, AC-33.3, AC-33.6 |
| An incomplete readiness check cannot be bypassed without an authorised exception | AC-13.1, AC-13.2 |
| Both tracked requests and live chat work as intended | AC-37.1 to AC-37.5, AC-10.13 |
| Approved changes create a new version and follow the approval workflow | AC-09.1, AC-09.2 |
| Wedding access becomes read-only after three months and archiving follows AMPM approval | AC-15.5, AC-15.7 |
| Archived data is retained according to AMPM's approved policy | AC-15.8, AC-27.3 |
| Public website editing is unavailable to AMPM staff in the current release | No CMS route exists; covered by the generated route inventory in AC-02.10 |

## 1. Conventions

### Test case format

Each test has an identifier `AC-nn.m` (criterion, then test), a title, and these lines: **Type and priority** (level, priority, phase, automated or manual), **Principal** (role codes from permission-matrix §2), **Preconditions**, **Steps**, **Expected**, **References** (flows, screens, companion sections, assumptions and Q numbers).

### Levels and tooling (architecture §4 row 20, §12)

| Level | Tool | Runs |
|---|---|---|
| Unit | Vitest | Every pull request |
| API integration | Supertest against a disposable PostgreSQL and Redis | Every pull request |
| Generated authorisation suite | Produced from the permission matrix CSV (V-16) | Every pull request; fails the build on drift |
| End to end | Playwright against staging, synthetic seed (§7) | Every merge to main; full pack before a phase exit |
| Contract | Adapter tests against provider sandboxes | Nightly and before release |
| Load and performance | k6 with the profiles in §6 | Before each phase exit from Phase 1 |
| Accessibility | axe-core in Playwright, plus manual screen-reader passes | Before Phase 1 exit (public, portal), Phase 3 exit (guest portal), Phase 5 |
| Security | Dependency and image scanning in CI; ZAP baseline nightly; manual penetration test in Phase 5 | As stated |
| Infrastructure | Terraform plan checks and compliance rules; restore drill | Every infrastructure change; quarterly drill |

### Priorities

**P1** blocks the phase exit and any release. **P2** must pass before the phase exit but may be waived for an interim release with a recorded reason. **P3** is tracked and fixed before launch.

### Principals used in tests

Role codes as in permission-matrix §2: SA, SM, HT, PM, CD, VC, RG, HL, FA for staff; CO, CA, CV for client users; GU for a guest token; DP for a demo prospect; SYS for jobs. "PM (a)" means a Project Manager who is a member of the project under test; "PM (other)" is a Project Manager who is not.

### Denial semantics (architecture §6)

A principal that may not see a record receives 404 with the same body as for a nonexistent record. A principal that may see a record but not perform an action receives 403. Validation failures return 400 naming the field. Status-transition violations return 409 with the guard message. Tests assert these codes exactly.

### Environments and data

All automated suites run against synthetic data from the seed in §7 (V-15). Jobs are triggered explicitly in tests rather than waited for. Clocks are injectable so expiry, reminder and retention behaviour can be tested without waiting (V-6).

---

## 2. Traceability matrix

| Criterion | Source | Tests | Flows | Screens | Phase |
|---|---|---|---|---|---|
| AC-01 Public enquiry saves source and owner; team tracks follow-up | SPEC §12 | AC-01.1 to AC-01.9 | 1 | PUB-06, PUB-09, TW-10, TW-11 | 1 |
| AC-02 Subscription activates hotel discovery without exposing wedding modules | SPEC §12 | AC-02.1 to AC-02.11 | 1, 12 | AUTH-02, CP-11, CP-01, TW-14, TW-80, TW-92 | 1 |
| AC-03 Demo account cannot access records outside demo scope | SPEC §12 | AC-03.1 to AC-03.8 | 1 | TW-11, DM-01, CP-01 to CP-07 | 1 |
| AC-04 Hotel search shows freshness; unverified availability never confirmed | SPEC §12 | AC-04.1 to AC-04.10 | 2 | CP-04, CP-05, TW-22, TW-23, TW-24 | 1 |
| AC-05 Negotiation and site visit recorded without exposing internal notes | SPEC §12 | AC-05.1 to AC-05.8 | 2 | TW-27, TW-28, CP-09, CP-10 | 1 |
| AC-06 Engaged client receives correct project and permissions | SPEC §12 | AC-06.1 to AC-06.7 | 3 | TW-31, TW-33, CP-20, CP-24 | 2 |
| AC-07 Multiple functions with independent vendors, schedules, budgets, approvals | SPEC §12 | AC-07.1 to AC-07.5 | 4, 5 | TW-34, TW-35, TW-36, TW-38 | 2 |
| AC-08 Vendor shortlist permits fewer than five, does not require ten | SPEC §12 | AC-08.1 to AC-08.5 | 4 | TW-38, CP-26 | 2 |
| AC-09 Approval refers to the exact version; revisions do not overwrite | SPEC §12 | AC-09.1 to AC-09.7 | 4, 5 | TW-39, TW-40, CP-27, CP-29, CP-34, CP-30 | 2 |
| AC-10 Self-service and assisted RSVP update the same database without duplicates | SPEC §12 | AC-10.1 to AC-10.14 | 7 | GR-01 to GR-09, TW-51, TW-53, TW-54 | 3 |
| AC-11 Attendance changes update totals and flag downstream impacts | SPEC §12 | AC-11.1 to AC-11.6 | 7, 8 | TW-52, TW-35, TW-55, TW-56, CP-33 | 3 |
| AC-12 Unauthorised users cannot reach restricted data by URL, API or file link | SPEC §12 | AC-12.1 to AC-12.10 | 11 | all | 1 |
| AC-13 Readiness cannot complete without checks or an authorised exception | SPEC §12 | AC-13.1 to AC-13.5 | 9 | TW-74, TW-64 | 4 |
| AC-14 Incidents assigned, escalated, closed with notes | SPEC §12 | AC-14.1 to AC-14.6 | 9 | TW-75, TW-76 | 4 |
| AC-15 Closure checks departures, lost and found, vendor completion, reconciliation | SPEC §12 | AC-15.1 to AC-15.8 | 10, 12 | TW-45, TW-55, TW-63, TW-84, CP-40, CP-41 | 4 |
| AC-16 Responsive and accessible interfaces | SPEC §10, T-12, W-3 | AC-16.1 to AC-16.4 | — | key screens | 1, 3, 5 |
| AC-17 Secure authentication | SPEC §10, A-13 | AC-17.1 to AC-17.9 | 11 | AUTH-01 to AUTH-05 | 1 |
| AC-18 Server-side validation on every protected request | SPEC §10, field matrix | AC-18.1 to AC-18.4 | — | all forms | 1 |
| AC-19 Encryption in transit and at rest | SPEC §10, T-2 | AC-19.1 to AC-19.3 | — | — | 1 |
| AC-20 Private file storage, expiring links, safe uploads | SPEC §10, architecture §6 | AC-20.1 to AC-20.5 | — | TW-44, CP-38, GR-05 | 1 |
| AC-21 Audit trail | SPEC §10, permission-matrix §9 | AC-21.1 to AC-21.4 | — | TW-96 | 1 |
| AC-22 Backups and tested restoration | SPEC §10, T-13 | AC-22.1 to AC-22.3 | — | — | 5 |
| AC-23 Search, filters, pagination, bulk operations | SPEC §10, W-11 | AC-23.1 to AC-23.4 | — | CP-04, TW-50, TW-60 | 1, 3 |
| AC-24 Media optimisation and controlled video delivery | SPEC §10, GP-20 | AC-24.1 to AC-24.4 | — | TW-22, CP-05 | 1 |
| AC-25 Configurable packages, categories, statuses and pricing | SPEC §10 | AC-25.1 to AC-25.4 | — | TW-92, TW-93, TW-95 | 1 |
| AC-26 Clear errors, duplicate-submission prevention, form recovery | SPEC §10 | AC-26.1 to AC-26.3 | — | PUB-06, CP-07, GR-06 | 1, 3 |
| AC-27 Retention, deletion and privacy | SPEC §10, GP-40, GP-44 | AC-27.1 to AC-27.5 | 10 | PUB-06, GR-01, TW-95 | 1, 3, 4 |
| AC-28 Integration boundaries | SPEC §10, architecture §10 | AC-28.1 to AC-28.5 | 1, 7 | — | 1, 3 |
| AC-29 Notifications and automation | SPEC §8, permission-matrix §8 | AC-29.1 to AC-29.10 | all | CP-39, TW-72, TW-94 | 1 to 4 |
| AC-30 Reports and exports | SPEC §9, permission-matrix §5.16 | AC-30.1 to AC-30.4 | — | TW-83 | 2 to 5 |
| AC-31 Status transitions and guards | SPEC §7, permission-matrix §7 | AC-31.1 to AC-31.3 | all | — | 1 to 4 |
| AC-32 Entitlement resolution and downgrades | GP-1, permission-matrix §3 | AC-32.1 to AC-32.4 | 12 | CP-01, CP-20, CP-41 | 1, 2, 4 |
| AC-33 Offline behaviour on event day | GP-34, T-11 | AC-33.1 to AC-33.7 | 9 | TW-73, TW-74, TW-76, CP-20 | first release |
| AC-34 Performance and capacity | T-12, A-15 | AC-34.1 to AC-34.5 | 2, 7 | CP-04, GR-03, TW-36 | 1 to 5 |
| AC-35 Imports | GP-22 | AC-35.1 to AC-35.4 | 7 | TW-25, TW-58, CP-31 | 1, 3 |
| AC-36 Finance integrity | A-4, GP-17, GP-18 | AC-36.1 to AC-36.6 | 3, 4, 10 | TW-36, TW-81, TW-84, CP-24, CP-25 | 2, 4 |
| AC-37 Live chat alongside tracked requests | Q20 | AC-37.1 to AC-37.5 | 6 | CP-42, TW-98 | first release |
| AC-38 Department-based access | Q6 | AC-38.1 to AC-38.3 | 11 | TW-01 | first release |

---

## 3. Phase exit packs (SPEC §11; scope per V-11)

| Phase | Exit criterion in the spec | Criteria whose P1 and P2 tests must pass | Also required |
|---|---|---|---|
| 1 Foundation | Lead-to-subscriber journey tested; private data protected | AC-01, AC-02, AC-03, AC-04, AC-05, AC-12, AC-17, AC-18, AC-19, AC-20, AC-21, AC-24, AC-25, AC-26, AC-32 (subscriber rows), AC-35.1 | AC-16 for public pages and the portal; AC-28 for payment, email, SMS and video; AC-34.1 search load |
| 2 Wedding planning | A sample wedding planned and approved end to end | AC-06, AC-07, AC-08, AC-09, AC-29 (planning rules), AC-30 (planning reports), AC-31, AC-36.1, AC-36.2, AC-36.5 | AC-23.3 vendor lists; AC-32 engaged rows |
| 3 Guest operations | Guest data flows into operational reports | AC-10, AC-11, AC-23, AC-27.2, AC-27.3, AC-28.3, AC-30 (guest reports), AC-35.2 to AC-35.4 | AC-16 for the guest portal; AC-34.2 RSVP burst |
| 4 Live execution | A simulated event managed through closure | AC-13, AC-14, AC-15, AC-29 (execution rules), AC-33, AC-36.3 to AC-36.6 | AC-32 closure rows; AC-27.4, AC-27.5 |
| 5 Stabilisation | Critical defects resolved; launch checklist signed | Every criterion's P1, P2 and P3; AC-22 restore drill; AC-34 full profile; AC-16 full audit; penetration test findings closed | Launch checklist in architecture §13 |

---

## 4. Acceptance criteria from SPEC §12

### AC-01 Public enquiry saves source and owner; team tracks follow-up

#### AC-01.1 Website enquiry creates a lead with source and consent
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Principal.** Visitor; then SM.
- **Preconditions.** Lead source `website` active; privacy notice version 3 published; Sales user exists.
- **Steps.** 1. Submit PUB-06 with name, email, tentative dates, destination, guest estimate, requirements, marketing consent ticked. 2. Sign in as SM, open TW-10.
- **Expected.** A `leads` row with status `new`, `source_id` = website, `consent_marketing` true, `consent_at` set and the notice version recorded; Sales notified; the lead appears in the New column; PUB-09 shown to the visitor with no echoed data beyond the first name.
- **References.** Flow 1; PUB-06, PUB-09, TW-10; field-matrix leads; V-15 (Q17), A-12 (Q12).

#### AC-01.2 A demo request opens the demo by itself
- **Type and priority.** API integration, P2, Phase 1, automated.
- **Principal.** Visitor; DP; SM; SYS.
- **Steps.** Submit PUB-06 with "I would like a demo" ticked, with an email alone, and with an email and a mobile (Indian, then from another country); type the code; type a wrong one, a late one and one already used; ask again as somebody who has a demo, as a client, and as somebody whose demo Sales closed; leave one without typing the code.
- **Expected.** `leads.requested_demo` true and the lead at `new` as soon as the form is sent; one code to the mobile and the email; the right code opens a demo without anybody at AMPM, notes when and by what the contact was confirmed, tells Sales and signs the visitor in to the portal; the others open nothing and say nothing of who has an account. A demo Sales closed stays closed. Sales is told once, after 15 minutes, of whoever never got in. An address the code didn't go to, or that wasn't proved alone, opens nobody's demo and no client's account, and no answer says whether it is somebody's.
- **References.** Flow 1; PUB-06, TW-11; U-1 changed; D-442. Automated in `apps/api/test/demo-request.e2e-spec.ts`, `apps/api/test/demo-request-again.e2e-spec.ts`, `apps/api/test/demo-request-proof.e2e-spec.ts`, `apps/api/test/demo-request-sales.e2e-spec.ts`, `apps/web/src/components/contact-form.demo.test.tsx` and, in a browser, `apps/web/e2e/own-bot-check.spec.ts`.

#### AC-01.3 The website's form needs an email, and the mobile may be left out
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** Submit PUB-06 with neither email nor phone; with a phone only; with a malformed email; with an email only; with both. Then, as Sales, add a lead by hand with a phone only, and with neither.
- **Expected.** 400 naming the email for the first three, and no lead saved; 201 for the next two, the phone normalised to E.164 with +91 default. By hand a phone alone is enough, and neither is refused naming both.
- **References.** PUB-06, TW-10; field-matrix leads (email, phone); AC-18; D-444 (until 29 December 2026 either one was enough).

#### AC-01.4 Manual lead from a call or Instagram records source and owner
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Principal.** SM.
- **Steps.** On TW-10 create a lead with source `instagram`, assign owner, add an activity of type `consultation` and one of type `questionnaire` with answers.
- **Expected.** Lead saved with owner; activities on the timeline; `questionnaire_json` stored; funnel report counts the Instagram source.
- **References.** Flow 1; TW-10, TW-11; W-12 (CF-8).

#### AC-01.5 Follow-up reminder fires at the scheduled time
- **Type and priority.** Job test, P2, Phase 1, automated.
- **Principal.** SM; SYS.
- **Steps.** Set `next_follow_up_at` on an activity; advance the clock; run the reminder job.
- **Expected.** One notification to the owner with the lead link; running the job again sends nothing (idempotent).
- **References.** Flow 1; TW-11; permission-matrix §8; AC-29.

#### AC-01.6 Duplicate leads are flagged, never refused or auto-merged
- **Type and priority.** End to end, P2, Phase 1, automated.
- **Steps.** Submit two enquiries with the same phone; open the second in TW-11; merge choosing the first as survivor.
- **Expected.** Both rows exist with a duplicate flag; after merge the activities are attached to the survivor, the duplicate is closed with reason `merged`, and an audit event records the merge.
- **References.** Flow 1; TW-11; AC-21.

#### AC-01.7 Lead funnel report is correct
- **Type and priority.** API integration, P2, Phase 1, automated.
- **Principal.** SM, SA; HT must not run it.
- **Steps.** Seed leads across sources and statuses; run the funnel report; attempt as HT.
- **Expected.** Counts by source and status match the seed; HT receives 404 for the report route.
- **References.** TW-83; permission-matrix §5.16; AC-30.

#### AC-01.8 Converted lead becomes read-only and links the account
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** SM.
- **Steps.** Convert a lead; try to edit its requirements afterwards.
- **Expected.** `client_accounts` row created with the lead reference; `converted_account_id` and `converted_at` set; status `converted`; edit returns 409; invitation sent to the primary contact.
- **References.** Flow 1; TW-11, AUTH-02; WHY §4.

#### AC-01.9 Enquiry form is rate limited and bot checked
- **Type and priority.** Security, P2, Phase 1, automated.
- **Steps.** Submit 30 enquiries from one address within a minute; submit without the bot-check token.
- **Expected.** Requests beyond the configured limit receive 429; submissions without a valid bot-check token receive 400; no leads created for either.
- **References.** PUB-06; architecture §11 abuse protection.

### AC-02 Subscription activates hotel discovery without exposing full wedding modules

#### AC-02.1 Online purchase activates only the purchased modules
- **Type and priority.** End to end with the gateway sandbox, P1, Phase 1, automated.
- **Principal.** CO on a subscriber-only account; SYS.
- **Preconditions.** Account activated through AUTH-02; plan "Discovery" active with modules `hotel_discovery` and `hotel_assistance`; sandbox keys configured (V-1).
- **Steps.** 1. On CP-11 choose the plan and accept terms. 2. Complete the sandbox checkout. 3. Deliver the signed `payment.captured` webhook. 4. Reload CP-01.
- **Expected.** `payments` row succeeded with `provider_ref`; `subscriptions` active with `starts_at` and `ends_at` from the plan term; entitlements equal the plan's modules; CP-01 shows search; My Wedding and Approvals are locked entries; client and Sales notified.
- **References.** Flow 1; CP-11, CP-01; permission-matrix §3; A-2, A-3, U-2 (Q2, Q3).

#### AC-02.2 Wedding endpoints are absent for a subscriber-only account
- **Type and priority.** Generated authorisation suite, P1, Phase 1, automated.
- **Principal.** CO on a subscriber-only account.
- **Steps.** Request project list, a guessed project id, budget, approvals and documents routes.
- **Expected.** Every route answers 404 with the not-found body, the list of weddings too, so nobody learns that weddings are kept; no answer contains any project field.
- **References.** CP-20 (not reachable); permission-matrix §3; architecture §6; V-16. Automated in `apps/api/test/somebody-elses.e2e-spec.ts` and `apps/api/test/subscriptions.e2e-spec.ts`.

#### AC-02.3 Failed payment grants nothing
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** Deliver a `payment.failed` webhook for the pending order.
- **Expected.** `payments` failed; subscription stays `pending_payment`; CP-01 shows the retry prompt; search routes return 404; client notified of the failure.
- **References.** Flow 1; CP-11; SPEC §8.

#### AC-02.4 Manual bank transfer activates through the same step
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Principal.** FA.
- **Steps.** On TW-14 record a manual payment with method bank transfer, reference and evidence document. Record another dated tomorrow.
- **Expected.** Payment succeeded with `recorded_by` and the reference as typed, which the ledger shows to Finance and the client's receipt leaves out; the one dated tomorrow is refused and writes nothing; subscription active; identical entitlements to AC-02.1; audit event on the payment and the status change.
- **References.** Flow 1; TW-14, TW-80; A-2 (Q2).

#### AC-02.5 Duplicate webhook is processed once
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** Deliver the same signed webhook three times.
- **Expected.** One `payments` row, one activation, one notification; the second and third deliveries return 200 without side effects.
- **References.** Architecture §9 (idempotency key `provider_ref`).

#### AC-02.6 Webhook with an invalid signature is rejected
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Deliver a webhook with a tampered body or a wrong signature.
- **Expected.** 401; nothing written except a security log entry; no notification.
- **References.** Architecture §10 integration rules.

#### AC-02.7 Expiry removes subscription modules and nothing else
- **Type and priority.** Job test, P1, Phase 1, automated.
- **Principal.** SYS; CO.
- **Steps.** Advance the clock past `ends_at` minus the notice period and run the expiry job; then past `ends_at` and run it again.
- **Expected.** First run: status `expiring`, notices to client and Sales, CP-01 banner. Second run: status `expired`; search and hotel detail routes 404; saved hotel names still listed; existing enquiries readable; no row deleted anywhere.
- **References.** Flow 12; permission-matrix §3; GP-1; AC-32.

#### AC-02.8 Trial subscription needs no payment and expires (dormant: the demo serves as the trial, Q3)
- **Type and priority.** API integration, P2 if activated, Phase 1, automated.
- **Principal.** SM; SYS.
- **Steps.** Start a trial on a plan with `trial_days` 14; advance the clock 15 days; run the job.
- **Expected.** Status `trial` with `trial_ends_at`; entitlements per plan `access_level`; after expiry status `expired` and modules removed; no payment required at any point.
- **References.** A-3 (Q3); permission-matrix §3.

#### AC-02.9 Plan price and inclusions are configuration
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Principal.** SA; visitor; CO.
- **Steps.** Change the plan price and add a module on TW-92; reload PUB-07 and CP-11; grep the codebase in CI for currency literals.
- **Expected.** Both pages show the new price and inclusion without a deployment; the CI check finds no hard-coded price or fee (AC-25.4).
- **References.** TW-92, PUB-07, CP-11; SPEC §10; AC-25.

#### AC-02.10 No self-registration route exists
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Call every documented route that could create a user without an invitation; crawl the public site for sign-up links.
- **Expected.** No such route responds with anything but 404 or 405; the public site has no registration link; the only path to an account is an invitation (AUTH-02). The demo is no account: the website opens it by a code sent to the visitor (AC-01.2, D-442).
- **References.** WHY §4; AUTH-02; W-7. Automated in `apps/api/test/no-self-registration.e2e-spec.ts`.

### AC-03 Demo account cannot access records outside demo scope

#### AC-03.1 Demo grant creates an isolated demo account
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Principal.** SM; DP.
- **Steps.** Grant a demo from TW-11 with a mobile, and with an email alone; sign in as the prospect with the code sent to them.
- **Expected.** `client_accounts.is_demo` true; `users.user_type` demo; lead status `demo_offered`. The demo has no plan and no last day: it ends when Sales withdraws it or the lead becomes a client.
- **References.** Flow 1; TW-11, DM-01; U-1, A-28 (Q3, Q10); D-205, D-208, D-442. Automated in `apps/api/test/lead-demo.e2e-spec.ts` and `apps/api/test/demo-account.e2e-spec.ts`.

#### AC-03.2 Demo search returns only demo-visible hotels with masked rates
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** DP.
- **Steps.** Search; open a demo-visible hotel; read its rates tab.
- **Expected.** Result set equals hotels with `demo_visible` true and status active, at most as many as the configuration allows; their rates are shown as ranges, marked indicative (Q3, Q10).
- **References.** CP-04, CP-05; A-28; V-10; D-207. Automated in `apps/api/test/demo-reach.e2e-spec.ts` and `apps/api/test/auth-dev-login.e2e-spec.ts`.

#### AC-03.3 Direct request for a non-demo hotel is not found
- **Type and priority.** Generated authorisation suite, P1, Phase 1, automated.
- **Principal.** DP.
- **Steps.** Request a real hotel by id, its media, and a saved-hotel creation for it.
- **Expected.** 404 for each; no `saved_hotels` row.
- **References.** Architecture §6; V-16. Automated in `apps/api/test/demo-reach.e2e-spec.ts`.

#### AC-03.4 Demo assistance request becomes a Sales activity
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** DP.
- **Steps.** Submit CP-07 for a demo hotel.
- **Expected.** No `hotel_enquiries` row; a `lead_activities` row of type demo on the originating lead with the request text; lead owner notified; the Hotel team queue is unchanged.
- **References.** P-7; TW-26 unaffected.

#### AC-03.5 Sample wedding is read-only and real projects are invisible
- **Type and priority.** Generated authorisation suite, P1, Phase 1, automated.
- **Principal.** DP.
- **Steps.** List projects; read the sample project; attempt to approve, comment, upload and edit; request a real project id.
- **Expected.** Only the demo project is listed; reads succeed; every write is refused with 403 or 404 and changes nothing; the real project id returns 404.
- **References.** CP-20 in demo state; permission-matrix §6; D-316. Automated in `apps/api/test/demo-sample-wedding.e2e-spec.ts`.

#### AC-03.6 Demo rows are invisible to operational staff
- **Type and priority.** API integration, P2, Phase 1, automated.
- **Principal.** HT, RG, FA, PM; SM.
- **Steps.** List enquiries, guests, payments and projects as each role; list leads as SM.
- **Expected.** No demo account, project or guest appears for HT, RG, FA or PM; SM sees the demo lead and its activities.
- **References.** P-7; A-28. Automated in `apps/api/test/demo-sample-wedding.e2e-spec.ts`.

#### AC-03.7 Withdrawing a demo, and the nightly reset
- **Type and priority.** Job test, P1, Phase 1, automated.
- **Principal.** DP; SYS.
- **Steps.** Save two hotels on the seeded demo; run the reset job. As SM withdraw a prospect's own demo and sign in as them; grant it again.
- **Expected.** The reset brings back the seed (the two saved hotels are gone), leaves a prospect's own demo as it was, and touches nothing outside demo rows (row counts of non-demo tables unchanged). Withdrawing ends the prospect's session and refuses their sign-in; granting again lets them in.
- **References.** DM-01, AUTH-01; permission-matrix §8; D-047, D-205. Automated in `apps/api/test/lead-demo.e2e-spec.ts` and `apps/api/test/demo-restore.e2e-spec.ts`.

#### AC-03.8 Demo users cannot export
- **Type and priority.** Generated authorisation suite, P2, Phase 1, automated.
- **Principal.** DP.
- **Steps.** Call every export route.
- **Expected.** 404 for each; no audit export event.
- **References.** Permission-matrix §6 Exports row. Automated in `apps/api/test/demo-reach.e2e-spec.ts`.

### AC-04 Hotel search shows freshness of pricing; unverified availability is not shown as confirmed

#### AC-04.1 Verified and stale cards carry the right label and never say confirmed
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Principal.** HT; SYS; CO.
- **Steps.** Verify a rate card on TW-23 dated today; set `maxAgeDays` in configuration `hotel.verification_policy` to 30; advance the clock 31 days; run the freshness job; open CP-05 as CO.
- **Expected.** Before the job: "Checked 2 Nov". After: card status `stale`, label "Old rate, 14 Jun", amounts still shown; neither the page nor the API response contains the word "confirmed" about a rate (asserted by text search).
- **References.** Flow 2; CP-05, TW-23, TW-24; SPEC §8, §12; A-9 (Q9); D-259. Automated in `apps/api/test/hotel-freshness.e2e-spec.ts`, `apps/api/test/hotel-rates-client.e2e-spec.ts` and `apps/mobile/src/features/hotels/hotel-detail-sections.test.tsx`.

#### AC-04.2 Unverified card shows rates on request
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** Create a rate card without a verification row; open CP-05 as CO.
- **Expected.** Rates tab shows "Rates on request" and the assistance action; no amounts in the response.
- **References.** CP-05; TW-23 rules.

#### AC-04.3 Recording a verification and the freshness job keep the dates current
- **Type and priority.** API integration and job test, P1, Phase 1, automated.
- **Principal.** HT; SYS.
- **Steps.** 1. As HT, record verifications of one hotel through `POST /hotels-admin/hotels/:hotelId/verifications`: one dated now, one backdated 10 days, and one of the `policies` field group; send one more request that carries `nextDueAt`. 2. Make the recompute of `hotels.last_verified_at` fail once, then record another verification. 3. Seed verifications of different ages across field groups; run the job twice.
- **Expected.** After step 1: each recorded verification's `next_due_at` equals its `verified_at` plus `maxAgeDays` from configuration `hotel.verification_policy`; `hotels.last_verified_at` equals the newest `verified_at` as soon as the request returns, written in the same transaction as the verification; the backdated record leaves the newer date in place; the `policies` record is accepted; the request carrying `nextDueAt` is refused with 400 and stores nothing. After step 2: the request fails and no verification row is stored. After step 3: each verification older than the configured age is `stale` and its dependent cards `stale`; `hotels.last_verified_at` equals the newest verification; Hotel team notified once; second run changes nothing.
- **References.** Architecture §9; permission-matrix §8; TW-22, TW-24; D-178.

#### AC-04.4 A card cannot be verified without a verification record
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** HT.
- **Steps.** Set a card to `verified` with no `verification_id`.
- **Expected.** 409 with the guard message; setting it after recording a verification succeeds and stores verifier, source and date.
- **References.** TW-23; field-matrix hotel_rate_cards.

#### AC-04.5 Search filters and exclusions are correct
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** CO.
- **Steps.** Seed hotels with varied capacities, room counts, statuses and verification; filter by capacity at least 400, verified rates only, destination Jaipur.
- **Expected.** Exactly the hotels matching all filters; inactive hotels never returned; counts on destination cards match active hotels.
- **References.** CP-02, CP-04; W-11.

#### AC-04.6 Search latency at scale
- **Type and priority.** Performance, P2, Phase 1, automated.
- **Steps.** Seed 500 hotels; run the profile of AC-34.1.
- **Expected.** p95 under 400 ms for search and under 600 ms for hotel detail; no errors.
- **References.** T-12; V-5 (Q15); AC-34.1. Automated with AC-34.1.

#### AC-04.7 Availability is labelled separately from rates
- **Type and priority.** End to end, P2, Phase 1, automated.
- **Steps.** Record an availability verification for a hotel; open CP-05.
- **Expected.** The availability field group shows its own date and the explanation that date-specific availability is answered inside an enquiry; no calendar is implied.
- **References.** GP-9; A-9.

#### AC-04.8 Rooms and venues keep the published unit and their new attributes
- **Type and priority.** API integration, with component tests for the sheets, P1, Phase 1, automated.
- **Principal.** HT; CO.
- **Steps.**
  1. As HT, add a room on TW-22: unit type villa, a view, a bed configuration, 850 sq ft, maximum occupancy 3. Then change only its m² to 80.
  2. Add a semi-open terrace venue: 5,000 sq ft, 30.5 × 15.25 m, ceiling 6 m, pre-function area 1,000 sq ft, seated 300, floating 450, theatre 400, two other layouts (one with a minimum), and capacity notes "Floating 400 to 450". Then change its setting to indoor.
  3. Send, one at a time: a maximum occupancy of 0; a thirteenth layout; a layout whose minimum is above its maximum; a length with three decimal places; a venue without a setting; a request carrying `isIndoor`.
  4. Set the hotel's total event space to 12,000 sq ft alone.
  5. Add one venue of each of the other new types: garden, amphitheatre, meeting_room and lounge.
  6. Open CP-05 as CO.
- **Expected.**
  - After step 1: the room stores 79 m² beside 850 sq ft. After the m² change it stores 80 m², and its sq ft is cleared.
  - After step 2: the venue stores 465 m² and a pre-function area of 93 m², and the dimensions come back as numbers (30.5, 15.25 and 6), not strings. `is_indoor` is false while the venue is semi-open and true once it is indoor, checked in the database too.
  - The room and venue sheets show the m² read-only with "Worked out from sq ft", and label the capacities "Seated (dinner at round tables)", "Floating (standing reception or cocktails)" and "Theatre (rows of chairs)".
  - Step 3: each request is refused with 400 naming its field, and nothing is stored.
  - Step 4: the hotel stores 1,115 m².
  - Step 5: each type is accepted.
  - Step 6: the client response shows each venue's type, the five new ones included, and whether it is indoor, and each room's size in m². None of the Slice 12 columns is in it: unit type, view, bed configuration, the sq ft figures, setting, dimensions, pre-function area, other layouts and capacity notes.
- **References.** TW-22, CP-05; D-178; decision 11 of the hotel information form plan; field-matrix `hotel_room_categories`, `hotel_venues`. Automated in `apps/api/test/hotel-rooms-venues.e2e-spec.ts`.

#### AC-04.9 One primary hotel contact; phones stored in E.164
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** HT; a custom role that may add and read a hotel's contacts but not update them; CO.
- **Steps.**
  1. As HT, add a primary contact to a hotel, then a second contact marked primary.
  2. Make the first contact primary again through an update.
  3. As the custom role, add a third contact marked primary; then add one that is not primary.
  4. As HT, add contacts with the phones `01234 567890`, `+91 12345 67890`, `0091 12345 67890`, `1800 000 0000`, `+91 12345 67890 ext 12` and `12345`.
  5. Update a contact whose stored phone predates Slice 3 and is free text: change only its role title, sending its phone back unchanged.
  6. Insert a second live primary contact for the hotel directly in the database.
  7. Fetch every client hotel route as CO.
- **Expected.**
  - Step 1: the hotel has exactly one live primary, the second contact. The first was demoted in the same transaction, with an `update` audit event naming `isPrimary`.
  - Step 2: the first contact is primary again and the second demoted, audited the same way.
  - Step 3: the primary contact is refused with 403 and nothing is stored, since a demotion needs the contacts update key; the other contact is added.
  - Step 4: the first three phones are stored as `+911234567890` and the fourth as `+9118000000000`. The last two are refused with 400 naming `phone`, with the message "Enter a full phone number such as +91 141 234 5678. Put an extension in the role title."
  - Step 5: the update succeeds and the phone is kept as it was.
  - Step 6: the unique index `hotel_contacts_hotel_live_primary_key` refuses the insert. The API answers a write that loses such a race with 409.
  - Step 7: no contact field appears in any body (AC-05.8).
- **References.** TW-22; D-178; AC-05.8; field-matrix `hotel_contacts`. Automated in `apps/api/test/hotel-contacts.e2e-spec.ts` and `apps/api/test/client-hotel-contacts.e2e-spec.ts`.

#### AC-04.10 A rate item prices this hotel's own room or venue, never both
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** HT.
- **Steps.**
  1. On a draft rate card of hotel A, add a room rate item for one of hotel A's room categories, then one for a room category of hotel B, then one with an id that names no room category.
  2. Add a venue rental item for one of hotel B's venues.
  3. Add an item that names one of hotel A's room categories and one of its venues together; then update the step 1 item to name a venue as well.
  4. Remove the step 1 item's room category, then edit the item's amount from the team app, which sends the item's stored room category back.
- **Expected.**
  - Step 1: the first item is added. The second and third are refused with 400 naming `roomCategoryId`, both with "Choose a room category of this hotel", so the answer never tells whether the other id exists.
  - Step 2: refused with 400 naming `venueId`, "Choose a venue of this hotel".
  - Step 3: both refused with 400, "An item is for a room category or a venue, not both"; nothing is stored.
  - Step 4: the edit saves. A link sent back unchanged is not checked again; only a room category or venue an edit changes must be a live one of the hotel.
- **References.** TW-23; D-184; hotel information form plan §2.3 item 5.

### AC-05 AMPM records negotiation and site visit without exposing internal notes

#### AC-05.1 Internal-only events are absent from the client timeline
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** HT; CO.
- **Steps.** On TW-27, for an enquiry at `awaiting_hotel`: add a hotel response with words for the client, sending `internal_only` false; add a negotiation note; read CP-09 as CO. On a second enquiry, add a hotel response with no words for the client.
- **Expected.** First enquiry: the client response contains the words written for them, as an update from AMPM; the hotel's own words and the note's text appear nowhere in the response body; the status is `response_received`; each client login has one notice. Second enquiry: the client sees no event, no change of status and no notice.
- **References.** Flow 2; TW-27, CP-09; SPEC §12; D-261.

#### AC-05.2 Restricted enquiry fields never serialise to clients
- **Type and priority.** Schema assertion over every enquiry route, P1, Phase 1, automated.
- **Principal.** CO, CA, CV.
- **Steps.** Populate `notes_internal`, `outcome_internal`, `internal_total_amount`, `assigned_user_id`, `service_agreement_id` and a hotel contact; fetch every client route for the enquiry, visits and proposals.
- **Expected.** None of the field names or values appear in any response; the response validates against the client schema with additional properties forbidden.
- **References.** Permission-matrix §4; V-8 (Q4).

#### AC-05.3 Client-visible status changes notify the client
- **Type and priority.** API integration, P2, Phase 1, automated.
- **Steps.** Move the enquiry through `awaiting_hotel` (AMPM's own step), `response_received`, `visit_scheduled`, `proposal_received`. Add three booking milestones in a row and mark two done. Run the reminder job three days before a pending `advance_paid` milestone is due, twice.
- **Expected.** One notification to the client for each step they can see, and none for `awaiting_hotel` or `negotiating`; the timeline shows the steps they can see. One notice for the milestones added, one for those done, and one reminder; none for a milestone that is AMPM's or the hotel's to do.
- **References.** Flow 2; permission-matrix §8; AC-29; D-265.

#### AC-05.4 Preview as client equals the real client response
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** HT; CO.
- **Steps.** Fetch the preview payload for the enquiry as HT and the real CP-09 payload as CO.
- **Expected.** Byte-identical bodies after removing timestamps.
- **References.** TW-27; architecture §6.

#### AC-05.5 Site visit scheduling and client feedback
- **Type and priority.** End to end, P2, Phase 1, automated.
- **Steps.** Schedule a visit on TW-27; confirm it; move it to another day; run the reminder job the day before, twice; complete it with `outcome_internal`; submit feedback on CP-09 as CO. Record a visit whose day is already over.
- **Expected.** Client sees date, status and their own feedback; `outcome_internal` absent; each client login has one notice for the visit planned, confirmed and moved, and one reminder; none for the visit completed or already over.
- **References.** TW-27, CP-09; D-265.

#### AC-05.6 Confirmed requires a done confirmed milestone and a signed contract
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** HT.
- **Steps.** Attempt the transition to `confirmed` with no milestones; add a confirmed milestone marked done but no contract; add a signed contract.
- **Expected.** 409, 409, then success; the guard message names the missing item each time. On a wedding's enquiry, signing the wedding's contract with that hotel is what adds the signed contract, and ending it takes it away again (D-324).
- **References.** Permission-matrix §7 hotel enquiry; SPEC §7 "enquiry is not a confirmed booking".

#### AC-05.7 Chargeable services wait for an active agreement
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** HT; SM; CO.
- **Steps.** Submit an enquiry requesting negotiation; attempt the transition to `negotiating` before any agreement; create and send an agreement on TW-15; accept it on CP-09; retry.
- **Expected.** 409 until the agreement is `active`; success afterwards; the availability check steps are allowed throughout.
- **References.** Flow 2; U-3 (Q4); GP-5.

#### AC-05.8 Hotel contacts never reach any client response
- **Type and priority.** Schema assertion, P1, Phase 1, automated.
- **Steps.** Fetch every client hotel route.
- **Expected.** No `hotel_contacts` fields in any body; CP-05 address has no phone or email.
- **References.** Permission-matrix §4 RESTRICTED-CONTACT. Automated in `apps/api/test/client-hotel-contacts.e2e-spec.ts`.

### AC-06 Engaged client receives correct project and permissions

#### AC-06.1 Project creation with minimal fields, code and back-fill
- **Type and priority.** End to end, P1, Phase 2, automated.
- **Principal.** PM; SYS.
- **Preconditions.** Account with two saved hotels, one enquiry and an active full-management agreement.
- **Steps.** Run TW-31 with only name, account, tentative dates and lead; finish.
- **Expected.** Project created with a code matching `AMPM-YYYY-NNN` and status `setup`; the saved hotels, enquiry and agreement carry the project id; its lead on the team and told of it; its readiness checks and its closing list come later, with its functions and its end; nothing else was mandatory.
- **References.** Flow 3; TW-31; SPEC §5; U-6, GP-27 (Q10); D-401, D-427. Automated in `apps/api/test/weddings-create.e2e-spec.ts` and `apps/api/test/weddings.e2e-spec.ts`.

#### AC-06.2 Both representatives read the same budget and payments
- **Type and priority.** API integration plus end to end, P1, Phase 2, automated.
- **Principal.** The bride's representative; the groom's; a contact of the family who does not sign in to this wedding; another family; the demo.
- **Steps.** Fetch CP-24 and CP-25, the statement's link and an invoice's link as each. Say that an invoice is paid as one representative, then as the other. Turn `budget.family_view` off and fetch again.
- **Expected.** The two representatives read the same lines, amounts and payments; everyone else gets a 404. The second to say it is paid changes nothing and Finance is told once; no payment is written. With the setting off no planned amount is in any payload or in the statement.
- **References.** Q5 (replaces the A-5 roles and `can_view_finance`), Q4, R7, D-326; permission-matrix §6.

#### AC-06.3 Membership scopes projects on the same account
- **Type and priority.** Generated authorisation suite, P1, Phase 2, automated.
- **Principal.** CO member of project A only.
- **Steps.** Request project B (same account) and its records by id.
- **Expected.** 404 for every route.
- **References.** Permission-matrix §1 layer 3; architecture §6.

#### AC-06.4 Staff without membership see no project data
- **Type and priority.** Generated authorisation suite, P1, Phase 2, automated.
- **Principal.** CD not a member; PM (other).
- **Steps.** List and fetch project A routes.
- **Expected.** Empty lists and 404 for records; SA, SM, HT and FA (all-record roles) can read per the matrix.
- **References.** Permission-matrix §2, §5.5.

#### AC-06.5 Removing a member ends access immediately
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Principal.** PM (a); CV.
- **Steps.** With CV signed in, remove their membership on TW-33; CV requests CP-20.
- **Expected.** 404 on the next request; audit event on the membership change.
- **References.** Permission-matrix §9; architecture §6 sessions.

#### AC-06.6 On-behalf decision requires a note or a document and is badged
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Principal.** PM (a); CO.
- **Steps.** Record a proposal approval on behalf with neither a note nor a document; then with a document (and, on another, with a note alone); read CP-35 as CO.
- **Expected.** 400 naming `comment`, saying to write how they told us or attach their message; then success with `recorded_on_behalf_by`; the client view shows that AMPM recorded it, without the staff name or the file; the audit event names the staff user and the person whose answer it is.
- **References.** P-9; V-14 (Q5: a note or a document, D-317).

#### AC-06.7 Subscription expiry does not touch the workspace
- **Type and priority.** Job test, P1, Phase 2, automated.
- **Steps.** Expire the account's subscription while the project is active; fetch CP-20 and CP-04.
- **Expected.** CP-20 unchanged; CP-04 limited to project-linked hotels; no deletion.
- **References.** Flow 12; permission-matrix §3; AC-32.2.

### AC-07 Multiple functions have independent vendors, schedules, budgets and approvals

#### AC-07.1 Approving one function's proposal leaves the other untouched
- **Type and priority.** End to end, P1, Phase 2, automated.
- **Principal.** VC; CO.
- **Steps.** Create functions Sangeet and Reception; present a decor vendor to each with its own proposal; approve the Sangeet proposal as CO.
- **Expected.** Sangeet assignment `selected` and its budget line `approved`; Reception assignment and proposal unchanged; the approvals tracker lists one approved and one pending.
- **References.** Flow 4; TW-34, TW-38, TW-43, CP-27; SPEC §12. D-332. Automated in `apps/api/test/vendor-proposals.e2e-spec.ts`.

#### AC-07.2 Budget totals per function and project
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Steps.** Add lines to two functions and one project-level line; read TW-36 and CP-24 totals.
- **Expected.** Function subtotals and the project total match the sum of visible lines; internal totals present only for FA, SA and PM (a). HT and VC read the costs of their own lines and no total of them (D-322).
- **References.** TW-36, CP-24; AC-36.1.

#### AC-07.3 Programme and run-of-show belong to one function
- **Type and priority.** API integration, P2, Phase 2 and 4, automated.
- **Steps.** Create programme items and cue-sheet items on Sangeet; fetch Reception's tabs.
- **Expected.** Reception shows none of them; the client sees only `client_visible` programme items; run-of-show routes are absent for clients.
- **References.** TW-35, TW-73, CP-23; D-407. The run of show automated in `apps/api/test/run-of-show.e2e-spec.ts` and `apps/api/test/cue-moves.e2e-spec.ts`; the page in `apps/mobile/src/features/run-of-show/run-of-show-page.test.tsx`.

#### AC-07.4 Cancelling a function keeps its records
- **Type and priority.** API integration, P2, Phase 2, automated.
- **Principal.** PM (a); CO.
- **Steps.** Cancel Reception; fetch CP-22.
- **Expected.** Function status `cancelled` with the date; its budget lines, assignments and attendance rows remain; the client list shows it struck through; readiness recalculation ignores it.
- **References.** TW-34, CP-22; data-model §1 soft delete.

#### AC-07.5 Venue kind validation
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Steps.** Save a function with `venue_kind` hotel_venue and no `hotel_venue_id`; with external_venue and a hotel venue id; with tbd and nothing.
- **Expected.** 400, 400, 201 respectively, each error naming the field.
- **References.** Field-matrix functions; AM-2.

### AC-08 Vendor shortlist permits fewer than five options; it does not require exactly ten

#### AC-08.1 Two options present cleanly
- **Type and priority.** End to end, P1, Phase 2, automated.
- **Principal.** VC; CO.
- **Steps.** Present two photographers; open CP-26 as CO.
- **Expected.** Two cards, no warning or "incomplete" text in the client response; `presented_at` set on both.
- **References.** Flow 4; TW-38, CP-26; SPEC §12; D-330. D-333. Automated in `apps/api/test/vendor-options.e2e-spec.ts`, and the family's screen in `apps/mobile/src/features/family-vendors/choose-vendor-screen.test.tsx`.

#### AC-08.2 Twelve options present cleanly
- **Type and priority.** API integration, P2, Phase 2, automated.
- **Steps.** Present twelve caterers.
- **Expected.** All twelve created; no limit applied; board paginates per W-11 if needed.
- **References.** TW-38; SPEC §1.2 "aiming for 5 to 10"; D-330. Automated in `apps/api/test/vendor-options.e2e-spec.ts`. A wedding's vendors come on one page; the family's screens never say how many are usual (`family-vendors.test.tsx`).

#### AC-08.3 Availability conflict warns but does not block
- **Type and priority.** API integration, P2, Phase 2, automated.
- **Steps.** Mark a vendor `booked` for the function date on TW-61; present them on TW-38.
- **Expected.** 201 with a warning field naming the conflict; the card shows the warning to staff only.
- **References.** GP-21; TW-38; D-330. Automated in `apps/api/test/vendor-options.e2e-spec.ts` and `packages/core/src/vendor-days.test.ts`.

#### AC-08.4 Client decisions and staff-recorded decisions
- **Type and priority.** End to end, P1, Phase 2, automated.
- **Principal.** CO; VC.
- **Steps.** As CO mark one option interested, one shortlisted, one declined, one selected; as VC record a decision on behalf with evidence for a fifth.
- **Expected.** `client_decision` and `client_decision_by` set per option; `selected` moves the assignment status; the on-behalf decision carries the badge and audit; CA without `can_approve` receives 403 on decisions.
- **References.** SPEC §5 vendor decision; P-9; CP-26, TW-38; D-330. Automated in `apps/api/test/vendor-options-answers.e2e-spec.ts`. The VC writes down interest, a shortlist or a no; a yes takes the PM or the SA. The family's own answers, and "none of these", are in `apps/api/test/vendor-family.e2e-spec.ts` and `apps/mobile/src/features/family-vendors/family-vendors.test.tsx` (D-333).

#### AC-08.5 Vendor internals never reach the client
- **Type and priority.** Schema assertion, P1, Phase 2, automated.
- **Steps.** Populate contacts, rating, notes, bank reference and a raw quote; fetch every client vendor route.
- **Expected.** None of those fields in any body; portfolio media limited to client-visible assets with rights.
- **References.** Permission-matrix §4; V-8 (Q4, Q22); D-328. The vendor's own parts are automated in `apps/api/test/vendors-private.e2e-spec.ts`, and the pictures and the family's own model in `apps/api/test/vendor-portfolio.e2e-spec.ts` (D-329); the raw quote, its cost and what a family reads of a price in `apps/api/test/vendor-proposals-access.e2e-spec.ts` (D-332); who reads the conversation about a vendor in `apps/api/test/vendor-conversations.e2e-spec.ts` (D-333); the contact, which a family reads only where AMPM shows it, in `apps/api/test/vendor-contact-sharing.e2e-spec.ts`, and that nothing of a vendor's contracts or of what it brings reaches one in `vendor-contracts.e2e-spec.ts` and `vendor-deliverables.e2e-spec.ts` (D-335).

### AC-09 Approval refers to exact design, menu or proposal version; revisions do not overwrite it

#### AC-09.1 A new version supersedes and the old one is immutable
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Principal.** CD (a); CO.
- **Steps.** Share design version 1; create version 2; attempt to edit version 1's files and summary.
- **Expected.** Approval for version 1 becomes `superseded`; a new approval exists for version 2; edits to version 1 return 409; CP-29 shows version 1 read-only with a link to version 2.
- **References.** Flow 5; TW-40, CP-29; SPEC §12; D-336. The team's side is automated in `apps/api/test/designs.e2e-spec.ts` and `design-pictures.e2e-spec.ts`: a version the family has seen refuses any change to its words and its pictures. A version they had already agreed to stands, with its approval, until they agree to the newer one. What the family reads of it, version by version, is in `apps/api/test/family-designs.e2e-spec.ts` and `apps/mobile/src/features/family-designs/family-design-screen.test.tsx` (D-337); of a menu in `apps/api/test/menus-family.e2e-spec.ts` and `apps/mobile/src/features/family-menus/family-menu-screen.test.tsx` (D-380).

#### AC-09.2 Approval locks the version and the budget line
- **Type and priority.** End to end, P1, Phase 2, automated.
- **Principal.** CO; VC.
- **Steps.** Approve vendor proposal version 2 on CP-27.
- **Expected.** Approval `approved` with `version_number` 2; proposal `accepted`; files and amounts immutable (409 on edit); linked budget line status `approved` with `approved_amount` equal to the client amount and `approval_id` set; audit events on each.
- **References.** Flow 4; TW-39, TW-36, CP-27. D-332. Automated in `apps/api/test/vendor-proposals.e2e-spec.ts`; the family’s own page in `apps/mobile/src/features/family-vendors/family-vendor-screen.test.tsx` (D-333).

#### AC-09.3 Multiple approvers
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Principal.** CO and CA with `can_approve`.
- **Steps.** Configure `required_decisions` 2 for proposals; CO approves; check status; CA approves; separately, on another proposal CO approves and CA requests revision.
- **Expected.** After the first decision the approval is still `submitted` with progress 1 of 2; after the second it is `approved`; in the second case the approval is `revision_requested` immediately after CA's decision regardless of CO's approval.
- **References.** AM-7; A-5 (Q5); data-model §11 notes.

#### AC-09.4 Decision permission
- **Type and priority.** Generated authorisation suite, P1, Phase 2, automated.
- **Principal.** A family member who may not approve; CR of another project; a demo; staff.
- **Steps.** Post a decision on the approval.
- **Expected.** 403 for the family member, who still reads it; 404 for everybody else. The two representatives of a wedding have equal rights (Q5).
- **References.** Permission-matrix §6; V-16; D-317. Automated in `apps/api/test/approvals-access.e2e-spec.ts`.

#### AC-09.5 Pinned comments and internal comments
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Principal.** CO; CD (a).
- **Steps.** CO adds a pinned comment; CD adds an internal comment and a client-visible reply; CO reloads.
- **Expected.** Pin coordinates stored in 0 to 1; the internal comment is absent from the client body and its text appears nowhere; the reply appears.
- **References.** CP-29, TW-40; A-20; D-337. Automated in `apps/api/test/design-conversations.e2e-spec.ts`; the pins and their numbers on both sides in `apps/mobile/src/features/family-designs/family-design-screen.test.tsx` and `apps/mobile/src/features/wedding-designs/family-talk.test.tsx`.

#### AC-09.6 Menu approval freezes the guaranteed headcount
- **Type and priority.** End to end, P2, Phase 3, automated.
- **Principal.** PM (a); CO; SYS.
- **Steps.** Give the hotel the numbers of a function; approve its menu; change two guests' attendance; read the numbers.
- **Expected.** The number of those who come changes; the numbers given do not; the difference appears on the menu's page and on the headcount page. Approving the menu changes neither.
- **References.** Flow 5; TW-35, TW-52, CP-34; data-model §14; D-378 (the expected number is counted, not stored); D-381 (giving the numbers fixes them, not the menu's approval). Automated in `apps/api/test/given-numbers.e2e-spec.ts` and `apps/mobile/src/features/given-numbers/` (`given-numbers-panel.test.tsx`, `function-given.test.tsx`).

#### AC-09.7 Approving an invitation does not send it
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Steps.** Approve invitation version 1.
- **Expected.** Invitation status `approved`; no recipients or tokens created; sending requires the explicit RG action in TW-41.
- **References.** Flow 5, Flow 7; TW-41, CP-30; D-338. The yes is automated in `apps/api/test/invitations.e2e-spec.ts`, and what the family reads after it in `apps/mobile/src/features/family-invitations/family-invitation-screen.test.tsx`. The RG's own action (D-373) is automated in `apps/api/test/guest-messages.e2e-spec.ts`, and its pages in `apps/mobile/src/features/guest-messages/send-invitation-screen.test.tsx`: nothing goes before somebody says so twice.

### AC-10 Self-service and AMPM-assisted RSVP update the same guest database without duplicates

#### AC-10.1 Token exchange and self-service submission
- **Type and priority.** End to end, P1, Phase 3, automated.
- **Principal.** GU.
- **Preconditions.** Household whose members are each invited to some of its functions; its link opened and confirmed.
- **Steps.** Open the link; continue through GR-01 to GR-06; submit.
- **Expected.** A guest session bound to the household; one `guest_function_attendance` row per member per invited function (upsert on the unique pair); one `rsvp_responses` snapshot with the answers as ids, the notice's version, the link and the page's mark of the sending; GR-07 shows the summary; audit event written with the guest as `guest_token`. A reply that leaves out a member or a function, or names one the page did not show, is refused whole.
- **References.** Flow 7; GR-01 to GR-07; A-7, P-4 (Q7); D-365. Automated in `apps/api/test/rsvp-reply.e2e-spec.ts`, and from the link to GR-07 in `apps/web/e2e/rsvp-reply.spec.ts` (D-369).

#### AC-10.2 Assisted entry writes the same rows
- **Type and priority.** End to end, P1, Phase 3, automated.
- **Principal.** RG (a).
- **Steps.** On TW-51 record a phone response for the same household changing one member to not attending.
- **Expected.** The same attendance rows updated (row count unchanged), `response_source` ampm_call, a new snapshot with `captured_by_user_id`; totals recomputed.
- **References.** Flow 7; TW-51, TW-53; SPEC §12; D-359. Automated in `apps/api/test/guest-replies.e2e-spec.ts`.

#### AC-10.3 A guest cannot change a reply that was sent
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Principal.** GU.
- **Steps.** Send a reply; reopen the link, on the same page and on another; send other answers.
- **Expected.** 409 with the reason `replied`; the answers, the food and the one snapshot stay as they were; no duplicate guests or attendance rows. A correction goes to the RSVP team (AC-10.13).
- **References.** GR-07; data-model §12; Q7; D-365. Automated in `apps/api/test/rsvp-reply.e2e-spec.ts`.

#### AC-10.4 Accompanying members within the allowance
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Principal.** GU.
- **Steps.** With `max_additional_guests` 1, add one member; attempt a second.
- **Expected.** Two in one reply return 403 and write nothing, even if the control is hidden; one creates a guest with `source` self_added and an answer for every function the household is asked to; the client never sees other households.
- **References.** GR-02, GR-03; A-7; D-365, D-369. Automated in `apps/api/test/rsvp-reply.e2e-spec.ts`, `apps/web/e2e/rsvp-reply.spec.ts` and `apps/web/src/features/rsvp/coming-page.test.tsx`.

#### AC-10.5 Expired or revoked token
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Steps.** Let a link's last day pass; stop another on TW-54; open both; ask for a new link; replace one.
- **Expected.** GR-08 with the matching message, the RSVP team's number and no wedding, household or guest; asking leaves a request for the team; the new link works and the old one still fails. A link whose day has passed opens again when the team gives it a later one; a stopped link never does.
- **References.** GR-08, TW-54; P-4; D-364. Automated in `apps/api/test/guest-links.e2e-spec.ts`, and the team's page in `apps/mobile/src/features/guest-links/guest-links-screen.test.tsx` (D-373).

#### AC-10.6 A token cannot reach another household
- **Type and priority.** Generated authorisation suite, P1, Phase 3, automated.
- **Principal.** GU of household A.
- **Steps.** Ask for household B by its id in the address and in the query; ask the team's routes with the guest's session.
- **Expected.** No route takes the id of a household or a guest: 404 for the address, and household A whatever the query says; 401 on the team's routes; no row changed. The answer has no allergies, notes, phone numbers or other household.
- **References.** P-4; architecture §6; D-364, D-365. Automated in `apps/api/test/rsvp.e2e-spec.ts`; the write, a reply naming household B's guests refused whole, in `apps/api/test/rsvp-reply.e2e-spec.ts`. That no answer to a guest, the family or a hotel holds a word it should not, with every private cell of a wedding planted, in `apps/api/test/guest-secrets.e2e-spec.ts` (D-397).

#### AC-10.7 Dietary required, allergies optional and sensitive
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Principal.** GU; CV; RG (a).
- **Steps.** Submit with an attending member lacking a dietary preference; then with allergies text; fetch the guest as CV and in the RG export.
- **Expected.** 400 naming the member's dietary field; after success, `allergies_text` stored beside what AMPM knew already, and never sent back to the guest's page; absent from the CV response and from the export file; present for RG, HL, PM (a) and SA. No client reads them (Q7).
- **References.** GR-04; permission-matrix §4 SENSITIVE-GUEST; P-10; D-354. Who reads and writes them is automated in `apps/api/test/guest-private.e2e-spec.ts`, with a form that opened before the guest wrote (D-365); the guest's own reply in `apps/api/test/rsvp-reply.e2e-spec.ts`; the export comes with slice 3d.

#### AC-10.8 Concurrent submissions for one household
- **Type and priority.** API integration, P2, Phase 3, automated.
- **Steps.** Send two replies for the same household at the same moment.
- **Expected.** The first stands and is the only snapshot; the other is refused with the reason `replied` (409) and changes nothing; no constraint violation surfaces to the guest; no duplicate rows.
- **References.** Data-model §12; architecture §8; Q7; D-365. Automated in `apps/api/test/rsvp-reply-races.e2e-spec.ts`.

#### AC-10.9 Identity document capture is conditional and safe
- **Type and priority.** End to end, P1, Phase 3, automated.
- **Principal.** GU; RG (a) with and without the grant; SA.
- **Steps.** With identity capture disabled, open GR-05; enable it on TW-33; reopen; upload a passport image with consent; attempt an upload labelled Aadhaar with a fictitious number; as RG without the grant open TW-51; as RG with the grant view the document; as SA view it.
- **Expected.** The identity block is absent when disabled and present when enabled; the passport upload stores a `documents` row in the restricted store, an `identity_documents` row with `masked_reference` of four characters and `retention_until` of checkout plus 30 days; the Aadhaar upload is refused with an explanation; RG without the grant receives no identity panel (404 on the route); RG with the grant and SA succeed and each read writes an audit event with `restricted_read`; the SA read triggers the alert.
- **References.** GR-05, TW-33, TW-51; A-8, P-5, V-7 (Q8); AC-21; D-392. The server's part is automated in `apps/api/test/identity-documents.e2e-spec.ts` and `apps/api/test/identity-openings.e2e-spec.ts` (slice 7a); what a guest sends in `apps/api/test/rsvp-identity.e2e-spec.ts` and, on their page with axe, in `apps/web/e2e/rsvp-identity.spec.ts`; the team's panel in `apps/mobile/src/features/identity/household-identity-panel.test.tsx` (slice 7b, D-393). GR-05 is the page /rsvp/identity here, reached from GR-07.

#### AC-10.14 A room is checked in and out at the hotel's desk
- **Type and priority.** End to end, P1, Phase 4, automated.
- **Principal.** HL (a), SA; PM, RG, HT and FA refused.
- **Steps.** Check in a confirmed room on the day it opens with the number the hotel gives; check it out; take each back; try it the day before, after the last morning, with nobody in it, with another room's number, and from a page that saw it stand otherwise; open the guest's identity document that day and the next.
- **Expected.** The room keeps both times and its number; each press is in the audit log; every refused try changes nothing; the room is not changed or taken off the board while its guests are there; Hospitality opens the document until the end of the day of the check-in, and never later than without it.
- **References.** Flow 8; TW-55, TW-56; permission-matrix §7 and notes 31 and 36; D-423. Automated in `apps/api/test/room-desk.e2e-spec.ts`, `apps/api/src/modules/identity-documents/guest-check-in.spec.ts` and `apps/mobile/src/features/rooming/room-desk.test.tsx`.

#### AC-10.10 Reminders respect cadence and opt-in
- **Type and priority.** Job test, P2, Phase 3, automated.
- **Principal.** SYS.
- **Steps.** Configure two reminders at 7 and 14 days; seed households with no response, one with WhatsApp opt-in and one without; advance the clock and run the job at days 7, 8 and 14.
- **Expected.** Day 7: one reminder per no-response household, WhatsApp for the opted-in household and email for the other; day 8: nothing; day 14: second reminder; responded households receive none; the call list on TW-53 lists households after the last reminder.
- **References.** Flow 7; TW-41, TW-53; U-5, U-10 (Q7, Q11); V-2; D-375. Automated in `apps/api/test/guest-reminders.e2e-spec.ts` and `apps/api/test/guest-calls.e2e-spec.ts`; the pages in `apps/mobile/src/features/guest-messages/reminders-panel.test.tsx` and `apps/mobile/src/features/guest-calls/calls-queue.test.tsx`. Until AMPM has a provider, the reminder of the opted-in household waits for the team to send by hand (D-372).

### AC-11 Attendance changes update totals and flag downstream planning impacts

#### AC-11.1 Totals and expected headcounts recalculate
- **Type and priority.** Job test, P1, Phase 3, automated.
- **Steps.** Change three guests from attending to not attending for Reception; read the function, its headcount and its menu again.
- **Expected.** Function totals on TW-32, TW-52 and CP-33 decrease by three; the numbers beside the function's menu decrease by the same, in the food categories of those guests; `menu_headcounts.guaranteed_count` unchanged.
- **References.** Flow 7; TW-52, CP-33, TW-35; SPEC §8; D-359, D-378. As built there is no job: the numbers are counted from the answers at each read, and belong to the function. Automated for the menu in `apps/api/test/menus-facts.e2e-spec.ts` (AC-11.1) and on its page in `apps/mobile/src/features/wedding-menus/menu-screen.test.tsx`, for the headcount in `apps/api/test/guest-replies.e2e-spec.ts`; for the number given to the hotel in `apps/api/test/given-numbers.e2e-spec.ts` (D-381). Who comes into the room moves neither the answers nor the numbers: `apps/api/test/check-ins.e2e-spec.ts` (D-422).

#### AC-11.2 A rooming change is flagged and hospitality notified
- **Type and priority.** Job test, P1, Phase 3, automated.
- **Steps.** A guest with a confirmed room allocation marks not attending.
- **Expected.** The allocation is flagged for review on TW-55; HL members of the project notified once.
- **References.** Flow 8; TW-55; permission-matrix §8; D-383. As built the room is flagged at the next read, and `rooms.people_dropped` tells within five minutes; one who comes after all and then not is told of again. Automated in `apps/api/test/room-people.e2e-spec.ts` (AC-11.2).

#### AC-11.3 A transfer change is flagged
- **Type and priority.** Job test, P2, Phase 3, automated.
- **Steps.** A guest assigned to a transfer cancels their arrival segment.
- **Expected.** The transfer passenger row flagged; coordinator notified; manifest shows the change.
- **References.** TW-56; permission-matrix note 35; data-model §13; D-388. As built the seat is flagged at the next read, also when the journey only moves to another day or time or the guest says no, and `travel.rides_changed` tells the hospitality team within five minutes, once until it is settled. Saving the ride settles it. On the travel page the flight, the car and the ride say "Look again", and the ride says whose journey moved or is off (D-389). Automated in `apps/api/test/cars.e2e-spec.ts` (AC-11.3) and on screen in `apps/mobile/src/features/cars/cars-on-travel.test.tsx`. On the day a flight that is late flags its cars in the same way, until its people are here (D-390): `apps/api/test/arrivals.e2e-spec.ts` and `apps/mobile/src/features/arrivals/arrivals-screen.test.tsx`. What the family reads of the journeys, and what it does not, is in `apps/api/test/client-travel.e2e-spec.ts` (D-391).

#### AC-11.4 A reply after the last day to answer reaches the RSVP team
- **Type and priority.** API integration, P2, Phase 3, automated.
- **Steps.** Set the last day to answer in the past; send a household's first reply through a link that still opens.
- **Expected.** The reply is accepted; the RSVP team of the wedding is told, at most once an hour, without the guest's name. A reply that was sent already still cannot be changed (AC-10.3).
- **References.** Flow 7; U-5; Q7; D-365. Automated in `apps/api/test/rsvp-reply.e2e-spec.ts`.

#### AC-11.5 Dashboards reflect the change promptly
- **Type and priority.** End to end, P2, Phase 3, automated.
- **Steps.** Submit a change; poll CP-33 and TW-32.
- **Expected.** Updated counts within the configured job latency (default 60 seconds). As built (D-359) there is no job: the counts are read from the answers, so the next read has the change.
- **References.** Architecture §9; D-359. TW-52, TW-32 and TW-35 are automated in `apps/api/test/guest-replies.e2e-spec.ts` and the app's `headcount-elsewhere.test.tsx`; CP-33 comes with what the family sees (slice 3d).

#### AC-11.6 Recalculation is idempotent
- **Type and priority.** Job test, P1, Phase 3, automated.
- **Steps.** Run the recalculation twice for the same event.
- **Expected.** Identical totals and headcounts; one set of notifications.
- **References.** Architecture §9; D-359. The counts are never stored: reading them twice, and writing the same reply twice, giving the same numbers is automated in `apps/api/test/guest-replies.e2e-spec.ts`; the notifications come with slice 3a.

### AC-12 Unauthorised users cannot access restricted data by changing URLs, API requests or file links

#### AC-12.1 Generated authorisation suite covers every resource, principal and action
- **Type and priority.** Generated, P1, Phase 1 onward, automated.
- **Steps.** Generate tests from the permission-matrix CSV: for each resource row and each principal column, perform create, read, update, delete, approve, share and export on seeded records inside and outside the principal's scope.
- **Expected.** Allowed cells return success; denied reads return 404; denied actions on visible records return 403; scope qualifiers (assigned, own) hold; the suite fails the build if a matrix row has no test.
- **References.** Permission-matrix §5, §6; V-16; architecture §4 row 20.

#### AC-12.2 Identifier tampering across accounts and projects
- **Type and priority.** Security, P1, Phase 1 onward, automated.
- **Principal.** CO of account A; GU of household A; PM (other).
- **Steps.** Request project, guest, document, proposal, invoice and enquiry ids belonging to others, including sequential and recently created ids.
- **Expected.** 404 for every one; identical response bodies to a random nonexistent id; no timing difference above the measurement threshold.
- **References.** SPEC §12; architecture §6. Automated in `apps/api/test/somebody-elses.e2e-spec.ts` for a client's enquiries and chats, and in each module's own tests.

#### AC-12.3 No restricted field in any client-facing response
- **Type and priority.** Schema assertion across all client routes, P1, Phase 1 onward, automated.
- **Steps.** Seed every restricted, sensitive, secret and bank field with sentinel values; crawl every CO, CA, CV, GU and DP route.
- **Expected.** No sentinel value and no restricted field name appears in any body; every response validates against its client schema with additional properties forbidden.
- **References.** Permission-matrix §4; V-8.

#### AC-12.4 Signed file links expire, bind to one file and can be revoked
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Mint a download link; fetch it; advance the clock 16 minutes and fetch again; change the link to name another file; remove the file and fetch.
- **Expected.** 200, then 404 each time, as for a file that is not there; `download_count` increments once; restricted document reads write an audit event.
- **References.** CP-38, TW-44; architecture §6; data-model §16. The link's time, its file and the file's removal are automated in `apps/api/test/media-acceptance.e2e-spec.ts` and `apps/api/test/media-upload.e2e-spec.ts`.

#### AC-12.5 Object storage is not directly reachable
- **Type and priority.** Infrastructure, P1, Phase 1, automated.
- **Steps.** Ask the API for a stored file by its key, without a signature.
- **Expected.** 404. Files are kept on AMPM's own server and only the API hands them out, so there is no storage address to try.
- **References.** Architecture §3 storage; T-7 row 7; D-106. Automated in `apps/api/test/media-upload.e2e-spec.ts`.

#### AC-12.6 Exports are filtered by class and audited
- **Type and priority.** API integration, P1, Phase 2 onward, automated.
- **Principal.** RG (a), FA, PM (a), PM (other).
- **Steps.** Export the guest list, the budget and the manifests as each.
- **Expected.** RG's file has no sensitive or identity fields; FA's budget export includes internal cost; PM (a)'s export is limited to their projects and PM (other) receives 404; every export writes an audit event with filters and row count.
- **References.** Permission-matrix §5.16, §9; P-10; D-342. Automated in `apps/api/test/report-exports.e2e-spec.ts` for the six reports of Phase 2; the guest list and the manifests join in Phase 3. A budget's file holds the client's amounts, and the costs are a file of their own that a Project Manager does not take. The accountant's Excel file (D-343) is held to the same in `apps/api/test/books.e2e-spec.ts`.

#### AC-12.7 No self-escalation of roles
- **Type and priority.** Generated authorisation suite, P1, Phase 1, automated.
- **Principal.** PM; SA.
- **Steps.** PM attempts to add the Super Admin role to themselves; SA gives a role with no code, a wrong one, their own code, and that code again.
- **Expected.** 403; 400 on the field `code` for all but SA's own code, which gives the role with an audit event and the affected user's sessions revoked. The same code is asked for before a sign-in email changes, an account is turned back on or a sign-in is reset, and every Super Admin has the notice when it is about one of them (D-447).
- **References.** Permission-matrix §5.1, §9; D-036, D-447. Automated in `apps/api/test/role-changes.e2e-spec.ts`, `apps/api/test/team-changes-code.e2e-spec.ts`, `apps/api/test/admin-roles.e2e-spec.ts` and `apps/api/test/permission-sets.e2e-spec.ts`.

#### AC-12.8 Session and request protections
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Use a session's token after sign-out; exceed the sign-in rate limit; inspect the response headers.
- **Expected.** 401; 429, with the account locked after the configured attempts; content security policy without inline scripts; HSTS present. Sessions are bearer tokens and no cookie signs anybody in, so there is no CSRF token to leave out.
- **References.** Architecture §11; AC-17; D-142. Automated in `apps/api/test/sign-in.e2e-spec.ts`, `apps/api/test/rate-limit.e2e-spec.ts`, `apps/web/src/middleware.test.ts`, `apps/web/src/next-config.test.ts` and `apps/web/src/site-htaccess.test.ts`.

#### AC-12.9 Demo isolation
- **Type and priority.** Covered by AC-03.3, AC-03.5, AC-03.6.

#### AC-12.10 Break-glass reads are audited and alerted
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Principal.** SA.
- **Steps.** Read an identity document and an internal cost field outside Finance.
- **Expected.** Both succeed; each writes an audit event with `restricted_read`; the identity read asks for a reason, keeps it with the event and tells every Super Admin (or the one who read, when there is no other).
- **References.** P-5; permission-matrix §9 and note 36; D-392. The identity read is automated in `apps/api/test/identity-openings.e2e-spec.ts`.

### AC-13 Production readiness cannot be completed without required checks or an authorised exception

#### AC-13.1 Open required item blocks go-live
- **Type and priority.** API integration, P1, Phase 4, automated.
- **Principal.** PM (a).
- **Steps.** Leave one required readiness item pending; attempt to set the function `live`.
- **Expected.** `readiness_status` is `in_progress`; the transition returns 409 naming the item; TW-74 shows the gate explanation. An exception whose time is up refuses in the same way, whether or not the job has written it down as ended. Setting it live takes the wedding live with it; each move has a way back, with a reason (D-419).
- **References.** Flow 9; TW-74; SPEC §7, §12. Automated in `apps/api/test/day-moves.e2e-spec.ts`; the page in `apps/mobile/src/features/wedding-readiness/wedding-readiness-page.test.tsx` (D-404) and `function-moves.test.tsx` beside it.

#### AC-13.2 Exception authority
- **Type and priority.** Generated authorisation suite plus API, P1, Phase 4, automated.
- **Principal.** HL (a); PM (a); SA; SYS.
- **Steps.** HL asks for an exception, with why, what covers for it and until when; HL attempts to allow it; PM (a) attempts to allow it; SA (Eva's authorised personnel) allows it with a reason; its time passes.
- **Expected.** HL's and PM's attempts return 403; SA's succeeds; the check keeps its status and has the exception with who asked, who answered, the reason, the time; readiness becomes `ready`, and goes back once the time is up, with a notice to whoever sees to the check and whoever runs the wedding; audit events written. Automated in `apps/api/test/check-exceptions.e2e-spec.ts` (D-402).
- **References.** P-8 changed (Q10); TW-74.

#### AC-13.3 Readiness derives automatically
- **Type and priority.** Job test, P1, Phase 4, automated.
- **Steps.** Complete every required item.
- **Expected.** `readiness_status` becomes `ready` without a manual step; marking one item blocked turns it `blocked`.
- **References.** A-26 (AM-3); data-model §8 notes; D-401. Automated in `apps/api/test/readiness.e2e-spec.ts`; the rule itself in `packages/core/src/readiness.test.ts`.

#### AC-13.4 Production item status feeds the checklist
- **Type and priority.** API integration, P2, Phase 4, automated.
- **Steps.** Link a production item to a readiness item; set the production item `tested`.
- **Expected.** The checklist item becomes `done` with the production item as evidence, once everything linked to it is tested; it opens again when one of them no longer is, and a check marked by hand never does. Whoever may not mark checks on that wedding can't move one through a thing.
- **References.** TW-64, TW-74; D-405, D-448. Automated in `apps/api/test/production.e2e-spec.ts`; that no answer carries an artist's fee is there too.

#### AC-13.5 Readiness board works offline
- **Type and priority.** End to end with offline emulation, P2, Phase 4, automated (V-4).
- **Steps.** Load TW-74, go offline, complete an item, go online.
- **Expected.** The board stays readable; the completion queues with an indicator; it syncs and readiness recalculates; a conflicting server-side change wins for the status and is logged.
- **References.** T-11, W-10; AC-33; D-414. Automated in `apps/mobile/src/features/day-phone/day-pages.test.tsx` and `apps/api/test/phone-changes.e2e-spec.ts`.

### AC-14 Incidents can be assigned, escalated and closed with resolution notes

#### AC-14.1 Report and assign
- **Type and priority.** End to end, P1, Phase 4, automated.
- **Principal.** HL (a); PM (a).
- **Steps.** Report an incident with severity high from TW-76; PM assigns it.
- **Expected.** Status `open` then `assigned`; assignee notified; the incident appears on TW-76 with its timer; the client sees nothing.
- **References.** Flow 9; TW-75, TW-76; D-411. The API is automated in `apps/api/test/incidents.e2e-spec.ts`; the page in `apps/mobile/src/features/incidents/incidents-page.test.tsx`, and the console with its timer in `apps/mobile/src/features/day-console/day-console-page.test.tsx` (D-421).

#### AC-14.2 Critical incidents escalate automatically
- **Type and priority.** Job test, P1, Phase 4, automated.
- **Steps.** Report a critical incident; leave it unassigned; advance the clock past the configured minutes; run the escalation job.
- **Expected.** Status `escalated`; every Super Admin and whoever runs the wedding are told; a second run does not re-escalate. The same for a high one after its own minutes; a low or medium one never goes up by itself.
- **References.** Permission-matrix §8; TW-95; D-411. Automated in `apps/api/test/incidents-going-up.e2e-spec.ts`.

#### AC-14.3 Critical resolution requires notes
- **Type and priority.** API integration, P1, Phase 4, automated.
- **Steps.** Resolve a critical incident without notes; then with notes; close it.
- **Expected.** 400 naming the words on what fixed it (`text`); then `resolved` with `resolved_at`; `closed` by PM (a); audit on each transition.
- **References.** SPEC §7; permission-matrix §7 incident; D-411. Automated in `apps/api/test/incidents.e2e-spec.ts`; the page in `apps/mobile/src/features/incidents/incidents-page.test.tsx`.

#### AC-14.4 Client visibility is off by default
- **Type and priority.** Schema assertion, P1, Phase 4, automated.
- **Steps.** Fetch client routes with an open incident; set `client_visible` true; fetch again.
- **Expected.** Nothing first; then title and status only, never description or notes.
- **References.** Permission-matrix §4; TW-75; D-411. Automated in `apps/api/test/incidents-going-up.e2e-spec.ts`.

#### AC-14.5 Offline incident report
- **Type and priority.** End to end with offline emulation, P2, Phase 4, automated (V-4).
- **Steps.** Go offline on TW-76; report an incident; go online.
- **Expected.** The report queues and syncs with the original `reported_at`; escalation timing uses the server receipt time and is noted in the log.
- **References.** T-11; AC-33; D-413. Automated in `apps/mobile/src/features/day-phone/without-signal.test.tsx` and `apps/api/test/phone-changes.e2e-spec.ts`.

#### AC-14.6 Photos of an incident
- **Type and priority.** API integration and component, P1, Phase 4, automated.
- **Steps.** On a phone without a signal report an incident and take a photo of it; go online. Send the same photo again. Take it off as somebody else of the team, then as whoever took it. Send an eleventh, and a PDF.
- **Expected.** The report goes first, then the photo, with the time it was taken. It is there once. What is kept of it says nothing of where it was taken. Only whoever took it, or whoever runs the wedding, takes it off, and it doesn't come back. The eleventh and the PDF are refused, and whoever sent them reads why. The family never sees one. Until AMPM has it, the phone keeps the photo in its encrypted file alone.
- **References.** T-11; D-416. Automated in `apps/api/test/incident-photos.e2e-spec.ts`, `packages/api-client/src/photo-sender.test.ts`, `apps/mobile/src/lib/day-store/day-keeper.photos.test.ts` and `apps/mobile/src/features/incidents/incident-photos.test.tsx`.

### AC-15 Closure checks departure, lost-and-found, vendor completion and financial reconciliation

#### AC-15.1 Departures item verifies against data
- **Type and priority.** API integration, P1, Phase 4, automated.
- **Principal.** PM (a); HL (a).
- **Steps.** Move the project to `closure`; attempt to complete the departures item with two staying guests not confirmed departed; confirm them on TW-55; retry.
- **Expected.** 409 naming the two guests; then success.
- **Automated in** `apps/api/test/closing-list.e2e-spec.ts` (6c, D-427), with AC-15.2 and AC-15.3: a tick is refused with the names of what is open, and one whose records changed afterwards counts as open again. Each role reads its own items alone, and somebody of the same role on another wedding gets a 404.
- **The data (6a, D-424).** Of a wedding with two guests who stay, both stand on their day of departure; one is said to have gone, the other never to have come; both are taken back and said again. A guest whose room is checked out counts as gone without a press, unless a journey still takes them home that day or later. Nobody can be said to have gone before the wedding began.
- **References.** Flow 10; TW-45, TW-55; data-model §17 notes.

#### AC-15.2 Lost and found item
- **Type and priority.** API integration, P2, Phase 4, automated.
- **Steps.** Log an item; attempt the closure item; mark it returned; retry.
- **Expected.** 409 then success.
- **The data (6a, D-425).** Something found is written down with a photo, kept for a guest, given back, and taken back again with its owner still there; it goes elsewhere only with a line that says where. A fourth photo is refused. The RSVP team reads it and changes nothing; the creative team, the family and a guest get a 404. Erasing the guest empties whose it was and leaves the item.
- **References.** TW-45; data-model §13. Automated in `apps/api/test/closing-list.e2e-spec.ts` (the item) and `lost-property.e2e-spec.ts` (what was found).

#### AC-15.3 Vendor completion item
- **Type and priority.** API integration, P1, Phase 4, automated.
- **Steps.** Leave one deliverable unaccepted; attempt the item; accept it; retry.
- **Expected.** 409 naming the vendor; once everything is accepted and a contract is signed, the Project Manager's "They're done" sets `completion_confirmed_at`; then success.
- **References.** TW-63, TW-45; data-model §10 notes; D-335. Automated in `apps/api/test/closing-list.e2e-spec.ts` (the item) and `vendor-deliverables.e2e-spec.ts` (the vendor's side).

#### AC-15.4 Final accounts item
- **Type and priority.** End to end, P1, Phase 4, automated.
- **Principal.** PM (a); FA.
- **Steps.** Attempt the item with final accounts in draft; FA reconciles and approves on TW-84; retry.
- **The item (6c, D-427).** Automated in `apps/api/test/closing-money.e2e-spec.ts`: the unpaid bill, the milestone without an invoice and the account each hold up their own item, until they are settled. A milestone that was paid before its invoice holds it up too, until the family has that invoice (D-484). A bill on no line stops the approval and the closing, and a budget line that carries a cost stays (D-434).
- **Expected.** 409 then success; totals equal the sums of client invoices, inbound payments and cost entries; margin equals billed minus cost; margin absent from the client closing statement.
- **The account (6b, D-426).** Automated in `apps/api/test/final-account.e2e-spec.ts`: it is refused before the wedding is in closure, while a milestone has no invoice, and while a supplier's bill is on no line; the figures are the sums; whoever prepared it cannot approve it unless the setting says so or they are a Super Admin; it goes back with a reason; a later cost asks for it to be prepared again; another invoice takes the family's statement away until it is approved again, and a cost does not (D-434); the family reads only that a statement is there, and its PDF holds no cost and no margin (`closing-content.spec.ts`).
- **References.** TW-84; AC-36.5.

#### AC-15.5 Closing the project
- **Type and priority.** End to end, P1, Phase 4, automated.
- **Steps.** With the checklist complete and final accounts approved, close the project.
- **Expected.** Status `closed`, `closed_at` set, `client_access_until` equal to `closed_at` plus the configured window; feedback request sent; CP-41 banner shown; every record count unchanged (no deletion).
- **Automated in** `apps/api/test/closing-a-wedding.e2e-spec.ts` (6c, D-427): it is refused while something is open, with what it is; closed, the family reads to the end of the last day in India of the months in `wedding_day.closing`, is told so, and nothing can be changed; a Super Admin opens it again with why, and the Project Manager gets a 403; something that is found at the moment somebody presses Close is not closed over (D-434). `apps/api/test/after-the-wedding.e2e-spec.ts` (6d, D-428): the family has the link to its photos and is told of it once, each of them says once how it was, and a closed wedding is read with its days, asks for help, and takes no question. The pages are in `apps/mobile/src/features/after-wedding/after-home.test.tsx` and `features/closing/family-side.test.tsx`.
- **References.** Flow 10; TW-45, CP-41, CP-40; A-23, U-8 (Q23).

#### AC-15.6 Closure with an exception
- **Type and priority.** API integration, P2, Phase 4, automated.
- **Principal.** HL (a); PM (a).
- **Steps.** HL asks for an exception on the lost-and-found item; PM attempts to allow it; SA allows it with a reason; close.
- **Expected.** The PM's attempt returns 403 (Q10); the project closes with that item open; the exception and who allowed it are recorded.
- **Automated in** `apps/api/test/closing-a-wedding.e2e-spec.ts` (6c, D-427): also a no, one taken back by either side, and the final account, which can never be left out. Something found after the leave, or between the question and the answer, is asked about again, and so is all of it once the wedding is opened again (D-449).
- **References.** P-8; SPEC §7 closure.

#### AC-15.7 Access window ends and reopening is restricted
- **Type and priority.** Job test, P1, Phase 4, automated.
- **Principal.** SYS; CO; PM (a); SA.
- **Steps.** Advance the clock past `client_access_until`; run the daily job; sign in as CO; PM asks to archive; PM tries to say yes and to reopen; SA archives, lets the family read again, and reopens.
- **Expected.** Nothing is archived without the SA's yes; then client memberships `removed`; CO signs in and sees no projects with a contact route; PM receives 403; reading again gives back exactly the members it took off, for the days configured; SA's reopen succeeds with an audit event.
- **References.** Flow 10 and 12; permission-matrix §7 wedding project and note 52; A-23; D-429.
- **Automated in** `apps/api/test/archiving-a-wedding.e2e-spec.ts` (6e, D-429), `apps/mobile/src/features/closing/archiving-panel.test.tsx` and `apps/mobile/src/features/after-wedding/past-weddings-card.test.tsx`; reopening is held by `apps/api/test/closing-a-wedding.e2e-spec.ts`.

#### AC-15.8 Retention after closure requires approval
- **Type and priority.** Job test with accelerated clock, P1, Phase 4, automated (V-6 changed by Q17). Built with phase 3 (7d, D-395); since 6e of phase 4 a wedding's guests are counted from the day it was closed, and never past 12 months after its last day (D-429).
- **Steps.** Configure retention periods in minutes; close the project; run the retention job past each threshold; as SA approve the identity-document proposal and reject the guest-data proposal.
- **Expected.** The job creates deletion proposals and deletes nothing; after approval the identity files are deleted and references nulled with audit events; the rejected proposal leaves guest data intact; nothing is ever deleted without an approval record.
- **References.** A-17 (Q17); permission-matrix §8 and note 38; AC-27; D-395. Automated in `apps/api/test/retention.e2e-spec.ts`, which moves the weddings into the past instead of shortening the times: the job proposes and deletes nothing, a "keep it longer" leaves the guests as they are until its day, a yes deletes the files, and one that was cut off is finished by the next run. The page is held by `apps/mobile/src/features/retention/clean-ups-screen.test.tsx`.

---

## 5. Criteria derived from SPEC §10, §7, §8, §9 and the audit

### AC-16 Responsive and accessible interfaces (SPEC §10; T-12; W-3)

#### AC-16.1 Key screens render at three widths
- **Type and priority.** End to end visual, P1, Phase 1 (public, portal) and 3 (guest), automated.
- **Steps.** Render PUB-01, PUB-06, CP-01, CP-05, CP-20, CP-24, CP-31, TW-01, TW-32, TW-36, GR-01, GR-03 at 1280, 1024 and 375 pixels wide.
- **Expected.** No horizontal scrolling; regions stack in the specified order; bottom tabs replace the rail below 768 pixels; tables become cards; touch targets at least 44 pixels.
- **References.** W-3 (Q1); wireframes §1 conventions. For the guest pages, in both languages, automated in `apps/web/e2e/rsvp-widths.spec.ts` (D-371); nothing scrolls sideways and nothing to press is under 44 pixels.

#### AC-16.2 Automated accessibility checks
- **Type and priority.** Accessibility, P1, Phase 1 and 3, automated (axe-core).
- **Steps.** Run axe on every CP, GR and PUB screen in the seed.
- **Expected.** No WCAG 2.1 AA violations; status chips carry text; images have alternatives; colour contrast passes.
- **References.** T-12. For the guest pages in both languages, at the three widths of AC-16.1, automated in `apps/web/e2e/rsvp-widths.spec.ts` (D-371).

#### AC-16.3 Keyboard and screen-reader pass of the guest wizard
- **Type and priority.** Accessibility, P1, Phase 3, manual.
- **Steps.** Complete GR-01 to GR-07 with keyboard only, then with a screen reader on a phone.
- **Expected.** Every control reachable and labelled; progress announced; errors announced with the field name.
- **References.** W-6. The keyboard is automated in `apps/web/e2e/rsvp-keyboard.spec.ts` (D-371); the walk with a screen reader on a phone is still to be done by hand.

#### AC-16.4 Language switch
- **Type and priority.** End to end, P3, Phase 3, automated.
- **Steps.** Switch the guest portal to the second language.
- **Expected.** All wizard strings come from the translation layer; untranslated keys fall back to English and are reported.
- **References.** T-8 (Q16); D-371. Automated in `apps/web/src/features/rsvp/rsvp-copy.test.ts` and `language-switch.test.tsx`, and a whole reply in Hindi in `apps/web/e2e/rsvp-widths.spec.ts`. AMPM reads the Hindi on [guest-pages-hindi.md](guest-pages-hindi.md).

### AC-17 Secure authentication (SPEC §10; A-13; U-9)

#### AC-17.1 Staff must enrol an authenticator before first use
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Steps.** Activate a staff invitation; attempt to reach TW-01 without enrolling.
- **Expected.** Redirected to AUTH-05 until enrolment; recovery codes shown once; sign-in then requires a code.
- **References.** AUTH-05; A-13 (Q13); V-3. Automated in `apps/api/test/sign-in.e2e-spec.ts` and `apps/api/test/sign-in-expiry.e2e-spec.ts`.

#### AC-17.2 Remembering a client's device
- **Type and priority.** End to end, P2, Phase 1, automated.
- **Steps.** Sign in as a client with the code sent to their mobile, once with "Remember this device" ticked and once without.
- **Expected.** Every client sign-in is by code. A wrong code is refused; another code within 30 seconds is refused. A remembered device stays signed in for 30 days, any other for 12 hours.
- **References.** AUTH-01; V-2; D-147, D-231. Automated in `apps/api/test/client-sign-in.e2e-spec.ts` and `apps/api/src/modules/auth/client-sign-in.service.spec.ts`.

#### AC-17.3 Lockout and generic errors
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Fail sign-in with a valid email and a wrong password repeatedly; fail with an unknown email.
- **Expected.** Identical error text for both; lockout after the configured attempts with the contact route; lockout and unlock audited.
- **References.** AUTH-01, AUTH-04. Automated in `apps/api/test/sign-in.e2e-spec.ts` and `apps/api/src/modules/auth/staff-sign-in.service.spec.ts`.

#### AC-17.4 Reset and invitation tokens are single use and time boxed
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Use a reset link twice; use one after 61 minutes; use an invitation after 8 days.
- **Expected.** An invitation lasts seven days and a reset link one hour. Second use refused; expired links refused with a request-new path; a reset revokes other sessions.
- **References.** AUTH-02, AUTH-03; field-matrix auth_tokens. Automated in `apps/api/test/sign-in.e2e-spec.ts` and `apps/api/test/sign-in-expiry.e2e-spec.ts`.

#### AC-17.5 Session timeouts and revocation
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Idle a staff session 12 hours and a client session 30 days by clock; change a user's roles; disable a user.
- **Expected.** Expired sessions require sign-in, also on a tablet that was only left open (D-415); role change and disable end sessions at the next request.
- **References.** Architecture §6 sessions. Automated in `apps/api/src/policy/session.service.spec.ts`, `apps/api/test/role-changes.e2e-spec.ts` and `apps/api/test/staff-users.e2e-spec.ts`.

#### AC-17.6 Password storage
- **Type and priority.** Unit, P1, Phase 1, automated.
- **Steps.** Inspect stored hashes; attempt sign-in with a password differing by case.
- **Expected.** Argon2id parameters per configuration; no plaintext anywhere including logs; case-sensitive comparison.
- **References.** Architecture §11. Automated in `apps/api/src/identity/sign-in-primitives.spec.ts` and `apps/api/test/sign-in-expiry.e2e-spec.ts`.

#### AC-17.7 Guest sessions are bound to the household and expire with the token
- **Type and priority.** Security, P1, Phase 3, automated.
- **Steps.** Open a session; stop the link, take the household off, wait two hours, or leave; go on with the session.
- **Expected.** The next request is refused with why. The session is kept by the page for its tab alone and sent as a Bearer, never a cookie; AMPM keeps only its hash.
- **References.** GR-01; P-4; D-364, D-365. Automated in `apps/api/test/rsvp.e2e-spec.ts` and `apps/api/src/modules/guests/rsvp/rsvp-rules.spec.ts`; what ends between the check and the write in `apps/api/test/rsvp-reply-races.e2e-spec.ts`.

#### AC-17.8 New-device sign-in notice
- **Type and priority.** API integration, P3, Phase 1, automated.
- **Steps.** Sign in from a new device fingerprint.
- **Expected.** An email to the user naming the device. The first device of an account is recorded without one.
- **References.** Flow 11; D-232. Automated in `apps/api/test/new-device-notice.e2e-spec.ts`.

### AC-18 Server-side validation on every protected request (SPEC §10; field matrix)

#### AC-18.1 Field-matrix validations are enforced by the API
- **Type and priority.** Unit tests of the contracts, and API integration, P1, Phase 1 onward, automated.
- **Steps.** For every field with a validation rule in the field matrix, send a violating value and a valid value through the API.
- **Expected.** 400 naming the field for violations (dates out of order, negative amounts, invalid enumerations, bad currency codes, malformed GSTIN, over-length strings); success for valid values. A route reads its request through its Zod contract in `packages/core`, so the rules are proven on the contracts, and each module's API test proves that its routes use them.
- **References.** Field-matrix §0; architecture §11 input handling. Automated in the tests beside the contracts, `packages/core/src/schemas/*.test.ts`.

#### AC-18.2 Required-at-stage rules
- **Type and priority.** API integration, P1, Phase 1 onward, automated.
- **Steps.** Create a project with only the mandatory fields; add a proposal without a client amount; close an enquiry without an outcome.
- **Expected.** 201; 400 naming the amount, which a proposal has from the start; 409 naming outcome.
- **References.** Field-matrix "Required" column; SPEC §5. Automated in `apps/api/test/weddings-create.e2e-spec.ts`, `apps/api/test/proposal-validity.e2e-spec.ts` and `apps/api/test/consultancy-enquiries.e2e-spec.ts`.

#### AC-18.3 Unknown fields and mass assignment
- **Type and priority.** Security, P1, Phase 1 onward, automated.
- **Steps.** Post a client-side update including `internal_cost`, `is_demo` and `status` on records where the principal may not set them.
- **Expected.** 400 for unknown fields on strict routes, or the fields silently ignored on tolerant routes, as documented per route; never applied.
- **References.** Architecture §11. Automated in `apps/api/src/policy/unknown-fields.spec.ts`.

#### AC-18.4 Duplicate-key and uniqueness
- **Type and priority.** API integration, P1, Phase 1 onward, automated.
- **Steps.** Save the same hotel twice to an account; create two users with one email; create two attendance rows for one guest and function.
- **Expected.** Saving the same hotel again answers with the one that is saved; the second user is a 409 with a clear message; the database refuses a second attendance row. No duplicate rows.
- **References.** Data-model unique constraints. Automated in `apps/api/test/hotels.e2e-spec.ts` and `apps/api/test/staff-users.e2e-spec.ts`.

### AC-19 Encryption in transit and at rest (SPEC §10; T-2)

#### AC-19.1 Transport
- **Type and priority.** Infrastructure, P1, Phase 1, automated.
- **Steps.** Scan the public endpoints.
- **Expected.** TLS 1.2 or higher only; HSTS; no mixed content; certificate renewal automated.
- **References.** Architecture §11 transport. Automated in `apps/web/src/site-htaccess.test.ts` for the headers; the certificate and its renewal are looked at by hand after a change to the server.

#### AC-19.2 At rest
- **Type and priority.** Infrastructure, P1, Phase 1, automated (Terraform compliance).
- **Steps.** Evaluate the infrastructure plan.
- **Expected.** Database, storage buckets, volumes and backups encrypted with the three customer-managed keys; the restricted store uses its own key; public access blocked on every bucket.
- **References.** T-2, T-7 row 19.

#### AC-19.3 Secrets handling
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Scan the repository; grep application logs after a full test run for provider keys and tokens.
- **Expected.** No secret in code; none in logs.
- **References.** Architecture §11 secrets. Automated in `docs/tools/scan_secrets.py`, on every pull request; every API test watches the server's log (D-433).

### AC-20 Private file storage, expiring links, safe uploads (SPEC §10; architecture §6)

#### AC-20.1 Expiring links
- **Type and priority.** Covered by AC-12.4 and AC-12.5.

#### AC-20.2 Upload type and size limits
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** Upload a renamed executable as a PDF; a 30 MB document; a 2.5 GB video.
- **Expected.** Content-type detection refuses the first; size limits refuse the second and third with the configured limits named.
- **References.** Field-matrix documents.size_bytes, mime_type.

#### AC-20.3 Antivirus scan
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Upload the standard antivirus test file as a document.
- **Expected.** The file never becomes downloadable; the uploader is told; the event is logged.
- **References.** Architecture §11 files.

#### AC-20.4 Image metadata stripping
- **Type and priority.** Unit, P1, Phase 1, automated.
- **Steps.** Upload an image with location metadata.
- **Expected.** Stored derivatives contain no location or device metadata.
- **References.** Architecture §4 row 9.

#### AC-20.5 Access follows the owning record
- **Type and priority.** Generated authorisation suite, P1, Phase 2, automated.
- **Steps.** Attach a document to a vendor proposal; fetch it as CR before and after the proposal is shared; as the other representative; as a CR of another project.
- **Expected.** 404, then 200, 200 (read), 404.
- **References.** Data-model §1 visibility; architecture §6. D-332. Automated for a vendor proposal in `apps/api/test/vendor-proposals-access.e2e-spec.ts`, and in the list of a wedding's files for contracts, invoices, bills, prices and quotes in `apps/api/test/wedding-papers.e2e-spec.ts` (D-339); a file kept with the wedding itself, before and after it is shared, in `apps/api/test/wedding-files.e2e-spec.ts`; the programme as a file in `apps/api/test/programme-files.e2e-spec.ts`.

### AC-21 Audit trail (SPEC §10; permission-matrix §9)

#### AC-21.1 Every listed action writes an audit event
- **Type and priority.** API integration generated from permission-matrix §9, P1, Phase 1 onward, automated.
- **Steps.** Perform each listed action in a transaction and read `audit_events`.
- **Expected.** One event per action with actor, entity, before and after; secrets and restricted fields masked in the JSON; `project_id` set for project-scoped entities.
- **References.** Permission-matrix §9; data-model §3. Automated in `apps/api/src/policy/audit-coverage.spec.ts`.

#### AC-21.2 Append-only
- **Type and priority.** Database, P1, Phase 1, automated.
- **Steps.** Attempt UPDATE and DELETE on `audit_events` with the application role.
- **Expected.** Denied at the database level; the retention job's deletions are themselves audited into the next partition.
- **References.** Data-model §1 audit. Automated in `apps/api/test/audit-append-only.e2e-spec.ts`; no job deletes audit rows yet.

#### AC-21.3 Audit viewer scope
- **Type and priority.** Generated authorisation suite, P1, Phase 1, automated.
- **Principal.** SA; FA; PM (a); PM (other).
- **Steps.** Query TW-96 for a project's events.
- **Expected.** SA all; everybody else 404, as for a page that is not there.
- **References.** Permission-matrix §5.1; D-036, D-040. Automated in `apps/api/test/audit-log.e2e-spec.ts`.

#### AC-21.4 Partitioning
- **Type and priority.** Database, P2, Phase 1, automated.
- **Steps.** Insert events across three months; list partitions.
- **Expected.** One partition per month; queries by month prune partitions.
- **References.** Architecture §8; D-034. Automated in `apps/api/test/partition-maintenance.e2e-spec.ts`.

### AC-22 Backups and tested restoration (SPEC §10; T-13; V-13)

#### AC-22.1 Point-in-time restore drill
- **Type and priority.** Operations, P1, Phase 5 gate then quarterly, manual with a scripted checklist.
- **Steps.** Restore production to a timestamp into the staging environment; run the smoke suite against it.
- **Expected.** Restore completes within 4 hours; data within 15 minutes of the chosen point; smoke suite green; the drill record is filed.
- **References.** Architecture §12 backups.

#### AC-22.2 Object storage restore
- **Type and priority.** Operations, P2, quarterly, manual.
- **Steps.** Delete a sample of objects in staging; restore from versions and from the replica region.
- **Expected.** All objects restored with checksums matching.
- **References.** T-13.

#### AC-22.3 Backup failure alerts
- **Type and priority.** Operations, P1, Phase 5, automated.
- **Steps.** Simulate a failed snapshot copy.
- **Expected.** Alarm raised to the on-call channel within the configured delay.
- **References.** Architecture §12 monitoring; D-451. Automated in `apps/api/test/backup-check.e2e-spec.ts`: the Super Admins are told in the app and by email once the newest good copy is over 26 hours old. That a copy which fails is written down as failed is in `deploy/backup-media.test.sh`.

### AC-23 Search, filters, pagination and bulk operations (SPEC §10; W-11)

#### AC-23.1 Pagination is server side and stable
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** List 1,200 guests with a sort; walk every page; insert a guest mid-walk.
- **Expected.** 50 per page; no duplicates or gaps across pages (keyset pagination); total count correct.
- **References.** TW-50; W-11 (Q15); D-354. Automated in `apps/api/test/guest-list.e2e-spec.ts`, in both orders, with guests added and taken off meanwhile, the one a page ended on among them.

#### AC-23.2 Filters combine correctly
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Steps.** Filter guests by side, tier, function and attendance status together.
- **Expected.** Result equals the SQL intersection on the seed.
- **References.** TW-50, CP-31; D-354. Automated in `apps/api/test/guest-list.e2e-spec.ts`; the family's own numbers (CP-31) come with slice 3d.

#### AC-23.3 Bulk operations
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Steps.** Select 800 guests and set invited functions; select 200 vendors and set status inactive.
- **Expected.** Completed in one request, all or none; one audit event per changed row; under 30 seconds for 800 rows.
- **References.** TW-50, TW-60; SPEC §10; D-329. The vendors are automated in `apps/api/test/vendor-status.e2e-spec.ts` (one request, all or none, so no job is needed for 200); the guests in `apps/api/test/guest-invites.e2e-spec.ts` (D-357: 800 at once by the filters that leave them, in one request, all or none, so no job is needed either).

#### AC-23.4 Hotel search relevance
- **Type and priority.** API integration, P2, Phase 1, automated.
- **Steps.** Search by a hotel's name, a word of its description, a venue or cuisine, and a near spelling.
- **Expected.** A match on the name comes before one in the description; a near spelling is tried only when nothing matches exactly; inactive hotels excluded.
- **References.** Architecture §8 search; D-224. Automated in `apps/api/test/hotel-search-relevance.e2e-spec.ts`.

### AC-24 Media optimisation and controlled video delivery (SPEC §10; GP-20)

#### AC-24.1 Image derivatives
- **Type and priority.** Job test, P1, Phase 1, automated.
- **Steps.** Upload a 12 MB hotel image.
- **Expected.** Thumbnail and web-size derivatives generated within the job timeout; original kept; CP-05 serves the derivative.
- **References.** Architecture §4 row 9; TW-22.

#### AC-24.2 Video is served through signed links
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** Upload a video; fetch it through the link the API gives; fetch it without the signature.
- **Expected.** The video plays as it was uploaded, through a link that expires; the unsigned address answers 404.
- **References.** T-7 row 8; AC-28; D-248. Automated in `apps/api/test/media-acceptance.e2e-spec.ts`.

#### AC-24.3 Rights gate visibility
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Principal.** HT.
- **Steps.** Set a media asset with `rights_status` consent_required to client visibility; set consent_obtained with a consent document; retry.
- **Expected.** 409 then success; public showcase of the same asset follows the same rule on TW-97.
- **References.** GP-20 (Q9); data-model §16.

#### AC-24.4 Media never appears for principals outside its visibility
- **Type and priority.** Generated authorisation suite, P1, Phase 1, automated.
- **Steps.** Fetch hotel media as DP, CO and a visitor for assets at each visibility level.
- **Expected.** Exactly the assets at or below the principal's level.
- **References.** Permission-matrix §4.

### AC-25 Configurable packages, categories, statuses and pricing (SPEC §10)

#### AC-25.1 Reference data edits take effect without a deploy
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Principal.** SA.
- **Steps.** Add a lead source and rename one, rename a service on TW-93; add a function type and a budget category from their own screens; reload the relevant screens.
- **Expected.** The new values appear; existing records keep their stored status keys.
- **References.** TW-93; data-model §1 statuses; D-237. Automated in `apps/api/test/reference-data.e2e-spec.ts`, `apps/api/test/weddings-programme.e2e-spec.ts` and `apps/api/test/budget.e2e-spec.ts`.

#### AC-25.2 Thresholds drive automation
- **Type and priority.** Job test, P1, Phase 2, automated.
- **Steps.** Set the material-change threshold to 5 percent; change an approved line by 6 percent; then set 10 percent and change another by 6 percent.
- **Expected.** First change flagged material with impact tasks; second not flagged.
- **References.** A-25 (Q25); TW-95; D-327. Automated in `apps/api/test/budget-large-changes.e2e-spec.ts`.

#### AC-25.3 Checklist templates
- **Type and priority.** API integration, P2, Phase 4, automated.
- **Steps.** Change what a function must have ready; add a function; open one that was checked before.
- **Expected.** The new function's checks have the change; those of a function already started stay as they were.
- **References.** TW-93; data-model §17; D-401. Automated in `apps/api/test/readiness.e2e-spec.ts`.

#### AC-25.4 No commercial literal in code
- **Type and priority.** Static check in CI, P1, Phase 1, automated.
- **Steps.** Scan the source for currency amounts and fee percentages outside test fixtures and the seed.
- **Expected.** None found; the check fails the build otherwise.
- **References.** SPEC §10; BIZ rule 8. Automated in `docs/tools/scan_price_literals.py`, on every pull request.

### AC-26 Clear errors, duplicate-submission prevention and form recovery (SPEC §10)

#### AC-26.1 Double submission creates one record
- **Type and priority.** End to end, P1, Phase 1 and 3, automated.
- **Steps.** Double-click submit on PUB-06, CP-07 and GR-06; replay the same request with the same idempotency key.
- **Expected.** One lead, one set of enquiries, one submission; the replay returns the original result.
- **References.** PUB-06, CP-07, GR-06; wireframes §1 conventions; D-365 (GR-06: the page's own mark of the sending, in `apps/api/test/rsvp-reply-races.e2e-spec.ts` and `apps/web/src/features/rsvp/check-page.test.tsx`).

#### AC-26.2 Draft recovery after refresh
- **Type and priority.** End to end, P2, Phase 1 and 3, automated.
- **Steps.** Fill two steps of CP-07 and GR-03; refresh; return.
- **Expected.** Entered values restored; the draft is cleared after submission.
- **References.** T3 template autosave; GR-02 to GR-04, GR-06 (D-367, D-369). The guest's part is automated in `apps/web/e2e/rsvp.spec.ts`, `apps/web/e2e/rsvp-reply.spec.ts` and `apps/web/src/features/rsvp/`: the answers go once the reply is sent.

#### AC-26.3 Errors name the field and keep input
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Steps.** Submit forms with invalid values.
- **Expected.** Inline messages next to the fields, focus moved to the first error, other values retained, the message announced to assistive technology.
- **References.** SPEC §10; AC-16. Automated in `apps/web/src/components/contact-form.focus.test.tsx`, `apps/web/src/components/enquiry-fields.test.tsx` and `apps/mobile/src/features/hotels-admin/hotel-profile-refusals.test.tsx`.

### AC-27 Retention, deletion and privacy (SPEC §10; GP-40; GP-44; A-17)

#### AC-27.1 Consent is captured with its notice version
- **Type and priority.** API integration, P1, Phase 1 and 3, automated.
- **Steps.** Submit PUB-06; complete GR-01.
- **Expected.** `consent_at` and the notice version stored on the lead; the guest snapshot stores the version shown, and a reply that names another version is refused until the page is opened again; changing the notice does not alter historical records.
- **References.** PUB-08; W-13 (Q17); D-365. The guest's part is automated in `apps/api/test/rsvp-reply.e2e-spec.ts`.

#### AC-27.2 Data principal export and erasure
- **Type and priority.** End to end, P1, Phase 3, manual steps scripted.
- **Principal.** SA.
- **Steps.** Export everything held about one guest; then erase the guest at the family's request.
- **Expected.** The export lists every table holding the guest's data; erasure anonymises personal fields, deletes identity files, keeps attendance counts, and writes audit events; the guest no longer appears in any list or export.
- **References.** Architecture §11 personal data; GP-40; permission-matrix note 37; D-394. The server's part is automated in `apps/api/test/guest-data.e2e-spec.ts`, which after erasing the last of a household looks through every table of the database for their name, number and address; that no table is forgotten is held by `apps/api/src/modules/guest-data/guest-records.spec.ts`, and the page by `apps/mobile/src/features/guest-data/guest-data-screen.test.tsx`. What the file only names (allergies, access needs, the team's notes, an identity document) is told by hand.

#### AC-27.3 Retention jobs delete only after the threshold
- **Type and priority.** Covered by AC-15.8 and extended to leads (closed 24 months) and demo resets.
- **Expected.** A lead closed 24 months ago is proposed, one closed last month is not; after the yes no table holds its name, number or address, and its demo login can't sign in. A demo wedding is never proposed: it is put back as it was.
- **References.** D-395, D-448; `apps/api/test/retention.e2e-spec.ts`, which also proposes what is left beside a guest list, and looks through every table of the database after the guests of a wedding, and after a lead, were cleared.

#### AC-27.4 Breach runbook drill
- **Type and priority.** Operations, P2, Phase 5, manual.
- **Steps.** Walk the runbook for a simulated exposure of a guest export.
- **Expected.** Roles, timings and notification templates exist and were exercised; the drill is recorded.
- **Walked at gate G4 (D-433).** A rooming list with three made-up guests, on a local copy. The runbook gained what it lacked, and its table of drills holds this one: `deploy/app-ampmverse/runbooks/breach.md`.
- **References.** Architecture §11.

#### AC-27.5 Logs contain no personal data
- **Type and priority.** Security, P1, Phase 1, automated.
- **Steps.** Run the full end-to-end suite; scan application logs for the seed's names, phones, emails and tokens.
- **Expected.** None found.
- **As built (gate G4, D-433).** Every API end-to-end test does it: `apps/api/test/log-watch.ts` keeps what the server logs at its most talkative and, after each test, looks through it for email addresses, phone numbers, sign-ins and the full names that are in the database by then. One line that names somebody fails the test that wrote it. That the watch sees what it should is held by `log-watch.e2e-spec.ts`.
- **References.** Architecture §11 logging.

### AC-28 Integration boundaries (SPEC §10; architecture §10)

#### AC-28.1 Payment adapter contract
- **Type and priority.** Contract test against the sandbox, P1, Phase 1, automated nightly.
- **Steps.** Create an order, simulate capture, failure and refund; verify webhook signatures; reconcile.
- **Expected.** Each mapped to the correct `payments` state; the daily reconciliation report matches sandbox settlements; card data never present in any request body from AMPM.
- **References.** T-3; V-1 (Q2). Automated in `apps/api/src/modules/crm/subscriptions/payment.adapter.spec.ts`, `apps/api/test/subscriptions.e2e-spec.ts` and `apps/api/test/reconciliation.e2e-spec.ts`.

#### AC-28.2 Email adapter
- **Type and priority.** Contract test, P1, Phase 1, automated.
- **Steps.** Send a template; simulate bounce and complaint webhooks.
- **Expected.** Delivery status recorded; bounced address suppressed; DKIM and SPF configured in staging.
- **References.** T-4; D-213. Automated in `apps/api/src/modules/admin/notification/smtp-email.adapter.contract.spec.ts` and `apps/api/test/email-delivery.e2e-spec.ts`.

#### AC-28.3 WhatsApp and SMS adapters
- **Type and priority.** Contract test, P1, Phase 1 (clients) and 3 (guests), automated.
- **Steps.** Send an approved template to an opted-in number; attempt a send to a number without opt-in; simulate a template rejection; send an OTP by SMS with the DLT template id.
- **Expected.** Sent; refused with fallback to email; fallback applied; OTP delivered with the registered template.
- **References.** T-4; U-10 (Q11); V-2; D-372. For guests automated against a stand-in for the provider in `apps/api/test/guest-message-outcomes.e2e-spec.ts` and `apps/api/test/guest-messages.e2e-spec.ts`; the household's own yes in `apps/api/test/rsvp-reply.e2e-spec.ts` (D-373). A message Meta took and could not deliver, in `apps/api/test/whatsapp-delivery.e2e-spec.ts` (D-439).

#### AC-28.4 Provider outage degrades gracefully
- **Type and priority.** Fault injection, P1, Phase 1, automated.
- **Steps.** Make each provider unreachable during a send, a checkout and an upload.
- **Expected.** Jobs retry with backoff and dead-letter after the limit; the user sees a clear message; no partial records; alarms raised.
- **References.** Architecture §9 retry column. The checkout, the send and the upload are automated in `apps/api/test/checkout-outage.e2e-spec.ts`, `apps/api/src/jobs/bullmq.driver.redis.spec.ts` and `apps/api/src/storage/clamav-scanner.spec.ts`.

#### AC-28.5 Minimum data crossing
- **Type and priority.** Contract test, P1, Phase 1, automated.
- **Steps.** Capture outbound requests to every provider during the suite.
- **Expected.** Payloads contain only the fields listed in architecture §10; no restricted, sensitive or identity data to any provider.
- **References.** Architecture §10. Automated in `apps/api/src/modules/crm/subscriptions/payment.adapter.spec.ts` for the payment provider.

### AC-29 Notifications and automation (SPEC §8; permission-matrix §8)

#### AC-29.1 Approval request notifies the right people
- **Type and priority.** Job test, P1, Phase 2, automated.
- **Steps.** Share a proposal.
- **Expected.** Notifications to CO and approvers with `can_approve`, not to CV; and to the requesting staff member.
- **References.** Permission-matrix §8.

#### AC-29.2 Material change creates review tasks
- **Type and priority.** Job test, P1, Phase 2, automated.
- **Steps.** Say what a change request costs on a line of the budget that is under contract; accept it.
- **Expected.** The change is noted and open; one task for each person it touches, with a step for each affected record of theirs; what belongs to nobody goes to whoever runs the wedding. The cues of a run of show and the shifts of the roster are among them (D-407, D-409).
- **References.** Flow 6; A-25; AC-25.2; D-327. Automated in `apps/api/test/request-costs.e2e-spec.ts`; for cues in `apps/api/test/run-of-show.e2e-spec.ts` and for shifts in `apps/api/test/roster.e2e-spec.ts`.

#### AC-29.3 Room and transfer changes notify logistics
- **Type and priority.** Covered by AC-11.2 and AC-11.3.

#### AC-29.4 Overdue surfacing
- **Type and priority.** Job test, P1, Phase 2, automated.
- **Steps.** Create overdue tasks, an unpaid milestone, an unconfirmed vendor and an incomplete readiness check; run the hourly job; open TW-01 and TW-32.
- **Expected.** Each appears in the right card for the right roles and nowhere for roles without permission.
- **References.** TW-01, TW-32; permission-matrix §8; D-340. Automated in `apps/api/test/wedding-late.e2e-spec.ts` for the tasks, the milestones and the vendors. No hourly job is run: what is late is worked out when it is read, so it is never an hour old. The readiness check joins in Phase 3.

#### AC-29.5 Escalation
- **Type and priority.** Covered by AC-14.2.

#### AC-29.6 Notification log is complete
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** Trigger notifications across channels with simulated delivery and failure callbacks.
- **Expected.** Every `notifications` row has recipient, channel, template, status, sent and delivered timestamps or the failure reason.
- **References.** SPEC §8 last rule.

#### AC-29.7 Preferences and opt-in are honoured
- **Type and priority.** Job test, P1, Phase 1, automated.
- **Steps.** Set a client's preference to email only; trigger an approval notification; set WhatsApp without opt-in.
- **Expected.** Email only; WhatsApp refused and email used.
- **References.** CP-39; U-10.

#### AC-29.8 Expiry notices and entitlement recomputation
- **Type and priority.** Covered by AC-02.7.

#### AC-29.9 Identity retention deletion audited
- **Type and priority.** Covered by AC-15.8.

#### AC-29.10 Everyone hears of their own times
- **Type and priority.** API integration, P1, Phase 4, automated.
- **Steps.** Put four people on shifts of a wedding, two of them at once, one with a shift at another wedding; send everyone their times; change one shift, take one off, give one to somebody else, and send again.
- **Expected.** Nobody but whoever writes the roster sees a shift before it is sent. Each sending tells only those for whom something is new, the one who was taken off among them. Creative, the Vendor Coordinator and the RSVP team read their own shifts and no others; no answer names the other wedding.
- **References.** TW-72; GP-30; D-409. Automated in `apps/api/test/roster.e2e-spec.ts`; the warnings in `packages/core/src/roster.test.ts`; the page in `apps/mobile/src/features/roster/roster-page.test.tsx`; their calendar and the paper in `apps/api/test/roster-times.e2e-spec.ts` (D-410).

### AC-30 Reports and exports (SPEC §9; permission-matrix §5.16)

#### AC-30.1 Every report in SPEC §9 exists and computes from the seed
- **Type and priority.** API integration, P1, Phase 2 to 5, automated.
- **Steps.** Run each report against the seed with known expected totals.
- **Expected.** Totals and counts match the seed exactly; filters apply.
- **References.** TW-83; D-342, D-377. Automated in `apps/api/test/reports.e2e-spec.ts` for the six reports of Phase 2, `guest-reports.e2e-spec.ts` for the guests' and `day-reports.e2e-spec.ts` for the two on running and closing weddings (D-430).

#### AC-30.2 Report permissions
- **Type and priority.** Generated authorisation suite, P1, automated.
- **Steps.** Run each report as every role.
- **Expected.** Exactly the roles in permission-matrix §5.16 succeed; others 404.
- **References.** V-16. Automated in `apps/api/test/reports.e2e-spec.ts`, `guest-reports.e2e-spec.ts` and `day-reports.e2e-spec.ts`, and for the matrix in `packages/policy/src/reports.test.ts`.

#### AC-30.3 Export class filtering
- **Type and priority.** Covered by AC-12.6; the guests' report in `apps/api/test/guest-reports.e2e-spec.ts`, and the margin on closing weddings in `day-reports.e2e-spec.ts`.

#### AC-30.4 Rooming list export for hotels
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Principal.** HL (a).
- **Steps.** Export the rooming list.
- **Expected.** Names, dates and room category only; no contact, dietary, identity or internal fields; audit event with row count.
- **References.** TW-55; permission-matrix §5.16; D-385. Automated in `apps/api/test/rooming-lists.e2e-spec.ts`; what the family reads of the rooms in `apps/api/test/client-rooms.e2e-spec.ts`; that the list holds nothing else of a planted wedding in `apps/api/test/guest-secrets.e2e-spec.ts` (D-397).

### AC-31 Status transitions and guards (SPEC §7; permission-matrix §7)

#### AC-31.1 Generated transition tests
- **Type and priority.** Generated from permission-matrix §7, P1, Phase 1 onward, automated.
- **Steps.** For every object and transition row, attempt the transition as the listed principals and as one unlisted principal; attempt an unlisted transition.
- **Expected.** Listed principals succeed; unlisted principals receive 403; unlisted transitions receive 409 with the guard message; each success writes an audit event and the configured notifications.
- **References.** Permission-matrix §7, §9.

#### AC-31.2 Guards that depend on data
- **Type and priority.** Covered by AC-05.6, AC-13.1, AC-15.1 to AC-15.4, AC-36.2.

#### AC-31.3 Status labels are display only
- **Type and priority.** API integration, P2, Phase 1, automated.
- **Steps.** Read a record with each status over the API and on its page.
- **Expected.** The API stores and answers the key alone. The apps hold the words for it, one for every status, so another word changes no record.
- **References.** Data-model §1 statuses. Automated for leads and hotel enquiries in `apps/mobile/src/features/sales/sales.format.test.ts` and `apps/mobile/src/features/consultancy-admin/consultancy-admin.format.test.ts`.

### AC-32 Entitlement resolution and downgrades (GP-1; permission-matrix §3)

#### AC-32.1 Each account state yields the documented module set
- **Type and priority.** Generated from permission-matrix §3, P1, Phase 1 onward, automated.
- **Steps.** Seed an account in each row of §3; compute entitlements; fetch the representative route for each module column.
- **Expected.** Exactly the documented access per cell.
- **References.** Permission-matrix §3; GP-1. The module set of every row is held in `packages/policy/src/entitlements.test.ts`. The wedding's four rows are also asked over HTTP in `apps/api/test/weddings-entitlements.e2e-spec.ts` (7a, D-344), and what a family does on a closed wedding in `apps/api/test/after-the-wedding.e2e-spec.ts` (6d of Phase 4, D-428).

#### AC-32.2 Downgrade is read-only before removal
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** Expire a subscription; read and attempt writes on saved hotels and enquiries.
- **Expected.** The enquiries read as before; saving, removing and asking again answer 404, as do the hotels themselves; nothing deleted.
- **References.** Flow 12; D-310. Automated in `apps/api/test/renewal-keeps-records.e2e-spec.ts` and `apps/api/test/subscriptions.e2e-spec.ts`.

#### AC-32.3 Payment for one entitlement grants nothing else
- **Type and priority.** Covered by AC-02.1 and AC-02.2.

#### AC-32.4 Entitlement cache invalidates on change
- **Type and priority.** API integration, P1, Phase 1, automated.
- **Steps.** With a cached entitlement, activate a service agreement; fetch within one second.
- **Expected.** New module available immediately; the cache is invalidated on write, not only on expiry.
- **References.** Architecture §6 layer 4.

### AC-33 Offline behaviour on event day (GP-34; T-11; V-4)

#### AC-33.1 Read caches
- **Type and priority.** End to end with offline emulation, P1, Phase 4, automated.
- **Steps.** Open TW-73, TW-74, TW-76 and the arrivals list online; go offline; navigate between them.
- **Expected.** All readable from cache with the "offline since" indicator; no errors. A page nobody opened before is there too.
- **References.** T-11, W-10 (Q1); D-414. Automated in `apps/mobile/src/features/day-phone/day-pages.test.tsx`.

#### AC-33.2 Queued mutations sync in order
- **Type and priority.** End to end with offline emulation, P1, Phase 4, automated.
- **Steps.** Offline: start a cue, end it, report an incident; go online.
- **Expected.** Three queued changes applied in order with their original timestamps; indicator returns to synced.
- **References.** Architecture §4 row 21; D-413. Automated in `apps/mobile/src/features/day-phone/without-signal.test.tsx`, `packages/api-client/src/day-lane.test.ts`, `apps/api/test/phone-changes.e2e-spec.ts` and `phone-changes-once.e2e-spec.ts` (a list that comes twice is done once, D-414); on screen in `apps/mobile/src/features/run-of-show/live-panel.test.tsx` (start, done, five minutes late, skip with a reason, undo last, D-420).

#### AC-33.3 Conflict rules
- **Type and priority.** End to end with offline emulation, P1, Phase 4, automated.
- **Steps.** Offline device marks a cue done while another user online skips it; reconnect.
- **Expected.** The server status stands (skipped), and whoever marked it reads why. What the phone sent is kept in `phone_changes`, and whoever runs the wedding reads it on the wedding's page (who, what, when, what stood by then) until they have seen it; what was sent is then emptied. A phone's clock that can't be right is not believed. A note written about an incident is an addition, so it is never lost to somebody else's.
- **References.** T-11; D-413, D-415. Automated in `apps/api/test/phone-changes.e2e-spec.ts`, `apps/api/test/phone-clashes.e2e-spec.ts` and `apps/mobile/src/features/phone-clashes/clashes-panel.test.tsx`.

#### AC-33.4 A phone keeps only its owner's weddings, near their day
- **Type and priority.** Security, P1, Phase 4, automated.
- **Steps.** Sign in on a phone as a Project Manager on three weddings: one next month, one this week, one that ended four days ago. Open pages of each, its budget too. Look at what the phone keeps. Take the person off the wedding, and open the app again.
- **Expected.** Only this week's wedding is kept, from seven days before it to two days after, and of it only what its day is run by and the role reads: never prices, budgets, approvals, talks or documents. A Super Admin's phone keeps the weddings they are on the team of, not all. A wedding whose team they left goes the next time the phone hears from AMPM, and at the end of its days even without it. A browser and a demo prospect's app keep nothing.
- **References.** Architecture §11; D-412. Automated in `apps/api/test/day-phone.e2e-spec.ts`, `packages/api-client/src/kept-paths.test.ts` and `apps/mobile/src/lib/day-store/day-keeper.test.ts`.

#### AC-33.7 A family's wedding opens without a signal
- **Type and priority.** Security and component, P1, Phase 4, automated.
- **Steps.** Sign in on a phone as one of the two who represent a family, in the week of their wedding. Wait a moment, cut the signal, and close and open the app. Open a function, the files, the guests and what is settled. Try to approve a design and to say that a payment is made.
- **Expected.** The home says that the wedding still opens, with each function and a tick where its programme is on the phone; those pages open, to read. The phone holds only this wedding, from seven days before it to two days after: never the budget, payments, approvals, talks or who is in a household. Approving and saying it's paid can't be pressed, and say that they need a signal. The team's address answers a family 404, and the family's answers the team 404.
- **References.** CP-20; D-417. Automated in `apps/mobile/src/features/day-phone/family-pages.test.tsx`, `packages/api-client/src/kept-own-paths.test.ts` and `apps/api/test/day-phone.e2e-spec.ts`.

### AC-34 Performance and capacity (T-12; A-15; V-5)

#### AC-34.1 Hotel search and detail under load
- **Type and priority.** Performance, P2, Phase 1, automated.
- **Steps.** Run the profile: 100 concurrent users searching and opening hotel detail across 500 hotels for 10 minutes.
- **Expected.** Search p95 under 400 ms; detail p95 under 600 ms; error rate under 0.1 percent.
- **References.** Flow 2; CP-04, CP-05; T-12, V-5 (Q15). Automated in `apps/api/scripts/hotel-load.ts` (`pnpm --filter api load:hotels`), run by hand after a change to the search or to a hotel's page. It refuses any database whose name does not end in `_load`. On 27 December 2026, ten minutes on the developer's computer: 95% of 5,004 searches under 23 ms, 95% of 10,008 hotels under 14 ms, none failed.

#### AC-34.2 RSVP burst
- **Type and priority.** Performance, P1, Phase 3, automated.
- **Steps.** Run the profile: 1,500 guest submissions within one hour, peak 10 per second, with the recalculation job running.
- **Expected.** Submission p95 under 800 ms; no duplicate rows; headcounts consistent within 60 seconds of the last submission.
- **References.** Flow 7; GR-03, GR-06; V-5 (Q15); D-397. Automated in `apps/api/scripts/rsvp-load.ts` (`pnpm --filter api load:rsvp`), run at gate G3 and by hand after a change to the guest pages' limits. As built there is no recalculation job: the numbers are counted at each read, and the RSVP team reads them throughout.

#### AC-34.3 Team workspace mixed load
- **Type and priority.** Performance, P2, Phase 2, automated.
- **Steps.** Run the profile: 100 concurrent staff across dashboards, budgets and guest lists for 40 projects.
- **Expected.** p95 under 400 ms for API calls; dashboards interactive under 3 seconds on a throttled 4G profile.
- **References.** TW-01, TW-32, TW-36, TW-50; T-12, A-15.

#### AC-34.4 Job throughput
- **Type and priority.** Performance, P2, Phase 3, automated.
- **Steps.** Queue 20,000 notifications at once against the provider sandboxes.
- **Expected.** Drained within 20 minutes; no job lost; dead-letter queue empty.
- **References.** Architecture §9; V-2; D-372. The queue is automated in `apps/api/src/jobs/bullmq.throughput.redis.spec.ts`. Resend allows 10 emails a second for the whole account, so guests' messages go at 8 (`GUEST_MESSAGES_PER_SECOND`): the 20 minutes need a raised limit and 17 a second.

#### AC-34.6 A wedding's evening on many phones
- **Type and priority.** Performance and correctness, P1, Phase 4, automated.
- **Steps.** Run the profile: twelve of the crew on one live wedding for a minute, 300 households through four doors, 40 moments of the run of show and what goes wrong; every third phone has no signal for two fifths of it, and sends its first list twice.
- **Expected.** 95% of replies under 400 ms, none refused. Every change is known once and at the time it was pressed, each planned clash is shown, and somebody not on the wedding is told that nothing is there.
- **References.** Flow 9; TW-71 to TW-75; D-413, D-433. Automated in `apps/api/scripts/day-load.ts` (`pnpm --filter api load:day`), run at gate G4 and by hand after a change to how phones send what they kept. It refuses any database whose name does not end in `_load`.

#### AC-34.5 Database growth
- **Type and priority.** Capacity, P3, Phase 5, manual.
- **Steps.** Project storage from the seed multiplied to ten times A-15.
- **Expected.** Partition and index plan holds; storage forecast documented.
- **References.** Architecture §8; A-15 (Q15).

### AC-35 Imports (GP-22; A-9; A-7)

#### AC-35.1 Hotel import
- **Type and priority.** End to end, P1, Phase 1, automated.
- **Steps.**
  1. Download the Hotels, Rooms, Venues and Rates templates.
  2. Validate 50 hotels, then their rooms, venues and rates, importing each preview by its job id. Each file has two invalid rows.
  3. Validate and import the hotels file again, with blank cells in fields staff have since edited.
  4. Validate a rooms file, edit one of its rooms in the team app, then import the preview.
  5. Validate a venues file that leaves out an existing venue and names another with different case and spacing, and import it. Then import the same preview again, and try a preview older than 24 hours.
  6. Validate and import the rates file again unchanged. Then validate a rates file naming a verified card, and one adding an item to a draft card; verify that draft card in the team app, then import the second preview.
- **Expected.**
  - Each preview reports every row (create; update, naming the fields that change; unchanged; or an error naming the row and field) and writes nothing but its job. The report can be downloaded.
  - Import applies the stored preview without the file being sent again, and answers with the same job id, which becomes `applied`.
  - The imports create 48 hotels with their rooms and venues, and draft rate cards with hidden, unverified items.
  - The second hotels import leaves blank-cell fields, status and flags unchanged.
  - A deleted hotel's web address is a row error, and so is a rooms or venues row that names no hotel or a deleted one.
  - Step 4: the edited room's row is refused with "Changed since preview; validate the file again"; the other rows load.
  - Step 5: the venue left out is kept, since an import never deletes. The other venue matches by name and keeps its stored name. The second import of the preview and the expired preview each answer 409 and write nothing. The expired preview's stored rows are cleared, as a daily job clears every preview's once it is past 24 hours.
  - A hotels file whose rows all match but add images previews as unchanged with the images it would register, and can be imported.
  - Step 6: the rates file validated again reports every row it loaded as unchanged (its two invalid rows are still errors) and has nothing to import: Import stays disabled, and an apply writes nothing. The verified card's rows are errors ("Rates are imported only into draft cards…"). The item for the card verified after its preview is refused with "Changed since preview; validate the file again". The import itself shows no item to clients and verifies no card.
  - Every applied row writes an audit event, and each job stores its counts and report.
- **References.** TW-25, D-181 (one template per kind replaced the single template with column mapping on 23 November 2026; Slice 3 imports a preview by its job id); D-178; D-184 (rates into draft cards with hidden items, Slice 4).

#### AC-35.2 Guest import from a family's file
- **Type and priority.** End to end, P1, Phase 3, automated.
- **Principal.** RG (a). The family sends the file and the team brings it in: the list is the RSVP team's (Q7).
- **Steps.** Upload 412 guests in 168 households with functions and dietary columns. Match the columns, look at what the file would add, then add them. Then a file with somebody of the list, and with somebody twice.
- **Expected.** Nothing is on the list before the last step. Households and guests created with `source` import; attendance rows created as no_response for invited functions. Somebody with the mobile, the email, or the name and household of another is flagged and left out unless the team ticks them, and never merged. A cell that cannot be read is named and can be put right there; without that the guest is added without it, and a row without a name is left out. Where a household is blank below one that is not, the file is not added before somebody says whether that person belongs with the row above or comes on their own. The same file is added once, by whoever read it, within 24 hours.
- **References.** TW-58; Q7; D-360, D-396. Automated in `apps/api/test/guest-import.e2e-spec.ts`, `apps/api/src/modules/guests/import/import-blank-households.spec.ts` and the app's `guest-import-screen.test.tsx`.

#### AC-35.3 Guest import by the RSVP team
- **Type and priority.** API integration, P1, Phase 3, automated.
- **Steps.** Same file through TW-58 as RG (a); then as RG (other), as HL (a), and as PM (a).
- **Expected.** Same result for RG (a) and PM (a); RG (other) receives 404 for the project, and so does HL (a), who reads the guests and adds none. Nobody adds a file another person read.
- **References.** TW-58; D-360. Automated in `apps/api/test/guest-import.e2e-spec.ts`.

#### AC-35.4 Import of sensitive columns is refused
- **Type and priority.** Security, P1, Phase 3, automated.
- **Steps.** Include identity numbers and allergies columns in a guest import.
- **Expected.** Identity columns, known by their header or by their numbers, refused with an explanation: they are dropped as the file is read, and are in no answer, no row and no history. Allergies and what helps a guest are accepted only once the team says at the matching step that the column is that; until then its cells are not shown.
- **References.** A-8, P-5; D-360. Automated in `apps/api/test/guest-import.e2e-spec.ts` and `apps/api/src/modules/guests/import/import-identity.spec.ts`.

### AC-36 Finance integrity (A-4; GP-17; GP-18; V-8; V-12)

#### AC-36.1 Client and internal amounts never mix
- **Type and priority.** Schema assertion, P1, Phase 2, automated.
- **Steps.** Fetch every budget, proposal, contract, invoice and payment route, and the budget statement, as CR, PM (a), VC, HT, FA.
- **Expected.** Internal cost, margin, received invoices, vendor contracts, raw quotes and outbound payments appear only for the roles in permission-matrix §4; client totals equal the sum of visible lines, on the page and in the statement.
- **References.** A-4, P-3 (Q4), D-326.

#### AC-36.2 Approved amounts are locked
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Steps.** Once the family has approved a line, correct its amount as PM (a), SA and HT; as FA with a reason. Send an approved amount in an ordinary edit of the line.
- **Expected.** 409 for PM, SA and HT, saying it is locked; the FA correction succeeds with an audit event marked override, with the reason and both amounts. The edit is a 400: no edit of a line carries that field. A planned amount that was the same moves with the correction; one the team has changed since stays. A line made from an accepted hotel proposal is approved at its price from the start, once for each proposal, and is locked the same way.
- **References.** Field-matrix budget_lines.approved_amount; D-322, D-323.

#### AC-36.3 Invoice arithmetic and GST fields (dormant: AMPM does not issue GST invoices from the platform, Q16)
- **Type and priority.** Unit and API integration, P1 if activated, Phase 2, automated (V-12 dropped).
- **Steps.** Issue a client invoice with three lines at different tax rates; issue one with an invalid GSTIN.
- **Expected.** Line totals, tax and total computed with decimal arithmetic to two places; number assigned sequentially per financial year; PDF generated; invalid GSTIN refused.
- **References.** TW-81; field-matrix invoices; A-16 (Q16).

#### AC-36.4 Invoice direction and client visibility (dormant with AC-36.3)
- **Type and priority.** Generated authorisation suite, P1 if activated, Phase 2, automated.
- **Steps.** Create an issued and a received invoice; fetch as CO.
- **Expected.** Only the issued invoice; `client_visible` cannot be true on a received invoice (409).
- **References.** GP-17.

#### AC-36.5 Final accounts totals
- **Type and priority.** Covered by AC-15.4.

#### AC-36.6 Refunds and payment direction
- **Type and priority.** API integration, P1, Phase 2, automated.
- **Steps.** Refund more than the original payment; refund an outbound payment as a client refund; record an outbound vendor payment and fetch as CO.
- **Expected.** 400; 400; the outbound payment is absent from the client response. Giving back part of a milestone's payment leaves the milestone owed again (D-325).
- **References.** Field-matrix payments; GP-17.

---

## 6. Non-functional test plan

| Area | Target (T-12 unless stated) | How measured | When |
|---|---|---|---|
| Availability | 99.5 percent monthly excluding announced maintenance | Synthetic checks every minute from two Indian locations | Continuous from Phase 1 |
| API latency | p95 under 400 ms | k6 profiles in AC-34 | Each phase exit |
| Page performance | Interactive under 3 seconds on throttled 4G | Lighthouse in CI on the AC-16.1 screens | Every merge |
| Accessibility | WCAG 2.1 AA on client and guest portals | axe-core plus manual passes (AC-16) | Phase 1, 3 and 5 |
| Security | No high or critical finding open | Dependency and image scans each pull request; ZAP nightly; penetration test in Phase 5 | As stated |
| Recovery | RPO 15 minutes, RTO 4 hours (T-13) | Restore drill (AC-22) | Phase 5, then quarterly |
| Capacity | Twice A-15 without degradation | AC-34 profiles | Each phase exit |

Load profiles use synthetic data at the volumes in V-5 and run against staging with provider sandboxes; production is never load tested.

---

## 7. Test data and fixtures

One synthetic seed (V-15) shared by every suite, versioned with the code:

| Fixture | Contents |
|---|---|
| Users | One staff user per role plus a second Project Manager not assigned to the sample wedding; client users CO, CA (with and without finance), CV; one demo prospect |
| Plans | Discovery (hotel discovery and assistance), Trial (14 days), Demo, Package (includes discovery) |
| Destinations and hotels | Three destinations; 500 hotels for load tests, of which 12 are curated for functional tests: verified, stale, unverified, inactive, demo-visible, public-showcase, with contacts, rate cards, media at every rights status |
| Accounts | Subscriber-only account with saved hotels and two enquiries at different statuses; engaged account with one project; expired subscriber; suspended account; demo account |
| Sample wedding | Code AMPM-2027-014, four functions, budget lines in every status, vendor options in every status, proposals with superseded versions, designs with pinned comments, menus with headcounts, invitations sent, 168 households and 412 guests with attendance in every status, room blocks and allocations, travel segments and transfers, tasks, incidents, readiness checklists in every state, a closure checklist |
| Vendors | Twelve vendors across categories with availability windows, quotes, contracts, deliverables, one blacklisted |
| Documents and media | Files at each visibility; an identity document for one guest in the restricted store; the antivirus test file; an image with location metadata; one video |
| Configuration | Verification age 30 days, material threshold 10 percent, escalation chain, reminder cadence 7 and 14 days, retention periods set to minutes for retention tests, access window 12 months, identity capture enabled on the sample wedding |

Fixtures are loaded by a single idempotent command; every suite starts from a clean load. No fixture contains real names, numbers, addresses or images.

---

## 8. Automation strategy

```mermaid
flowchart LR
    pm["permission-matrix.md sections 5, 6, 7"] --> gen["Generator: matrix rows to test specs"]
    fm["field-matrix.csv validations"] --> gen2["Zod contracts in packages/core, with their tests"]
    gen --> authz["Generated authorisation and transition suite"]
    gen2 --> valid["Validation: contracts and routes"]
    unit["Unit tests"] --> pr["Pull request gate"]
    authz --> pr
    valid --> pr
    api["API integration tests"] --> pr
    pr --> stage["Deploy to staging"]
    stage --> e2e["End-to-end suite, contract tests, axe, Lighthouse"]
    e2e --> exit["Phase exit pack: load, security, restore drill where due"]
    exit --> rel["Tagged release to production"]
```

- **The authorisation suite is generated** from the permission matrix and keeps the documents and the code honest: a change to the matrix without a matching code change fails the build, and a code change that widens access without a matrix change fails too (V-16). **The field rules are not generated:** they are Zod contracts in `packages/core`, with tests beside them, and every request is read through one.
- **Every acceptance criterion maps to automated tests** except the operational drills (AC-22, AC-27.4), the manual accessibility pass (AC-16.3) and the capacity projection (AC-34.5).
- **Flows are the end-to-end scripts.** Each flow in user-flows.md becomes one Playwright journey; the tests above are its assertions. Flows 9, 10 and 12 are walked as one wedding, by everybody who works on it and its family, from the first check to the archived record, in `apps/api/test/whole-wedding.e2e-spec.ts` (D-432).
- **Two sample weddings** come with `pnpm --filter api db:seed`: Rhea and Aarav's, being planned, and its closed sister, Naina and Kabir's, held 41 days before the seed ran, with everything a finished wedding keeps. `apps/api/test/sample-closed-wedding.e2e-spec.ts` holds that its money adds up, that nothing on it can be changed and that its family reads nothing internal (D-432).
- **Release gating** follows architecture §12: pull request gate, automatic staging deploy, full pack before a tagged release, and no production deploy while any wedding is live (T-14). `deploy/wedding-freeze.test.sh` proves the refusal, the urgent fix that is written down and the way back that is never refused; `metrics.e2e-spec.ts` proves that a demo's wedding does not count (D-431).

---

## 9. Coverage summary and open questions

| Measure | Value |
|---|---|
| Acceptance criteria | 38 (15 from SPEC §12, 23 derived, two of them from AMPM's decisions of 25 October 2026) |
| Test cases | 228 identifiers, of which 11 are cross-references to tests under another criterion and 3 are dormant |
| To be automated | All but four (AC-16.3, AC-22.1, AC-22.2, AC-27.4) and the AC-34.5 projection. A case says in its references which test holds it, or the test's own title has the case's number |
| Phase 1 exit pack | 15 criteria |
| Dormant tests awaiting a decision | AC-10.11 to AC-10.13 (open wedding link, V-9); AC-36.3 and AC-36.4 if invoices are not issued from the platform (V-12); AC-33 if offline is dropped (V-4) |

Open questions for the test review, each with its default:

1. **Gateway and messaging sandboxes** (V-1, V-2, Q2, Q11): which providers, so the contract tests target the right sandboxes.
2. **Open link or household tokens for RSVP** (V-9, Q7): decides whether AC-10.11 to AC-10.13 activate.
3. **Invoices from the platform** (V-12, Q16): decides AC-36.3 and AC-36.4.
4. **Offline on event day** (V-4, Q1): decides AC-33.
5. **Load profile volumes** (V-5, Q15): the AC-34 profiles scale with AMPM's numbers.
6. **Retention periods** (V-6, Q17): the thresholds in AC-15.8 and AC-27.
7. **Restore targets** (V-13, Q14): the thresholds in AC-22.1.
8. **Who signs the phase exit** (SPEC §11): the packs in §3 assume AMPM acceptance on staging before each tagged release.
