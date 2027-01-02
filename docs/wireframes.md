# AMPM Platform — Wireframe Specifications

**Status:** DRAFT v0.2, 25 October 2026. AMPM's decisions of 25 October applied where they change a screen (§0a) and stamped on every assumption in §0. BIZ §6 requires that "the exact screen structure should be reviewed and approved by AMPM before development begins"; this document is the proposal for that review.
**Companions:** [requirements-audit.md](requirements-audit.md) (Q numbers), [data-model.md](data-model.md) (tables, A-1 to A-30), [permission-matrix.md](permission-matrix.md) (role codes, visibility classes, P-1 to P-11), [field-matrix.md](field-matrix.md) (field-level rules), [user-flows.md](user-flows.md) (flows that connect the screens, U-1 to U-12), [architecture.md](architecture.md) (T-1 to T-14).
**Source of truth being extended:** SPEC §14 ("screen-by-screen wireframes for website, client portal, AMPM workspace and guest RSVP portal"), SPEC §2 (screen map and user flows), BIZ §6 (main screens required), BIZ §8 item 3 ("simple wireframes showing the proposed screens"), and the two Level-1 flowcharts, reconciled per the audit's §9.

This is a wireframe *specification*: for every screen it fixes purpose, audience, layout regions, content, actions, states and rules, and sketches the key screens in low fidelity. Visual design (colour, type, spacing, imagery) is explicitly outside it; SPEC's purpose statement leaves "final visual design" to AMPM.

---

## 0. Assumptions register

| ID | Audit ref | Assumption adopted in this draft | If AMPM decides otherwise |
|---|---|---|---|
| W-1 | CF-2, Q10 | The client portal has five navigation entries: Home, Hotels, My Wedding, Approvals, More. A subscriber-only account sees My Wedding and Approvals as locked entries with a one-line explanation; an engaged account sees them live. The client-portal flowchart's four tabs omitted Hotels, the Phase 1 product. **AMPM (2026-10-25): Partly decided. Hotels entry confirmed; vendor selection stays locked until appointment; the home page gains help and live chat; the initial structure is acceptable for the first release.** | Hiding the locked entries entirely is a one-line change; dropping Hotels is not possible while hotel discovery is the subscription product. |
| W-2 | CF-3, AM-6 | The team workspace uses a left rail with the nine areas of SPEC §2.4 on desktop and tablet, and the team flowchart's five bottom tabs (Home, Clients, Weddings, Tasks, More) on mobile, with Hotels, Guests, Vendors, Finance and Settings under More. The flowchart's "Database" is the Hotels area. A rail entry appears only if the user's roles grant any permission in that area. **AMPM (2026-10-25): Confirmed. Department managers on phones see only their own sections.** | A different grouping changes labels and order only. |
| W-3 | Q1, A-1, T-12 | Responsive web: three layouts at 1200 px and above (rail, content, optional side panel), 768 to 1199 px (collapsible rail, single content column), below 768 px (bottom tabs, stacked cards, full-width sheets). Touch targets 44 px minimum. WCAG 2.1 AA for the client and guest portals, AA intent for the team workspace. **AMPM (2026-10-26): Changed. Native apps for client and team with phone and tablet layouts; the client portals also in the browser; responsive web for the public site.** | Native apps would reuse the mobile layouts as their information architecture. |
| W-4 | Q12, A-12 | Public pages are rendered statically from the content tables; editors change copy and showcase items in TW-97, not in code. **AMPM (2026-10-25): Dropped. No website editor.** | A headless CMS changes the editor, not the pages. |
| W-5 | Q4, P-3 | Finance regions render only when the principal's response model contains the fields. A Viewer without `can_view_finance` sees no budget region and no placeholder for it. **AMPM (2026-10-25): Changed. No finance flag; the two representatives have equal rights; what finance the portal shows is to be confirmed.** | None structural. |
| W-6 | Q7, A-7, T-8 | The guest portal is a mobile-first single-column wizard with no sign-in, a language switch, and a consent notice on the first step. It never shows other households or counts. **AMPM (2026-10-25): Partly decided. Per-side links with self-identification; no editing after submission; wizard otherwise stands.** | A single open wedding link would add a "find your invitation" step before GR-02. |
| W-7 | Q13, A-13, U-9 | Sign-in screens follow A-13: email and password, authenticator code for staff, optional phone OTP for clients, invitation and reset links. There is no registration screen anywhere. **AMPM (2026-10-25): Changed. OTP sign-in screens for prospects and clients.** | Phone-OTP-only changes AUTH-01 only. |
| W-8 | Q20, A-20, U-12 | The client-portal flowchart's "Messages, questions" is delivered as Requests (CP-36, CP-37): typed requests with a threaded conversation, not chat. **AMPM (2026-10-25): Changed. Live chat screen added; tracked requests stay.** | Real-time chat would add a conversation screen. |
| W-9 | Q8, A-8, P-5 | Identity-document upload appears in GR-05 only when the project enables identity capture; staff see a masked reference and an audited "view document" action only with the explicit grant. **AMPM (2026-10-25): Partly decided. No automatic deletion; retention per policy.** | None structural. |
| W-10 | GP-34, T-11 | TW-73 (run-of-show live view), TW-74 (readiness) and TW-76 (event-day console) are offline-capable in Phase 4 and show a sync indicator. **AMPM (2026-10-25): Changed. Offline screens at launch and extended to tasks, department information and arrival lists.** | Without offline support the indicator is removed. |
| W-11 | Q15, A-15 | List screens paginate at 50 rows with server-side filters and sorting; guest and vendor lists have bulk actions (SPEC §10). **AMPM (2026-10-25): Not addressed, stands. Not addressed; stands.** | Page size is configuration. |
| W-12 | CF-8 | Flowchart vocabulary mapped: "Questionnaire" and "Consultation" are lead activity types on TW-11; "Countdown" appears on CP-20 only when the project has dates; "Feedback" is CP-40; "Archive" is the closed state CP-41 and TW-45; "Schedule, calendar" is TW-02. **AMPM (2026-10-25): Not addressed, stands. Not addressed; stands.** | None. |
| W-13 | Q17, A-17 | Consent copy on PUB-06 and GR-01 and the privacy notice (PUB-08) are configurable text approved by AMPM. **AMPM (2026-10-25): Confirmed. AMPM decides the wording.** | None. |
| W-14 | Q4 | Booking-milestone amounts on CP-09 are shown only where the client pays the hotel directly, mirroring the data model's note on `booking_milestones.amount`. **AMPM (2026-10-25): Still open. Not addressed.** | Hide or show all. |
| W-15 | Q2, Q3, U-2 | Plan selection and payment happen on CP-11 after activation; PUB-07 explains plans and collects a request only. **AMPM (2026-10-25): Confirmed. Purchase after activation, with the basic wedding details form first.** | Anonymous checkout contradicts WHY §4 and is not specified. |

---

## 0a. Changes from AMPM's decisions (25 October 2026)

| Decision | Screens affected |
|---|---|
| Q1 native iOS and Android apps | Every CP and TW screen is an app screen; the layouts and regions stand (W-3 changed). The public website and the guest pages stay on the web. Offline indicators extend to TW-70 tasks and the TW-56 arrival lists as well as TW-73, TW-74 and TW-76. |
| Q13 mobile number and OTP for prospects and clients | New AUTH-06 below. AUTH-01 (email, password, authenticator code) is for staff only; AUTH-02 activation ends in OTP sign-in; AUTH-03 password reset applies to staff only. |
| Q3 demo after OTP, up to three locations, one or two hotels each, indicative prices, street view, optional Zoom call | DM-01 gains the location and hotel limits from configuration, a street view panel on CP-05 in demo state, a "Request a Zoom call" action that creates a lead activity, and an expiry date. Prices show as indicative ranges, not masked. |
| Q2 basic wedding details before payment, card or UPI only | CP-11 gains a first step, "Your wedding": couple's names, contact, tentative dates, preferred locations; the bank-transfer path is removed from the client side. |
| Q5 two family representatives with equal rights | CP-21 shows the two representatives with their side; the "request access for a family member" action is removed; CP-35 approvals may be made by either representative; no finance flag on CP-20 or CP-24 (contents to confirm, Q4). |
| Q7 representatives see summaries, cannot edit the list; guests cannot edit after submission | CP-31, CP-32 and CP-33 become read-only summaries with an "Ask the RSVP team" action; add, import and edit are removed from the client side (import stays on TW-58). GR-01 becomes the side link with household identification; GR-02 no longer adds members unless the household has an allowance; GR-07 loses "Update your response" and gains "Request a correction" (GR-09, type correction). |
| Q20 live chat | New CP-42 and TW-98 below; the client home (CP-01 and CP-20) gains a chat entry. |
| Q4 milestone payments not online in the first release; client-facing finance to confirm | CP-25 loses "Pay online" and shows bank-transfer instructions; CP-24 marked "contents to confirm". |
| Q12 no website editing | TW-97 is dropped. |
| Q10 only Eva's authorised personnel approve exceptions | TW-74 and TW-45: "Authorise exception" is a Super Admin action; the Project Manager sees "Request exception". |
| Q9 indicative ranges, package ranges, menu grid, street view; availability from the selection | CP-05 Rates tab shows ranges with the verified date and a package range; a Menus tab shows the food grid; a street view panel on Overview; CP-06 is titled "My selection" and offers "Check availability" per hotel, which creates an enquiry. |
| Q8, Q17 no automatic deletion | TW-51 identity panel shows "retained until AMPM approves deletion"; TW-95 gains a "Retention proposals" tab where the Super Admin approves deletions proposed by the retention job. |
| Q23 three months, archive on approval | CP-41 names three months; TW-45 gains "Archive" as a Super Admin approval after the window. |

### AUTH-06 One-time code sign-in (prospects and clients)
**Purpose.** Sign in with a mobile number, or an email, and a one-time code, as AMPM decided for prospects, demo users and clients (Q13, D-442).
**Who.** DP, CR. **Entry.** App launch, invitation link, demo authorisation. **Template.** T3 single form.
**Regions.** Mobile number with its country's code (default +91, every country in a list), or "Use my email instead"; Send code; six-digit code entry with resend after a countdown; "Remember this device"; consent to the privacy notice on first sign-in; "Need help? Contact AMPM" (AUTH-04).
**Fields.** `users.phone`, `auth_tokens` purpose otp (10-minute expiry, single use), `users.user_type` demo or client.
**Actions.** Send code; verify; resend (rate limited).
**States.** Number not known to AMPM: a neutral message that AMPM will be in touch, and a lead activity if the number matches a lead; wrong code; expired code; too many attempts (lockout with contact route).
**Rules.** No registration: a number that AMPM has not invited or authorised for a demo never gets in. One code goes to the mobile, by WhatsApp or by SMS to an Indian number while WhatsApp can't carry it, and to the email on file (D-442).
**Phase and references.** 1 · P-6 changed, T-6 changed (Q13).

### CP-42 Live chat
**Purpose.** Immediate help from AMPM, distinct from tracked requests (Q20).
**Who.** CR; DP (routed to Sales). **Entry.** Chat entry on CP-01 and CP-20; "Need help" on any screen. **Template.** T7 conversation.
**Regions.** Conversation list (subject, status, last message, unread count); thread (messages, attachments, read receipts, typing indicator); composer; "Turn this into a request" on any message (creates a `client_requests` row and links it); "Close conversation".
**Fields.** `conversations`, `messages`, `documents` for attachments.
**Actions.** Send; attach a document with client visibility; turn into a request; close.
**States.** No staff online: the composer says replies come by the preferred channel and shows the expected time; closed conversation reopens with a new message.
**Rules.** A conversation never carries an approval or a budget figure; anything formal becomes a request. Conversations are scoped to the account and, where one exists, the wedding; another account's conversation is not found.
**Phase and references.** 1 · A-20 changed, data-model §18a (Q20).

### TW-98 Chat console
**Purpose.** Staff side of live chat (Q20).
**Who.** SA, SM, HT, PM (a), RG (a), HL (a); CD, VC and FA read. **Entry.** Home dashboard "Open conversations" card; notification. **Template.** T1 list with a T7 thread panel.
**Regions.** Queue (account, wedding, subject, waiting time, assignee, status); thread; composer with canned replies; assign; "Make it a request" (one of the client's messages, which wedding where they have more than one, its kind and what it is about; D-321); close; the client's recent requests and enquiries in the side panel for context.
**Fields.** `conversations`, `messages`, `client_requests`.
**Actions.** Reply; assign; convert; close.
**States.** Unassigned conversation older than the configured minutes is highlighted and notified to the department lead.
**Rules.** Internal notes about a conversation go in `comments` with `is_internal`, never in the thread.
**Phase and references.** 1 · (Q20).

## 1. Conventions

### Screen identifiers

| Prefix | Experience | Phase |
|---|---|---|
| PUB | Public website | 1 |
| AUTH | Sign-in, activation, recovery (shared by clients, staff and demo) | 1 |
| DM | Demo mode | 1 |
| CP | Client portal: CP-01 to CP-11 hotel discovery (Phase 1), CP-20 to CP-41 engaged wedding (Phases 2 to 4) | 1 to 4 |
| TW | Team workspace, numbered by area: 0x Home, 1x Leads and Clients, 2x Hotels, 3x Weddings, 5x Guests, 6x Vendors, 7x Tasks and Operations, 8x Finance and Reports, 9x Settings | 1 to 4 |
| GR | Guest RSVP portal (GR, not GP, to avoid clashing with the audit's gap identifiers) | 3 |

### What every screen specification contains

**Purpose**, **Who** (role codes from permission-matrix §2), **Entry** (how the user arrives), **Template** (from §3), **Regions** (layout), **Fields** (tables and fields from the data model and field matrix), **Actions** (with the permission that enables each), **States** (empty, loading, error, forbidden, and screen-specific states), **Rules** (what must never appear), **Phase and references** (assumptions and Q numbers).

### Rules that apply to every screen

- **Forbidden equals absent.** A record the principal cannot see renders as "not found", never as "no permission" (architecture §6). Finance, restricted and sensitive regions are omitted, not greyed out (W-5).
- **Status chips** use the status lists in permission-matrix §7 and the configurable labels in `configurations`. Every chip has a text label, never colour alone.
- **Freshness label** on any hotel commercial value: "Verified on <date> by AMPM", "Stale, last checked <date>", or "Rates on request" (SPEC §8, §12). Stale and unverified values never use the word "confirmed".
- **Money** renders with the currency and two decimals; internal cost and margin appear only on screens that list the FA, SA, PM (a), VC or HT reader for that field (permission-matrix §4), always in a visually distinct "Internal" column or panel.
- **Versions** render as a vertical timeline; the shared and approved versions are read-only; "New version" is the only edit path after sharing (SPEC §12).
- **Approval panel** (shared component): record name and version, requester, required decisions, decisions so far, Approve, Request revision, Reject, each requiring a comment where the field matrix says so; an "Recorded on behalf" badge when applicable (P-9).
- **Comment thread** (shared component): chronological, with an "Internal" toggle for staff that defaults on for staff-to-staff threads; internal comments carry an "Internal" badge and never render for clients.
- **File card**: title, type, version, uploaded by, visibility badge (Internal, Client, Guest, Public); download produces a 15-minute signed link (architecture §6).
- **Loading, empty, error.** Lists show skeleton rows; empty states explain what creates the first row and offer the primary action if permitted; errors keep user input and name the field (SPEC §10 "clear errors, duplicate-submission prevention and safe form recovery"). Every form guards against double submission and recovers a draft after a refresh.
- **Audit visibility.** Record screens for staff show "Last changed by <name> on <date>" and, for SA and PM (a), a History link to the audit log (TW-96) filtered to that record.
- **Responsive behaviour** follows W-3: the same screen specification applies at every width; regions stack in the order listed, side panels move below the content, tables become cards below 768 px, and bottom tabs replace the rail.
- **Time.** All times are shown in the project's time zone with the zone named once per screen.

### Low-fidelity sketches

Sketches are text boxes in fixed-width blocks. They fix the arrangement of regions and the primary action, not sizes, colours or copy. A region in square brackets is a control; a region in angle brackets is a component defined above.

---

## 2. Information architecture and navigation

### Public website

Top navigation: Home, How it works, Destinations, Services, About, Contact. Persistent call to action: "Request a demo". Footer: privacy notice, terms, contact, Instagram. No sign-in link in the main navigation; a small "Client sign-in" link sits in the footer and header utility area so the website does not read as an app (WHY §1).

### Client portal (W-1)

| Entry | Subscriber-only account | Engaged account (project member) | Closed project (within access window) |
|---|---|---|---|
| Home | CP-01 subscriber home | CP-20 wedding dashboard (CP-01 reachable under Hotels) | CP-20 read-only with banner (CP-41) |
| Hotels | CP-02 to CP-10 | Same; full search only with an active subscription or package (permission-matrix §3) | Read-only |
| My Wedding | Locked entry with explanation | CP-21 to CP-34 | Read-only |
| Approvals | Locked entry | CP-35 | Read-only history |
| More | CP-11 subscription, CP-36 requests, CP-38 documents, CP-39 notifications, profile, sign out | Same plus CP-40 feedback after closure | Same, requests limited to support |

```mermaid
flowchart LR
    s1["Subscriber only: Home = hotel discovery"] -->|service agreement accepted, project created| s2["Engaged: Home = wedding dashboard"]
    s2 -->|project closed| s3["Closed: read-only until client_access_until"]
    s3 -->|window ends| s4["Archived: no projects visible, contact route"]
    s1 -->|subscription expires| s5["Expired subscriber: saved hotel names only"]
    s5 -->|renews| s1
    s2 -->|subscription expires| s2
```

### Team workspace (W-2)

Desktop and tablet left rail, in SPEC §2.4 order: Home · Leads and Clients · Hotels · Weddings · Guests · Vendors · Tasks and Operations · Finance and Reports · Settings. A global search box (hotels, clients, projects, vendors, guests within assigned projects) and a notifications bell sit in the header. A project switcher appears in the header whenever the user is inside a wedding.

Mobile bottom tabs: Home · Clients · Weddings · Tasks · More (Hotels, Guests, Vendors, Finance, Settings).

### Guest portal (W-6)

No navigation. A seven-step wizard with a progress indicator (GR-01 to GR-07) and two utility links on every step: "Need help?" (GR-09) and the privacy notice.

### Demo mode

Demo users enter the client portal with a persistent "Demo" banner naming the expiry date and a "Talk to AMPM" action (DM-01). Navigation is W-1 with My Wedding pointing at the sample project.

---

## 3. Shared templates

| Template | Layout | Used by |
|---|---|---|
| T1 List and filter | Header with title, count and primary action; filter bar (saved filters, status chips, search); data table or card grid; pagination at 50 (W-11); bulk-action bar when rows are selected; side panel preview on desktop | Pipelines, hotel lists, guests, vendors, tasks, documents, reports |
| T2 Record detail with tabs | Header (name, status chip, key facts, primary actions, overflow menu); tab strip; tab content; right side panel for timeline, comments or related records on desktop (stacks below on mobile) | Lead, account, hotel, project, function, vendor, enquiry, family group |
| T3 Form or wizard | Single column, grouped sections, inline validation, sticky footer with Save or Next and Cancel; wizards show a step indicator; drafts autosave | Enquiry form, assistance request, project creation, imports, guest portal |
| T4 Board | Columns per status with cards; drag to transition only where the transition table allows; list toggle | Lead pipeline, tasks, vendor options, attendance board |
| T5 Approval detail | Record header with version timeline on the left; preview or line items centre; approval panel and comment thread on the right | Proposals, designs, menus, invitations, budget approvals |
| T6 Dashboard | Grid of cards: counters with links, lists of the next things to do, alerts; cards appear only when the role has the underlying permission | Team home, project dashboard, client dashboard |
| T7 Thread and timeline | Chronological events and comments with filters (all, internal, client-visible); composer at the bottom | Enquiry detail, request detail, incident |
| T8 Live console | Full-width, high-contrast, large touch targets, current-time indicator, sync status; minimal chrome | Run-of-show live view, event-day console, readiness board |

---

## 4. Public website screens

### PUB-01 Home
**Purpose.** Position AMPM, show the three service stages, convert visitors to enquiries or demo requests (SPEC §2.1).
**Who.** Anyone.
**Entry.** Direct, search, Instagram.
**Template.** Static page from `cms_pages` slug `home` (W-4).
**Regions.** Hero with positioning statement and two calls to action (Request a demo, Explore destinations); "How it works" strip with the three stages (discovery, hotel assistance, full management) each linking to PUB-02; selected work carousel from published `cms_showcase_items`; destinations grid from `destinations` with `public_visible`; testimonials (feedback rows with `consent_to_publish`, names withheld by default); enquiry call to action; footer.
**Fields.** `cms_pages.sections_json`, `cms_showcase_items`, `destinations` public fields, `media_assets` with `visibility = public`.
**Actions.** Request a demo (PUB-06 with demo preselected); Explore destinations (PUB-04); Client sign-in (AUTH-01).
**States.** No showcase items published: the carousel is omitted. No published destinations: the grid is omitted.
**Rules.** No hotel names, prices or private data (BIZ §2.A); only media with public rights (GP-20).
**Phase and references.** 1 · W-4, A-12 (Q12).

```text
+----------------------------------------------------------------------+
| AMPM   How it works  Destinations  Services  About  Contact  [Demo]  |
+----------------------------------------------------------------------+
|                                                                      |
|   Weddings, planned end to end.                 [Request a demo]     |
|   <positioning statement>                       [Explore destinations]|
|                                                                      |
+----------------------------------------------------------------------+
|  1 Discover hotels   |  2 Hotel assistance   |  3 Complete management |
|  <short copy>        |  <short copy>         |  <short copy>          |
+----------------------------------------------------------------------+
|  Selected work   < [showcase] [showcase] [showcase] >                 |
+----------------------------------------------------------------------+
|  Destinations  [Jaipur] [Udaipur] [Goa] [Jodhpur] ...                 |
+----------------------------------------------------------------------+
|  Footer: Privacy . Terms . Contact . Instagram . Client sign-in       |
+----------------------------------------------------------------------+
```

### PUB-02 How it works
**Purpose.** Explain hotel discovery, optional consultancy and complete management as separate stages (SPEC §2.1, the "critical rule").
**Who.** Anyone. **Entry.** Navigation, PUB-01 strip. **Template.** Static page.
**Regions.** Three numbered sections, each: what you get, what it costs (copy only, "see plans" linking to PUB-07), what AMPM does; a comparison table of the three stages; call to action.
**Fields.** `cms_pages` slug `how_it_works`.
**Actions.** See plans (PUB-07); Request a demo (PUB-06).
**States.** None beyond static.
**Rules.** No prices in code; fee copy comes from the CMS and is approved by AMPM (BIZ rule 8).
**Phase and references.** 1 · W-4.

### PUB-03 Services
**Purpose.** List hotel assistance, design, vendor coordination and full management (SPEC §2.1 Services).
**Who.** Anyone. **Template.** Static page.
**Regions.** One section per service with inclusions; "Which service is right for me" link to PUB-02; enquiry call to action.
**Fields.** `cms_pages` slug `services`; `service_types` names may be listed from configuration.
**Actions.** Enquire about a service (PUB-06 with the service preselected).
**Phase and references.** 1.

### PUB-04 Destinations and selected work
**Purpose.** Build confidence with approved public examples without exposing the private database (SPEC §2.1).
**Who.** Anyone. **Template.** T1 card grid (public variant, no filters beyond destination).
**Regions.** Destination cards (name, region, hero image, count of weddings hosted as copy); clicking opens a destination page with the showcase items tagged to it and the hotels flagged `public_showcase` shown as name and hero image only.
**Fields.** `destinations` with `public_visible`; `cms_showcase_items` published; `hotels` with `public_showcase`: name, destination, hero media only (permission-matrix §4 PUBLIC).
**Actions.** Explore this destination with AMPM (PUB-06 with destination preselected).
**States.** Destination without showcase items shows its description only.
**Rules.** No rates, rooms, venues, contacts or verification data; no hotel detail page on the public site.
**Phase and references.** 1 · GP-20.

### PUB-05 About
**Purpose.** Who AMPM is (BIZ §6 "About"). **Template.** Static page. **Fields.** `cms_pages` slug `about`. **Phase.** 1.

### PUB-06 Contact, enquiry and demo request
**Purpose.** Capture a lead with source, consent and context (SPEC §2.1 enquiry form, BIZ §6 "Contact and Request a Demo").
**Who.** Anyone. **Entry.** Every call to action; navigation Contact. **Template.** T3 form.
**Regions.** Intro copy; form; consent notice (W-13); submit; alternative contact details (phone, WhatsApp link, Instagram).
**Fields.** `leads`: name, email, phone, contact_preference, tentative_date_from and tentative_date_to (optional), destination_id or destination_text (optional), guest_estimate (optional), requirements, requested_demo (checkbox, preselected from the demo call to action), consent_marketing (checkbox, unchecked by default), source_id (hidden: website, plus campaign parameters if present).
**Actions.** Submit (creates the lead with status new, owner unassigned, notifies Sales); with the demo ticked, a second step asks for the code sent to the mobile and the email, and the right one opens the demo and goes there by itself (D-442); bot check (low-friction, vendor per architecture §11).
**States.** Validation errors inline; duplicate email or phone is accepted and flagged to Sales for merging, never refused to the visitor; submitted → PUB-09.
**Rules.** The email is required and the mobile may be left out (AC-01.3); the mobile may be from any country. No client account is created here (WHY §4); a demo is.
**Phase and references.** 1 · W-13 (Q17), A-12.

```text
+----------------------------------------------------------------------+
|  Tell us about your wedding                                           |
|                                                                       |
|  Name*            [__________________________]                        |
|  Email*           [__________________________]                        |
|  Phone            [+91 ______________________]                        |
|  Preferred contact ( ) Phone ( ) WhatsApp ( ) Email                   |
|  Tentative dates  [dd/mm/yyyy] to [dd/mm/yyyy]   (optional)           |
|  Destination      [Select or type ___________]   (optional)           |
|  Guests (approx.) [____]                         (optional)           |
|  Tell us more     [                                               ]   |
|                                                                       |
|  [x] I would like a demo of the AMPM platform                         |
|  [ ] AMPM may contact me about services and offers   <consent text>   |
|  By submitting you agree to the privacy notice (link)                 |
|                                                [Send enquiry]         |
+----------------------------------------------------------------------+
```

### PUB-07 Demo and subscription
**Purpose.** Explain demo access, plan inclusions, fee, term and terms; collect a request (SPEC §2.1 "Demo / subscription"). Purchase itself happens in CP-11 after AMPM activates the account (W-15, U-2).
**Who.** Anyone. **Template.** Static page with plan cards.
**Regions.** "How access works" (request → AMPM activates → choose plan → pay); plan cards from active `plans` (name, inclusions from `plan_modules`, price, term, terms version link); demo card (what a demo includes, duration); request button; FAQ (cancellation and refund copy from CMS, Q3).
**Fields.** `plans` with `status = active` (PUBLIC per permission-matrix §4); `cms_pages` slug `subscription`.
**Actions.** Request access (PUB-06 with requested_demo or plan interest noted); Client sign-in.
**States.** No active plans: cards replaced by "Plans on request" copy.
**Rules.** Prices come from `plans`, never from code (SPEC §10). No checkout on this page (W-15).
**Phase and references.** 1 · A-3, U-2 (Q2, Q3).

### PUB-08 Privacy notice and terms
**Purpose.** Legal pages (SPEC §10 "privacy notice approved by AMPM"; GP-40).
**Template.** Static page. **Fields.** `cms_pages` slugs `privacy`, `terms`. **Rules.** Versioned; the version shown at consent time is recorded on `leads.consent_at` and guest consent. **Phase.** 1 · W-13 (Q17).

### PUB-09 Enquiry submitted
**Purpose.** Confirm receipt and set expectations. **Regions.** Thank-you copy, what happens next (AMPM contacts you within <configurable> hours), contact details, link back. **Rules.** Shows no data the visitor entered beyond their first name. **Phase.** 1.

---

## 5. Authentication screens (shared)

### AUTH-01 Sign in
**Purpose.** Authenticate staff, clients and demo users (A-13).
**Who.** Any user with an account. **Entry.** Portal and workspace URLs; "Client sign-in" link. **Template.** T3 single form, centred.
**Regions.** Email, password, Sign in; "Forgot password"; "Need access? Contact AMPM" (the flowchart's access-help branch, AUTH-04); after credentials: second step for the authenticator code (staff) or phone OTP (clients with OTP enabled); "Remember this device" for clients only.
**Fields.** `users.email`, password; `auth_tokens` for OTP.
**Actions.** Sign in; resend OTP (rate limited); contact AMPM.
**States.** Invalid credentials (generic message, no hint which part failed); locked after repeated failures (message with contact route); disabled account (contact route); demo expired (message with Sales contact); MFA not enrolled (staff → AUTH-05).
**Rules.** No registration link. No indication whether an email exists.
**Phase and references.** 1 · W-7, U-9 (Q13).

### AUTH-02 Account activation
**Purpose.** Turn an invitation into an active login (SPEC §2.2 "account activation").
**Who.** Invited client users, staff, demo prospects. **Entry.** Invitation link from flow 1 or 3. **Template.** T3 wizard.
**Regions.** Welcome naming the inviter and the account or project; set password (strength meter); phone number and OTP preference (clients); accept the privacy notice and terms (version recorded); done → AUTH-01 or straight into the portal.
**Fields.** `users.password_hash`, `users.phone`, `auth_tokens` purpose invite (7-day expiry).
**States.** Expired invitation (request a new one, notifies the inviter); already activated (go to sign-in).
**Rules.** Invitation tokens are single use.
**Phase and references.** 1 · W-7.

### AUTH-03 Password reset
**Purpose.** Self-service recovery. **Regions.** Request form (email) with a neutral confirmation regardless of whether the email exists; reset form from the emailed link (1-hour token); success. **Fields.** `auth_tokens` purpose password_reset. **Rules.** Resets revoke other sessions. **Phase.** 1.

### AUTH-04 Access help
**Purpose.** The flowchart's "Contact AMPM for access help". **Regions.** Short copy, AMPM phone and email, a minimal form (name, email, message) that creates a Sales task. **Rules.** Creates no account and reveals nothing about existing accounts. **Phase.** 1.

### AUTH-05 Authenticator enrolment (staff)
**Purpose.** Mandatory second factor for staff before first use (A-13). **Regions.** QR code and manual key, verification code entry, recovery codes shown once with a confirmation checkbox. **Rules.** Cannot be skipped; recovery codes are hashed. **Phase.** 1 · W-7.

---

## 6. Demo mode

### DM-01 Demo banner and landing
**Purpose.** Let an approved prospect explore with sample data and limited permissions (WHY stage 2, P-7).
**Who.** DP. **Entry.** Activation of a demo invitation (flow 1).
**Regions.** Persistent banner on every portal screen: "Demo account, expires on <date>, [Talk to AMPM]"; landing card explaining what is included (hotel discovery on a curated set of hotels, a sample wedding to explore, saving hotels) and what is not (real rates, real projects); then CP-01.
**Fields.** `client_accounts.is_demo`, `subscriptions.trial_ends_at`, `plans.is_demo`.
**Actions.** Talk to AMPM (creates a lead activity of type demo with the prospect's note, notifies the lead owner).
**States.** Expired: AUTH-01 refuses with a Sales contact.
**Rules.** Rate items render as "Available on subscription" (A-28). Any enquiry or request becomes a lead activity, not an enquiry (P-7). Nothing created by a demo user is visible to anyone but Sales. Demo data resets on schedule; the banner says so.
**Phase and references.** 1 · A-28, U-1, P-7 (Q3, Q10).

---

## 7. Client portal: hotel discovery (Phase 1)

### CP-01 Subscriber home
**Purpose.** The entry point for a subscriber: search, recent searches, saved hotels and enquiry status (SPEC §2.2 "Subscriber home").
**Who.** CO, CA, CV with the hotel-discovery entitlement; DP with the demo banner.
**Entry.** Sign-in for subscriber-only accounts; Hotels entry for engaged accounts.
**Template.** T6.
**Regions.** Search bar (destination or hotel name) with destination chips; recent searches; saved hotels (count and the four most recent cards, link to CP-06); enquiries in progress (status chips, link to CP-08); subscription card (plan, status, renewal date, expiring banner when applicable); "Planning your wedding with AMPM" card explaining the locked My Wedding and Approvals entries (W-1).
**Fields.** `saved_hotels`, `hotel_enquiries.status`, `subscriptions`, `plans`.
**Actions.** Search (CP-04); Browse destinations (CP-02); open saved hotel (CP-05); open enquiry (CP-09); Manage subscription (CP-11); Ask AMPM (CP-36 question type, available to subscribers too).
**States.** First visit: guided start with three steps (choose a destination, save hotels, request assistance). Expired or suspended: saved hotel names only, no cards, a renew prompt (permission-matrix §3). Demo: banner, curated hotels only.
**Rules.** Never shows counts about other clients or any internal field.
**Phase and references.** 1 · W-1, A-3, U-2 (Q3, Q10).

```text
+----------------------------------------------------------------------+
| AMPM  [Home] [Hotels] [My Wedding (locked)] [Approvals (locked)] [More] |
+----------------------------------------------------------------------+
|  Find your wedding hotel                                              |
|  [ Destination or hotel name __________________________ ] [Search]    |
|  Jaipur  Udaipur  Goa  Jodhpur  Kerala  ...                           |
+--------------------------------------+-------------------------------+
|  Saved hotels (6)          See all > |  Your subscription            |
|  [hotel] [hotel] [hotel] [hotel]     |  Discovery plan . Active      |
|                                      |  Renews 12 Mar 2027 [Manage]  |
+--------------------------------------+-------------------------------+
|  Enquiries in progress (2)                                 See all >  |
|  Rambagh Palace . 14-16 Feb 2027 . Awaiting hotel . AMPM: Priya       |
|  Taj Lake Palace . 14-16 Feb 2027 . Proposal shared . Decide >        |
+----------------------------------------------------------------------+
|  Planning your wedding with AMPM?  <one line>           [Ask AMPM]    |
+----------------------------------------------------------------------+
```

### CP-02 Destination list
**Purpose.** Browse destinations (SPEC §2.2 "Destination list").
**Who.** As CP-01. **Entry.** Hotels navigation, CP-01 chips. **Template.** T1 card grid.
**Regions.** Filter by region and country; cards (name, region, hero image, number of active hotels, best season copy); search.
**Fields.** `destinations` with `status = active`; counts of `hotels` with `status = active` (demo subset for DP).
**Actions.** Open destination (CP-03).
**States.** No destinations in a region: empty state with "Ask AMPM about other destinations" (CP-36).
**Phase and references.** 1.

### CP-03 Destination detail
**Purpose.** Introduce a destination and list its hotels (SPEC §2.2 "Destination detail").
**Who.** As CP-01. **Template.** T2 (two tabs: About, Hotels).
**Regions.** Header (name, region, hero); About (description, season and travel copy); Hotels (cards as in CP-04 filtered to the destination); "Ask AMPM about this destination" (CP-07 with the destination preselected and no hotel).
**Fields.** `destinations`, `hotels` client fields, `media_assets` client visibility.
**Actions.** Open hotel (CP-05); Save; Request assistance.
**Phase and references.** 1.

### CP-04 Hotel search results
**Purpose.** Filterable hotel results with freshness labels (SPEC §2.2 "Hotel search/filter results", §12 freshness test).
**Who.** As CP-01. **Entry.** Search from CP-01 or CP-03. **Template.** T1 card grid with filter bar.
**Regions.** Filters: destination, star category, largest venue capacity at least the guest estimate, room count at least, indoor or outdoor venue, verified rates only, saved only; sort by recently verified or name; result cards (hero, name, destination, star category, venue capacity range, rooms, freshness label, Save, Compare checkbox); compare tray (up to four) at the bottom.
**Fields.** `hotels`, `hotel_room_categories.room_count`, `hotel_venues` capacities, `hotel_rate_cards.status`, `hotel_verifications` (label), `saved_hotels`.
**Actions.** Open (CP-05); Save or unsave; Compare selected (CP-06); Request assistance for selected (CP-07).
**States.** No results: suggestions to widen filters; all results stale: a notice that AMPM re-verifies on request.
**Rules.** Inactive hotels never appear. Demo users see only `demo_visible` hotels. The word "confirmed" is never used for rates.
**Phase and references.** 1 · A-9, W-11 (Q9, Q15).

### CP-05 Hotel detail
**Purpose.** Everything a subscriber may know about a hotel, with the verification date of every commercial fact (SPEC §2.2 "Hotel detail", BIZ Step 4).
**Who.** As CP-01; staff reach the same rendering through "Preview as client" on TW-22.
**Entry.** CP-04, CP-06, CP-09. **Template.** T2.
**Regions.** Header: name, destination, star category, overall freshness label, Save, Compare, Request assistance. Tabs: Overview (description, facilities, address without contact details, links to the map and Street View (D-248)); Rooms (category, room count, max occupancy, size, facilities); Venues (name, type, indoor or outdoor, area, banquet, theatre and reception capacities, facilities); Rates (rate card name and validity, client-visible items with amount, unit and inclusions, per-card freshness label); Media (images and signed video playback); Weddings here (client-visible references: year, guest count, description).
**Fields.** `hotels` client fields, `hotel_room_categories`, `hotel_venues`, `hotel_rate_cards`, `hotel_rate_items` with `client_visible`, `hotel_verifications`, `media_assets` with client visibility and rights, `hotel_wedding_references` with `client_visible`.
**Actions.** Save (creates `saved_hotels`); Compare; Request assistance (CP-07 with this hotel preselected); Ask a question about this hotel (CP-36).
**States.** No verified rate card: Rates tab shows "Rates on request" and the Request assistance action. Stale card: amounts shown with the stale label and a note that AMPM will re-verify on request. Demo: amounts replaced by "Available on subscription" (A-28). Media without rights never appear.
**Rules.** No hotel contacts, internal rating, internal notes or source of rates (permission-matrix §4). Stale or unverified never reads as confirmed (SPEC §12).
**Phase and references.** 1 · A-9, A-28, W-5 (Q9, Q4).

```text
+----------------------------------------------------------------------+
| < Results   Rambagh Palace . Jaipur . 5 star                          |
|   Verified on 14 Oct 2026 by AMPM       [Save] [Compare] [Request assistance]
+----------------------------------------------------------------------+
| [Overview] [Rooms] [Venues] [Rates] [Media] [Weddings here]           |
+----------------------------------------------------------------------+
| Rates . Wedding season 2027 (1 Oct 2026 to 31 Mar 2027)               |
| Verified on 14 Oct 2026                                               |
|  Item                      Amount        Unit        Inclusions       |
|  Deluxe room               INR 24,000    per night   Breakfast        |
|  Luxury suite              INR 58,000    per night   Breakfast, ...   |
|  Lawn venue rental         INR 6,00,000  per event   Basic stage      |
|  Per plate, vegetarian     INR 4,500     per plate   Min 300 plates   |
|  Taxes                     18 %          percent     As applicable    |
|                                                                       |
|  These are indicative rates verified with the hotel. AMPM negotiates  |
|  final terms for you.                        [Request assistance]     |
+----------------------------------------------------------------------+
```

### CP-06 Saved hotels and compare
**Purpose.** The client's shortlist and a side-by-side comparison (SPEC §2.2 "Compare hotels and save favourites").
**Who.** As CP-01. **Template.** T1 list plus a compare table.
**Regions.** Saved list (card, note field, remove); compare table for up to four: destination, star category, rooms, largest venue capacity, indoor venue available, verified rate items the client may see (room rate, per-plate minimum), freshness; action row.
**Fields.** `saved_hotels` (with `note`), hotel fields as CP-05.
**Actions.** Remove; add note; Request assistance for selected (CP-07 multi-hotel); open hotel.
**States.** Empty: explain saving from results. Expired subscription: names only.
**Rules.** Unique per account and hotel; a project back-fills `project_id` later (GP-27).
**Phase and references.** 1 · GP-10.

### CP-07 Request hotel assistance
**Purpose.** Ask AMPM for availability checks, negotiation, site visits, contract review or booking help (SPEC §2.2 "Request hotel assistance", BIZ Step 5).
**Who.** CO, CA (create); CV read-only. DP: the request becomes a Sales lead activity (P-7).
**Entry.** CP-05, CP-04, CP-06, CP-03. **Template.** T3 wizard, four steps.
**Regions.** Step 1 Hotels (preselected, add from saved, or "no hotel yet, help me choose" with a destination). Step 2 Dates and size (date from and to, flexible flag, guest estimate, rooms required, functions summary free text). Step 3 Services (checkboxes from `service_types` in the hotel-assistance category, each labelled "Included in your plan" or "May be chargeable, AMPM will confirm" per U-3; contact preference; notes). Step 4 Review and submit.
**Fields.** `hotel_enquiries`: hotel_id (one enquiry per hotel), date_from, date_to, dates_flexible, guest_estimate, rooms_required, functions_summary, contact_preference, notes_client; requested services stored in the first `hotel_enquiry_events` row.
**Actions.** Submit (one enquiry per selected hotel, status submitted, notifies the Hotel team); Save draft.
**States.** Draft autosaved per step; validation inline; submitted → CP-09 of the first enquiry with a summary of the others.
**Rules.** Fees are never quoted here (BIZ rule 8, Q4). Chargeable services are confirmed by an agreement that appears later in CP-09 (flow 2).
**Phase and references.** 1 · U-3, A-9 (Q4, Q9).

```text
+----------------------------------------------------------------------+
|  Request hotel assistance        Step 3 of 4: What do you need?       |
+----------------------------------------------------------------------+
|  Hotels: Rambagh Palace, Taj Lake Palace          Dates: 14-16 Feb 27 |
|                                                                       |
|  [x] Check availability for my dates        Included in your plan     |
|  [ ] Negotiate rates and inclusions         May be chargeable         |
|  [ ] Arrange a site visit                   May be chargeable         |
|  [ ] Review the hotel contract              May be chargeable         |
|  [ ] Help with booking and payments         May be chargeable         |
|      AMPM will confirm any fee with you before starting.              |
|                                                                       |
|  How should we contact you?  ( ) Phone  (x) WhatsApp  ( ) Email       |
|  Anything else?  [                                                 ]  |
|                                                                       |
|  [Back]                                              [Review request] |
+----------------------------------------------------------------------+
```

### CP-08 Enquiry tracker
**Purpose.** All of the client's hotel enquiries and where each stands (SPEC §2.2 "Track ... status").
**Who.** CO, CA, CV. **Template.** T1 list.
**Regions.** Filters by status and hotel; rows: hotel, dates, status chip, last update, AMPM contact, next step for the client (for example "Decide on proposal"). A proposal that waits for the client comes first, the soonest day at the top, and its chip gives the day ("Needs your answer by 5 Jan"); one whose day is over no longer asks (D-286).
**Fields.** `hotel_enquiries` client fields, assigned staff name only.
**Actions.** Open (CP-09); New request (CP-07).
**States.** Empty: explain requesting from a hotel page.
**Phase and references.** 1.

### CP-09 Enquiry detail
**Purpose.** The client's view of one enquiry: timeline, visits, agreement, proposals and booking milestones, with internal work excluded (SPEC §12 negotiation test).
**Who.** CO, CA, CV (CV read-only). **Template.** T2 with T7 timeline in the side panel.
**Regions.** Header (hotel, dates, status, AMPM contact, Withdraw). Tabs: Timeline (events not flagged internal-only, status changes, client notes with an "Add note" composer); Site visits (date, status, attendees, client feedback form after completion); Agreement (when Sales sent one: scope, fee, milestones, terms link, Accept with checkbox, or "Signed offline" status); Proposals (version list with shared date and status, open → CP-10); Booking (milestones: type, due date, status, amount only where W-14 applies, documents).
**Fields.** `hotel_enquiries` client fields, `hotel_enquiry_events` with `internal_only = false`, `site_visits` client fields, `service_agreements`, `hotel_proposals` client fields, `booking_milestones`.
**Actions.** Add note (`notes_client`); Accept agreement (CO, CA); Submit visit feedback; Withdraw enquiry (sets closed with outcome withdrawn).
**States.** Awaiting hotel: a plain-language explanation of what AMPM is doing. Closed: read-only with the outcome.
**Rules.** `notes_internal`, internal-only events, `outcome_internal`, `internal_total_amount` are absent from the response, not hidden (architecture §6).
**Phase and references.** 1 · U-3, W-14 (Q4).

### CP-10 Hotel proposal detail and decision
**Purpose.** Review a negotiated hotel offer and decide (SPEC §2.2 "proposal ... status", §12 version lock).
**Who.** CO, CA decide; CV read. **Template.** T5.
**Regions.** Version timeline (shared versions, the superseded ones read-only); line items flagged client-visible with quantities and totals; client total and validity; proposal document (signed download); approval panel (Accept, Request revision with comment, Decline with reason); comment thread (client-visible).
**Fields.** `hotel_proposals` client fields, `hotel_proposal_lines` with `client_visible`, `approvals`, `approval_decisions`, `comments`.
**Actions.** Accept (approval approved, proposal accepted, enquiry to client_decision then confirmed when milestones complete); Request revision; Decline.
**States.** Expired validity: decision disabled with "Ask AMPM to refresh". Superseded: banner linking to the current version.
**Rules.** Internal amounts absent. A decision recorded by staff shows the "Recorded on behalf" badge (P-9).
**Phase and references.** 1 · A-4, P-9 (Q4, Q5).

### CP-11 Subscription, plans and agreements
**Purpose.** Buy or renew the subscription, see payments, accept service agreements and pay milestones (W-15, U-2; SPEC §2.1 payment journey).
**Who.** CO; CA with `can_view_finance`; CV none. **Entry.** More menu; banners; agreement notifications. **Template.** T2.
**Regions.** Subscription tab: current plan, status chip, start and end dates, auto-renew (recurring plans only), plan cards for purchase or upgrade (from active `plans` with inclusions and price), checkout (hosted) or bank-transfer instructions with a reference, payment history (inbound, client-visible), subscription invoices. Agreements tab: each `service_agreements` row with scope, fee, structure, terms link, status, Accept (terms checkbox), signed document, milestones with Pay (CP-25) or bank-transfer reference.
**Fields.** `subscriptions`, `plans`, `plan_modules`, `payments` with `client_visible`, `invoices` issued to client, `service_agreements`, `payment_milestones`.
**Actions.** Choose plan → checkout; Renew; Request cancellation (creates a request of type support); Accept agreement; Pay milestone.
**States.** Pending payment (retry); expiring (renew prompt); expired (renew prompt, list of what returns on renewal); cancelled.
**Rules.** Prices and terms come from `plans` and `service_agreements`, never from code (SPEC §10). No purchase before AMPM has activated the account (WHY §4).
**Phase and references.** 1 · A-2, A-3, U-2 (Q2, Q3), W-5.

---

## 8. Client portal: engaged wedding (Phases 2 to 4)

### CP-20 Wedding dashboard
**Purpose.** One screen with dates, milestones, pending decisions, permitted budget summary and upcoming tasks (SPEC §2.3 "Wedding dashboard").
**Who.** CO, CA, CV (members of the project); DP for the sample project.
**Entry.** Sign-in for engaged accounts; My Wedding. **Template.** T6.
**Regions.** Header (project name, dates with tentative flag, destination, status, countdown when dates exist per W-12); Pending decisions (approvals awaiting this user, link CP-35); Next milestones (tasks flagged milestone, due dates); Upcoming functions (CP-22); Budget summary (estimate, approved, actual totals and outstanding milestones) only when `can_view_finance`; Recent updates (shared versions, responses, status changes); Your AMPM team (names, roles, preferred contact channel); Ask a question (CP-36).
**Fields.** `wedding_projects` client fields, `tasks` with `is_milestone` and `client_visible`, `approvals`, `budget_lines` client amounts, `payment_milestones`, `project_members` staff, `notifications`.
**Actions.** Open any card's target; Ask a question.
**States.** Setup status: a welcome card listing what AMPM is preparing. On hold: banner with the reason the client may see (copy from PM). Closed: CP-41 banner.
**Rules.** Finance card absent without the flag (W-5). Countdown only with dates (W-12). No readiness, internal cost, staff notes.
**As built (7a, D-344).** One gold card says the one thing that waits for them, the most pressing first: what needs their yes, a question AMPM asked back, an invoice to pay, an agreement to accept, a vendor to choose, then a hotel's proposal that is not part of the wedding. An invoice, an agreement and a vendor are not asked for while the wedding is on hold.
**Without a signal (phase 4 slice 4e, D-417).** Near the wedding's days the family's phone app keeps the wedding, its functions with what happens at each, the list of their files and the guests' numbers. Cut off before it could read the day, the home says "Your wedding still opens", with the functions a press away and a tick on those whose programme is on the phone. It is there to read: approving and paying need a signal, and their buttons say so.
**Phase and references.** 2 · A-5, W-5, W-12 (Q5, Q4).

```text
+----------------------------------------------------------------------+
| AMPM  [Home] [Hotels] [My Wedding] [Approvals (3)] [More]            |
+----------------------------------------------------------------------+
|  Aarav & Meera . Jaipur . 14-16 Feb 2027 (tentative)      114 days   |
+--------------------------------------+-------------------------------+
|  Decisions waiting for you (3)       |  Budget (approved view)       |
|  . Decor proposal v2 . by 30 Oct     |  Estimate   INR 1,20,00,000   |
|  . Sangeet menu v1                   |  Approved   INR  86,50,000    |
|  . Invitation design v3              |  Billed     INR  25,00,000    |
|                      [See all]       |  Next milestone 15 Nov [Pay]  |
+--------------------------------------+-------------------------------+
|  Next milestones                     |  Upcoming functions           |
|  . Confirm guest list . 5 Nov        |  Mehendi . 14 Feb . Lawn      |
|  . Approve save-the-date . 12 Nov    |  Sangeet . 14 Feb . Ballroom  |
+--------------------------------------+-------------------------------+
|  Recent updates                      |  Your AMPM team               |
|  . Decor proposal v2 shared          |  Priya (Project lead) WhatsApp |
|  . 42 guests responded this week     |  Rohan (Design)               |
+--------------------------------------+-------------------------------+
|                                                   [Ask a question]   |
+----------------------------------------------------------------------+
```

### CP-21 Wedding overview and contacts
**Purpose.** The facts of the wedding and who is who (SPEC §2.3 "Wedding overview and authorised family/decision-maker contacts").
**Who.** CO (edit family contacts), CA, CV. **Template.** T2.
**Regions.** Facts (code, dates, tentative flag, destination, hotels with roles, venues, guest estimate); Family contacts (`account_contacts`: name, relation, phone, email, decision maker flag; CO adds and edits); Portal users (members with client roles; "Request access for a family member" creates a request for the project lead, A-5); AMPM team (staff members, roles, contact channels); Key documents (agreement, latest schedule).
**Fields.** `wedding_projects`, `project_hotels`, `external_venues` (no contacts), `account_contacts`, `project_members`, `documents` client visibility.
**Actions.** Add or edit family contact (CO); Request a change to dates or venue (CP-36 change request); Request access.
**Rules.** External venue contacts and staff notes absent.
**Phase and references.** 2 · A-5 (Q5), A-18 (Q18).

### CP-22 Functions list
**Purpose.** Every event in the wedding (SPEC §2.3 "Functions list").
**Who.** CO, CA, CV. **Template.** T1 cards ordered by date.
**Regions.** Cards: name, type, date, start and end time, venue, theme, dress code, guest estimate, quick links (programme, menu, designs, vendors).
**Fields.** `functions` client fields.
**Actions.** Open (CP-23). **States.** Function cancelled: shown struck through with the date it was cancelled.
**Rules.** Readiness status and internal notes absent.
**As built (7c of Phase 4, D-432).** From the morning after it, a function says "Over" where it said "Planned" or "Confirmed", to the family and to the team; a cancelled one stays cancelled. A wedding that is going on or over no longer says that its dates are not fixed.
**Phase and references.** 2, 4 · D-432.

### CP-23 Function workspace
**Purpose.** One function's shared plan (SPEC §2.3 "function workspaces").
**Who.** CO, CA, CV. **Template.** T2.
**Regions.** Tabs: Programme (client-visible programme items as a timeline with download to calendar); Venue (hotel venue or external venue facts, map); Design (design items for this function, CP-29); Vendors (presented options and selected vendors for this function, CP-26); Menu (CP-34); Guests (invited and attending counts for this function; CO and CA may open CP-33 filtered).
**Fields.** `function_programme_items` with `client_visible`, `hotel_venues` or `external_venues`, `design_items`, `vendor_assignments` presented, `menus`, `guest_function_attendance` counts.
**Actions.** Request a change (CP-36 with the function preselected). As a PDF, and for a calendar (5d, D-339).
**Rules.** Run-of-show, production items, artist fees and staffing are absent, in the files as on the page.
**Phase and references.** 2 · AM-2.

### CP-24 Budget
**Purpose.** What the wedding comes to for its family: what is paid, what is due, what they approved and what is still open (SPEC §2.3 "Budget summary showing only approved client-facing fields").
**Who.** Both representatives alike (Q5). **Template.** T2, a tab of the wedding beside its programme.
**Regions.** The headline and one bar in four parts (paid, due now, approved, not decided); the payment that waits, with its invoice and "I've paid"; the categories, each opening to its lines with a page of their own; every payment in the order it falls due; the statement.
**Fields.** `budget_lines` client amounts, `payment_milestones`, `invoices` sent to the client, `payments` that came in.
**Actions.** Get the invoice; say it is paid; Get a statement (PDF, signed link); open a line and answer it; Ask about your budget (CP-36, a question).
**States.** Nothing shared yet: it says that the budget comes here. Payments but no lines: only the payments. While `budget.family_view` keeps the plan back: only approved amounts, and no "not decided" part.
**Rules.** What was spent, internal cost, margin, vendor quotes, vendor contracts and received invoices do not exist in this response (A-4, P-3). A demo's sample wedding has no budget tab (D-326).
**Phase and references.** 2 · A-4, P-3, W-5 (Q4), R7, D-326.

```text
+----------------------------------------------------------------------+
|  Programme  [Budget]  Details                                         |
| +--------------------------------------------+ +-------------------+ |
| | 50 lakh paid, of 1.34 crore planned         | | Payment 2 of 4    | |
| | [paid ####|due ##|approved ######|open ...] | | 12,50,000  15 Dec | |
| | Paid  Due now  Approved  Not decided        | | [Get the invoice] | |
| +--------------------------------------------+ | [I've paid]       | |
|                                                 +-------------------+ |
| Where it goes                                      [Get a statement]  |
|  Venue and rooms   ##################|        38.5 L of 40 L       v  |
|  Decor             ######|                    Not yet  of 12 L     v  |
| Your payments                                                         |
|  [First, paid]  [Second, due 15 Dec]  [Third, 1 Mar]  [The rest]      |
|  Nothing is added to what you've approved without your yes.  [Ask]    |
+----------------------------------------------------------------------+
```

### CP-25 Invoice detail and payment
**Purpose.** Read one payment for the wedding and its invoice, and pay it by bank transfer (A-2, GP-6).
**Who.** Both representatives alike (Q5). **Template.** T2.
**Regions.** What is left to pay and by when, with "I've paid"; AMPM's bank account and the wedding's reference to write on the transfer; the invoice (number, amount, dates, its PDF); what was paid so far. The invoice's lines and tax are in the PDF (Q16, D-325).
**Fields.** `payment_milestones`, `invoices` sent to the client, `payments`, the setting `finance.bank_details`.
**Actions.** Open the invoice; say it is paid, after one question. No online payment in the first release (Q4).
**States.** Not asked for yet; due; part paid; late; said to be paid ("AMPM is checking"); paid; let go. While AMPM's account is not filled in, the family is told to ask AMPM for it.
**Rules.** Only invoices with `direction = issued_to_client` that were sent (GP-17). "I've paid" tells Finance and moves no money: only Finance or the Super Admin writes a payment down (D-326).
**Phase and references.** 2 · A-2, A-16 (Q2, Q16), D-325, D-326.

### CP-26 Vendor options
**Purpose.** Review presented vendors by category and record decisions (SPEC §2.3 "Vendor options by category, portfolio, proposal and decision actions", BIZ Step 8).
**Who.** CO, CA decide; CV read. **Template.** T4 board per category (columns: Presented, Shortlisted, Selected, Declined) with a list toggle; filter by function.
**Regions.** Option cards: vendor name, category, client description, portfolio thumbnails (client-visible media), scope for this wedding, proposal status, decision buttons (Interested, Shortlist, Select, Decline).
**Fields.** `vendor_assignments` with `presented_at`, `vendors` client fields, `media_assets`, `vendor_proposals` status.
**Actions.** Decision (writes `client_decision`); Open proposal (CP-27); Ask about this vendor (CP-36).
**States.** Category with no options yet: "AMPM is shortlisting" with the expected date from the task if shared. Fewer than five options is normal and not labelled as incomplete (SPEC §12).
**Rules.** Vendor contact details, raw quotes, internal rating and notes absent (permission-matrix §4). A staff-recorded decision shows the on-behalf badge.
**As built (4e, D-333).** A tab of the family's wedding, /portal/wedding/vendors. From 768 up it has a tile for each kind of work (what is left to do first, and the soonest day before the others), and those sent for it stand side by side at /portal/wedding/vendors/choose, each with its price and what is in it. A phone shows a card at a time, with "Not for us" and "Shortlist"; the shortlist is compared on the same page once it has two. A work with one vendor opens that vendor's page. "Choose" asks once more: where a price waits, it is the yes to that price; before there is one, AMPM asks about the price next. "None of these feels right" says no to those on the page, with what is missing. AMPM's pick is marked. "Interested" is not offered, and nothing says how many others there might be, or whether a vendor is free. A demo prospect looks at the sample wedding's vendors and can answer nothing.
**Phase and references.** 2 · A-4, P-9, SPEC §5 vendor decision (Q4, Q5, Q22).

### CP-27 Vendor proposal detail
**Purpose.** Approve, revise or decline a vendor proposal version (SPEC §12 version lock).
**Who.** CO, CA decide; CV read. **Template.** T5.
**Regions.** Version timeline; title, client description, inclusions, client amount, validity; proposal document; approval panel; comment thread (client-visible); linked budget line summary after approval.
**Fields.** `vendor_proposals` client fields, `approvals`, `approval_decisions`, `comments` with `is_internal = false`, `documents`.
**Actions.** Approve; Request revision (comment required); Decline (reason required).
**States.** Superseded (banner to the current version); awaiting a second approver (progress "1 of 2 decisions").
**Rules.** `internal_cost` absent. Approved versions are read-only.
**As built (4e, D-333).** One page for each vendor, /portal/wedding/vendors/[optionId], which the approvals and the notices open: who they are and their work, the price that stands with its answers, the earlier prices with what the family said to each, and "Ask us about them". A yes chooses the vendor and locks its price. A no turns the vendor down while it isn't chosen; of one they have chosen, it refuses the price alone and says why. A price past its last day can't be agreed: they ask for a new one, or say no. The conversation is about the vendor, not one version, so it goes on when the price changes.
**As built (4f, D-335).** "Who to ring" shows the vendor's contact, its phone and its email, only where AMPM decided so for this wedding. Nothing of the contract, of what is owed or of the list of what they bring reaches the family.
**Phase and references.** 2 · A-4, AM-7 (Q4, Q5).

### CP-28 Design studio
**Purpose.** All creative work shared with the client (SPEC §2.3 "Design studio with concepts, moodboards, renders").
**Who.** CO, CA, CV. **Template.** T1 card grid grouped by function and category.
**Regions.** Cards: title, category, function, current shared version thumbnail, status (in progress with AMPM, awaiting your decision, approved), last updated.
**Fields.** `design_items` with `client_visible`, `design_versions` with status shared or later, `media_assets`.
**Actions.** Open (CP-29). **States.** Nothing shared yet: explanation.
**As built (5b, D-337).** A tab of the family's wedding, /portal/wedding/designs. The title says how it stands ("One to decide, one being changed and one settled"). A card for each design: its picture, what it is and for which function, its version, where it stands, and what AMPM or the family said last of it. Those that wait for the family come first, the soonest day at the top. That AMPM is making a next version is never said. The programme says when a function has a design to decide, and a function's page (CP-23) shows its designs. A demo prospect looks at three invented ones and can answer nothing.
**Phase and references.** 2.

### CP-29 Design item detail
**Purpose.** Review a version with pinned comments and decide (SPEC §2.3 "comments, revisions and approvals").
**Who.** CO, CA decide and comment; CV read and comment. **Template.** T5 with a large preview.
**Regions.** Version timeline; preview with pin comments (click to add a pin and a comment); approval panel; thread (client-visible comments with pins listed).
**Fields.** `design_versions`, `media_assets`, `comments` with `annotation_json`, `approvals`.
**Actions.** Add pinned comment; Approve; Request revision; Reject.
**States.** Draft not yet shared: not reachable. Superseded: read-only with link.
**Rules.** Internal comments absent (A-20). Brief text absent (internal).
**As built (5b, D-337).** /portal/wedding/designs/[designId], which the approvals and the notices open: the picture large, with its other pictures and its versions, beside the words, the comments and the answer. A phone opens on the picture. Pressing a place in the picture asks what they think of it and puts a numbered pin there; the same number stands beside the comment, and pressing either shows the other. A comment can also be about all of it, and anybody can answer one, once deep. They write on the newest version they were shown; the ones before it are read with their own comments. "Approve", "Ask for changes" (which asks what) and "Say no" answer the approval of that exact version; once settled the page says who said yes and what is next to decide. The picture opens by itself, to look at it closer. While the wedding is on hold everything is read and nothing is written. Left out: a tick on a comment that was dealt with, two versions side by side, and a photo from the family (5d).
**Phase and references.** 2 · A-20.

### CP-30 Invitations and save-the-dates
**Purpose.** Approve invitation designs and watch distribution (SPEC §2.3 "Invitations/save-the-dates with version and distribution status").
**Who.** CO, CA approve; CV read. **Template.** T2 list with inline T5.
**Regions.** Per invitation: type, title, current version preview and message text, approval panel, distribution summary (scheduled date, sent, delivered, opened, failed counts by channel).
**Fields.** `invitations`, `invitation_versions`, `invitation_recipients` aggregated counts.
**Actions.** Approve version; Request revision; Ask to resend failures (CP-36 support).
**Rules.** Recipient-level delivery detail stays with the RSVP team (TW-41); the client sees counts.
**As built (5c, D-338).** A tab of the family's wedding, /portal/wedding/invitations, and a page for each, /portal/wedding/invitations/[invitationId], which the approvals open. At a desk the tab shows the first one that waits whole, with its answer, then "When they go out" with a line for each; a phone shows a card for each, and opens the page. The picture and the words stand together, the bride's side and the groom's side one press apart when each has its own words. "Approve the suite" ("Approve version 2" for anything but the invitation itself), "Ask for changes" and "Say no" answer the approval of that exact version, pictures and both sides' words as one. A yes sends nothing, and the page says so: "Nobody has been sent it". Each one says "Not sent yet" until sending is built. An earlier version they were shown can be read. That AMPM is making a next version is never said. While the wedding is on hold everything is read and nothing answered. Not in the demo's sample wedding. Left out, with the sending (Phase 3): the day it goes out, how many were sent, delivered and opened, a choice of language, and seeing it as a guest does.
**Phase and references.** 2 (design), 3 (distribution) · AM-12.

### CP-31 Guest list
**Purpose.** The family's guest list: households, members, invited functions and responses (SPEC §2.3 "RSVP progress and authorised guest views"; BIZ §2.B).
**Who.** CO edit and import; CA read; CV none (W-1 shows the entry only to CO and CA).
**Entry.** My Wedding. **Template.** T1 with expandable household rows and bulk actions.
**Regions.** Filters (side, tier, function, response status); rows per household (name, side, tier, members count, invited functions, response summary, contact); expand to members (name, age band, contact, dietary, attendance per function); actions bar (Add household, Add member, Import, Set invited functions for selected, Export without sensitive fields).
**Fields.** `family_groups`, `guests` standard fields and `dietary_preference`, `allergies_text` (CO only), `guest_function_attendance`.
**Actions.** Add or edit household and members (CO); Import spreadsheet (mapping wizard creating an `import_jobs` row); set `max_additional_guests` per household; Mark responses on behalf of a household (`response_source = client`); Remove (soft, keeps audit).
**States.** Empty: import or add, with a downloadable template. Invitations sent: edits to contact details notify the RSVP team (permission-matrix §11 question 5).
**Rules.** Internal notes, identity documents and RSVP tokens never appear. CV never reaches this screen.
**As built (3d, D-377).** Q7 settled it: the family reads, and AMPM's RSVP team keeps the list. CP-31, CP-32 and CP-33 are one page, "Guests", a tab of their wedding at /portal/wedding/guests, drawn as App-Guests and Portal-Guests. It is there once the `guests` switch is on, and says "Your guests show here once we share them" until the team turns "Show the family who is coming" on for the wedding, in "How guests are asked" (TW-50). From then on it is live. The title counts who is coming; under it a bar of yes, no and still to reply, a bar for each function as long as how many come to it with what they eat and how many are children, and whose guests they are. Beside it (under it on a phone) stand the households: name, side, how many they are and "Coming", "Not yet" or "Can't come", searched by a name and narrowed by a reply. "Ask the RSVP team" opens a request about the guests (CP-36). The fields, actions and rules above are the first draft's: nothing is added, changed, imported or exported here, and no phone number, food, allergy or note of a guest is shown. A demo sees the numbers of the sample wedding and no household.
**Rooms, as built (5d, D-385).** Under whose guests they are stands a card "Rooms", once a hotel holds some: how many are given out and left, for how many people and how many of them children, each kind of room ("40 of 60 given out"), and how many who come have no room yet or sleep somewhere else. Only rooms the hospitality team has confirmed count.
**Travel, as built (6f, D-391).** Above the rooms stands a card "When they come", once somebody has said: a bar of who is here and who is still to come, from the first who is, each day with how many come and how many go home, and how many have not said yet. It counts people, whatever they come on.
**Phase and references.** 3 · A-7, GP-25 (Q7), W-11.

```text
+----------------------------------------------------------------------+
|  Guest list  412 guests in 168 households   [Add household] [Import] |
|  Side: [All v]  Tier: [All v]  Function: [All v]  Status: [All v]     |
+----------------------------------------------------------------------+
|  Household            Side   Tier    Members  Functions  Responses    |
|  v Mehta family       Bride  Family  4        M S C R    3 yes 1 no   |
|      Anil Mehta       adult  +91 98xxx  Veg      M S C R  yes yes yes yes
|      Sunita Mehta     adult  +91 98xxx  Jain     M S C R  yes yes yes yes
|      Riya Mehta       child  -          Veg      M S C R  yes yes yes no
|      Kabir Mehta      infant -          -        S R      yes yes      
|  > Kapoor family      Groom  Friends 2        S R        no response   |
|  > Sharma, Vikram     Bride  VIP     1        M S C R    yes           |
|  ...                                                  1-50 of 168 >    |
+----------------------------------------------------------------------+
|  Selected 0   [Set invited functions] [Export list]                    |
+----------------------------------------------------------------------+
```

### CP-32 Household and guest detail
**Purpose.** One household in full (SPEC §2.3 "authorised guest views").
**Who.** CO edit; CA read. **Template.** T2.
**Regions.** Members (name, age band, contact, dietary, allergies for CO, special requests); Attendance grid per function (editable by CO as on-behalf responses); Travel (segments the family submitted, read-only); Rooms (confirmed allocations, read-only); Requests (support requests from this household, read-only).
**Fields.** `guests`, `guest_function_attendance`, `travel_segments`, `room_allocations` with occupants, `guest_support_requests`.
**Actions.** Edit members (CO); Set attendance (CO); Ask AMPM about this household (CP-36).
**Rules.** Identity documents, internal notes and tokens absent.
**As built (3d, D-377).** Not a page: a household of CP-31 opens over the list, with each person by name and what they said to each function they are asked to. "Maybe" is a word between the guest and AMPM, and reads "Not yet" here. Nothing else of a guest is in it. **Rooms (5d, D-385):** "Where they sleep" says "They have a room", "No room yet" or "They sleep somewhere else", and for each confirmed room its kind, hotel, nights and which of them are in it. **Travel (6f, D-391):** "How they travel" says "They're here" or "Not said yet", and for each way the day and time they are expected, whether by flight, train or road and from where, and which of them are on it. No flight or train number, no car or driver, no note of the team, and nothing about a flight that is late but its new time.
**Phase and references.** 3 · A-7 (Q7).

### CP-33 RSVP progress
**Purpose.** Counts per function and side (SPEC §2.3 "RSVP progress").
**Who.** CO, CA full; CV counts only (permission-matrix §6). **Template.** T6.
**Regions.** Per function: invited, attending, not attending, tentative, no response; by side; trend over the last two weeks; "Ask AMPM to follow up" action.
**Fields.** `guest_function_attendance` aggregates.
**Actions.** Open guest list filtered (CO, CA); Ask AMPM to follow up (CP-36 support).
**Rules.** CV sees numbers only, never names.
**As built (3d, D-377).** The upper half of CP-31's page. No trend over two weeks: the family has nothing to do with it.
**Phase and references.** 3.

### CP-34 Menus
**Purpose.** Review and approve menus per function (SPEC §2.3 "Menus and food-service approvals").
**Who.** CO, CA approve; CV read. **Template.** T5 per function.
**Regions.** Function selector; version timeline; items grouped by course with dietary tags and live-counter markers; expected guests for the function (total only); approval panel; thread.
**Fields.** `menus` with `client_visible`, `menu_versions` shared or later, `menu_items`, attendance totals.
**Actions.** Approve; Request revision; Ask about the menu.
**Rules.** Per-category headcounts and caterer guarantees are internal (data-model §14).
**As built (4c, D-380).** A tab of the wedding, there while guests are switched on, with a card for each menu they were shown, those that wait first; and one menu on a page of its own, as App-Menu and Portal-Menu draw it. No function selector: each card names its function, and a function's page has its menus. New and changed dishes are gold against the version they were shown before. The boards' plate price, tasting day and Jain and nut-free counts are left out (plan §4), and there is no thread: what they want changed goes with "Ask for changes". The number who come shows once AMPM shows the family who comes.
**Phase and references.** 3.

### CP-35 Approvals inbox
**Purpose.** Every decision waiting for the client in one place (PORTAL-FLOW "Approvals: decisions, changes").
**Who.** CO, CA. CV has no entry. **Template.** T1 with two tabs (Waiting, History).
**Regions.** Rows: what (type and record name), version, requested on, by whom, required decisions and progress, due hint; open → the record's detail (CP-10, CP-27, CP-29, CP-30, CP-34, CP-24 for budget lines, CP-37 for change requests). History: decided items with decision, decider, date and the on-behalf badge where applicable.
**Fields.** `approvals`, `approval_decisions`.
**Actions.** Open; filter by type.
**States.** Nothing waiting: "You are up to date".
**Phase and references.** 2 · A-5, P-9 (Q5).

### CP-36 Requests
**Purpose.** Questions, change requests and support in one typed, tracked place instead of chat (W-8, A-20, A-21).
**Who.** CO, CA (all types); CV (questions only). An account with no wedding asks in the chat, not here (D-320).
**Entry.** More; "Ask" actions throughout. **Template.** T1 list plus a T3 new-request form.
**Regions.** New request: type (question, change request, support), what it is about (one of the wedding's functions, the hotel, the guests, money, or nothing), and one box for the words; its title is made from them (D-320). List with status chips and last update: what waits for the client first, then the oldest; settled ones under them. A file is sent on CP-38 (D-339), not with the ask.
**Fields.** `client_requests`.
**Actions.** Submit; open (CP-37).
**States.** Clarification requested: highlighted with the question to answer.
**Rules.** A change request to an approved item leads to a new version and a new approval, never an edit of the approved one (flow 6).
**Phase and references.** 2 · A-20, A-21, U-12 (Q20, Q21).

### CP-37 Request detail
**Purpose.** The thread and outcome of one request.
**Who.** As CP-36. **Template.** T7.
**Regions.** Header (number, what it is about, title); where it stands, with what happens next; thread (client messages and staff responses, the answer among them; staff internal comments never appear); Withdraw, for whoever asked.
**Fields.** `client_requests`, `comments` with `is_internal = false`.
**Actions.** Reply (until it is rejected, implemented, closed or withdrawn); Withdraw.
**Rules.** What a change would cost or move is told in the staff's own words, never as raw figures or flags.
**Phase and references.** 2.

### CP-38 Documents and schedules
**Purpose.** Files shared with the client and downloadable schedules (SPEC §2.3 "Shared documents, schedules").
**Who.** CO, CA, CV. **Template.** T1 with file cards.
**Regions.** Filters (type, function); file cards (client visibility only) with version and signed download; Schedules section (programme per function as PDF and calendar file); Upload (CO, CA: signed agreement, guest list file, references).
**Fields.** `documents` with `visibility = client`, `function_programme_items`.
**Actions.** Download; Upload; Share link is never offered (links are minted per download).
**Rules.** Internal documents absent. Downloads expire in 15 minutes.
**As built (5d, D-339).** A tab of the family's wedding, /portal/wedding/files. "Your files", with who can open them, by name; chips for contracts, invoices, prices, plans and other files, only where there is more than one kind; then a card for each at a desk and a row on a phone: what it is, who of them sent it, its kind and size, and of an invoice what it asks for and by when. One button opens it, by a link of its own. "Send AMPM a file" takes a contract, a guest list, a picture or idea, or another file, and asks them to keep passports out of it; it is not there while the wedding is on hold, once it is over, or in the demo's sample wedding. What they sent stays as they sent it: to change one they send another. Under the files, "Your programme": the whole of it, then each function that still stands, as a PDF to print and as a file for a calendar, made at that moment. A function whose timings AMPM has not shared has only the calendar. A hotel's proposal, the designs and the budget statement stay on their own pages. The demo's sample wedding has three files made up for it, to open. That AMPM keeps other files, or is making a newer version, is never said. Left out: downloading everything at once, the number of pages, and a search.
**Phase and references.** 2 · T-7 row 7.

### CP-39 Notifications and preferences
**Purpose.** In-app notification list and channel preferences, including the WhatsApp opt-in (U-10).
**Who.** Every client user. **Template.** T1 plus a preferences form.
**Regions.** Notifications (read and unread, grouped by day); Preferences per event type (approvals, updates, finance, RSVP) and channel (in-app, email, WhatsApp, SMS); WhatsApp opt-in consent with the notice text.
**Fields.** `notifications`, `notification_preferences`, `users.phone`.
**Actions.** Mark read; change preferences; opt in or out.
**Phase and references.** 1 · A-11 (Q11).

### CP-40 Feedback
**Purpose.** Post-wedding feedback (TEAM-FLOW closure "feedback", A-24).
**Who.** CO, CA, once per project after closure. **Template.** T3.
**Regions.** Rating (1 to 5), comments, consent to publish an excerpt.
**Fields.** `client_feedback`.
**Actions.** Submit (single submission).
**As built (6d of Phase 4, D-428, boards App-After and Portal-After).** It is a part of the family's home, not a page of its own, from the start of closing until they told AMPM: "How did we do?" with five marigolds, "What should we keep doing?" and "AMPM may quote this, without our names", which nobody ticks for them. Nothing is sent without a rating. Each of those who sign in for the family is asked once, and reads back what they wrote; it is never changed. Whoever closes the wedding asks them once more by a notice. The team reads it on the wedding's page "Closing".
**Phase and references.** 4 · A-24 (Q24), D-428.

### CP-41 Closed project state
**Purpose.** Make the read-only period explicit (A-23).
**Who.** All client members. **Template.** Banner and disabled actions on every wedding screen.
**Regions.** Banner: "This wedding closed on <date>. Your access continues until <client_access_until>. Download anything you want to keep before then." Requests limited to support type. Feedback link until submitted.
**Fields.** `wedding_projects.closed_at`, `client_access_until`.
**Rules.** No edits, decisions or uploads.
**As built (6d of Phase 4, D-428, boards App-After and Portal-After).** From the start of closing the home is about what is over: "You did it, Rhea & Aarav", its days and functions, "Your photos" with the photographer's own link and the name of the site it opens, what the wedding came to with "See every line" and, once AMPM settled the account, "Download" for the closing statement, the feedback (CP-40), and "Something still open? Ask AMPM". On a phone it opens on the question while there are no photos yet. Once the wedding is closed it says until which day they can read it and to download what they want to keep; every other page of the wedding says when it closed and until when it is read. "We archive and delete" on the board is worded "you can't open your wedding here any more", because nothing is deleted before AMPM says so. While the wedding day is switched off the home stays as it was.
**After that, as built (6e, D-429).** Once their last day is over, whichever home the person has then (with a plan, without one, or after it) carries a card with the wedding's name, until which day they could open it, that AMPM still has all of it, and "Ask AMPM for something of it", which opens the chat.
**Phase and references.** 4 · A-23, U-8 (Q23), D-428, D-429.

---

## 9. Team workspace

Area numbering follows SPEC §2.4. Unless a screen says otherwise, "Who" means the roles with any permission on the underlying resource in permission-matrix §5, and project-scoped roles see only assigned weddings.

### Home

### TW-01 Team dashboard
**Purpose.** Upcoming weddings, overdue tasks, pending approvals and alerts (SPEC §2.4 Home).
**Who.** All staff; each card appears only when the role has the underlying permission (T6 rule).
**Entry.** Sign-in. **Template.** T6.
**Regions.** My tasks due this week; Overdue tasks on my projects; Pending client approvals by project with age; Functions in the next 14 days; Weddings live today (link to TW-76); Alerts: new leads (SM), expiring subscriptions (SM), stale hotels and verification due (HT), enquiry queue (HT), unpaid milestones (FA), failed notifications (RG), open incidents (PM, HL), readiness blocked (PM); Recent activity on my projects.
**Fields.** `tasks`, `approvals`, `functions`, `wedding_projects`, `leads`, `subscriptions`, `hotel_verifications`, `hotel_enquiries`, `payment_milestones`, `notifications`, `incidents`, `checklists`.
**Actions.** Each card links to its list; quick actions: New lead (SM), New enquiry (HT), Report incident (any staff on a live project).
**States.** New staff member with no assignments: a card explaining that a Project Manager adds them to weddings.
**As built (6a, D-340).** "What is late" stands under the first card at a desk and under "Yours today" on a phone: a row for each wedding that has something late, the soonest first, in words ("Four late tasks, ₹12,50,000 not paid and two vendors not confirmed") with how far off the wedding is, and it opens the wedding. It shows the first five, then all when asked, and is not there while nothing is late. Each part is there only for who reads it.
**The weddings that are on today (5c of Phase 4, D-421, board Team-Today).** A card for each wedding with a function today, or one still going on, stands first, in that function's colour: the wedding, its functions with their time and place, "You call next" once it goes on, the reader's own times with "I'm here", and "Open the day", which goes to TW-76. On a phone without a signal the wedding opens on the same page.
**Phase and references.** 1 (cards arrive with their modules) · W-2, D-340.

```text
+----------------------------------------------------------------------+
| AMPM Team   Search ______________________   (bell 3)   Priya (PM)    |
+----------+-----------------------------------------------------------+
| Home     |  Good morning, Priya            Thu 23 Oct 2026            |
| Leads &  |  +------------------+ +------------------+ +--------------+|
| Clients  |  | My tasks due 5   | | Overdue 2        | | Approvals 4  ||
| Hotels   |  | . Confirm mandap | | . Vendor contract| | . Decor v2   ||
| Weddings |  | . Call caterer   | |   (Aarav&Meera)  | |   3 days     ||
| Guests   |  +------------------+ +------------------+ +--------------+|
| Vendors  |  Functions next 14 days          Alerts                    |
| Tasks &  |  . 1 Nov Sangeet . Kapoor         . 7 hotels need re-check  |
| Ops      |  . 2 Nov Reception . Kapoor       . 1 milestone unpaid      |
| Finance  |  Live today: none                 . 3 invitations failed    |
| Settings |  Recent activity ...                                        |
+----------+-----------------------------------------------------------+
```

### TW-02 Calendar
**Purpose.** Schedules in one calendar (TEAM-FLOW "Schedule, calendar"; GP-28).
**Who.** All staff for their projects. **Template.** Month and week views.
**Regions.** Functions, site visits, task due dates, milestones, staff shifts; filters by project and type; personal calendar feed link (ICS, signed URL).
**Fields.** `functions`, `site_visits`, `tasks`, `payment_milestones`, `staff_assignments`.
**Actions.** Open item; copy feed link.
**As built (6b, D-341).** "Calendar", under Home in the menu and a row on the phone's home. A month in weeks from Monday, or a week, with the ways to the ones beside it and back to today. On it: the functions in their colours, a wedding's day that has no function, hotel visits, and what is due (tasks still to do, the family's payments, the family's answers). It can be narrowed to one of those, to one's own, or to one wedding. At a desk a day opens its list and the week stands in columns; on a phone the month has a dot for each thing and the chosen day's list under it. Each thing opens where it is looked after; nothing is added here. "On your phone" makes the private link, shown once, which can be replaced or ended. Left for later: calls and meetings (no record of them has a time yet), staff shifts and "Who's away" (Phase 4), rates to check and proposals about to end.
**Phase and references.** 2 · W-12, architecture §10 calendar row, D-341.

### Leads and Clients

### TW-10 Lead pipeline
**Purpose.** The funnel from enquiry to conversion (SPEC §2.4 "Lead pipeline, follow-up history").
**Who.** SM, SA edit; HT, PM read. **Template.** T4 board by lead status with a T1 list toggle.
**Regions.** Columns per status (new, contacted, introduction shared, demo offered, demo accessed, follow up, converted, closed); cards (name, source, guest estimate, tentative dates, destination, owner, next follow-up, demo flag, age); filters (source, owner, destination, date range); New lead (manual entry for calls and Instagram); bulk assign owner.
**Fields.** `leads`, `lead_sources`, `users`.
**Actions.** Drag between columns where permission-matrix §7 allows; open (TW-11); assign.
**States.** Unassigned new leads highlighted; stale follow-ups flagged.
**Phase and references.** 1.

### TW-11 Lead detail
**Purpose.** Everything about one lead, including the flowchart's consultation and questionnaire (W-12).
**Who.** SM, SA edit; HT, PM read. **Template.** T2 with T7 side panel.
**Regions.** Header (name, status, owner, source, next follow-up, Convert, Grant demo, Close). Tabs: Overview (contact, preference, tentative dates, destination, guest estimate, requirements, consent flags with dates and notice version); Activities (timeline: call, email, WhatsApp, meeting, consultation, demo, questionnaire, note; Add activity with next follow-up); Questionnaire (structured form stored as `questionnaire_json`; template managed in TW-93); Demo (grant: creates the demo account, user and subscription on the demo plan, shows expiry and reset; revoke); Convert (creates `client_accounts`, invites the primary contact, links the lead); Close (reason).
**Fields.** `leads`, `lead_activities`, `client_accounts`, `subscriptions` (demo).
**Actions.** Add activity; Grant demo (U-1); Convert; Close; Merge duplicate (SM picks the survivor; audited).
**States.** Converted: read-only with a link to the account. Demo expired: badge.
**Rules.** No account is created without Convert (WHY §4).
**Phase and references.** 1 · U-1, W-12 (Q3, Q10).

```text
+----------------------------------------------------------------------+
| < Leads   Meera Sharma . Follow up . Owner: Rahul        [Grant demo] |
|           Instagram . 250 guests . Jaipur . Feb 2027     [Convert] [Close]
+--------------------------------------------+-------------------------+
| [Overview] [Activities] [Questionnaire] [Demo] [Convert]             |
|                                            |  Timeline               |
|  Contact   meera@example.com . +91 98xxx   |  22 Oct Call . Rahul    |
|  Prefers   WhatsApp                        |    "Wants 3 hotels..."  |
|  Dates     14-16 Feb 2027 (tentative)      |  20 Oct Demo accessed   |
|  Guests    250                             |  18 Oct Intro shared    |
|  Consent   Marketing yes . 18 Oct . v3     |  18 Oct New (website)   |
|  Needs     "Destination wedding, ..."      |  [+ Add activity]       |
|                                            |  Next follow-up 25 Oct  |
+--------------------------------------------+-------------------------+
```

### TW-12 Client accounts
**Purpose.** All client accounts (SPEC §2.4 "account/subscription and service engagement").
**Who.** SM, SA; FA (billing); PM, RG, HL on assigned projects' accounts; HT read. **Template.** T1.
**Regions.** Columns: name, status, demo badge, primary contact, subscription status, active agreements, projects, last activity; filters; New account (from a lead or manual).
**Fields.** `client_accounts`, `subscriptions`, `service_agreements`, `wedding_projects`.
**Actions.** Open (TW-13); New account.
**Phase and references.** 1.

### TW-13 Account detail
**Purpose.** The commercial and access hub for one client.
**Who.** As TW-12 with field classes applied. **Template.** T2.
**Regions.** Tabs: Overview (name, status, is_demo, family contacts with decision-maker flags; portal logins: invite, resend, reset, disable, per-project roles via TW-33); Subscriptions (list → TW-14); Agreements (list → TW-15); Payments (inbound ledger view); Invoices (issued to this client); Projects (→ TW-32); Hotels (saved hotels and enquiries); Billing (FA, SA, CO-entered billing name, address, GSTIN: RESTRICTED-BANK); Notes (RESTRICTED-NOTES).
**Fields.** `client_accounts`, `account_contacts`, `users`, `project_members`, `subscriptions`, `service_agreements`, `payments`, `invoices`, `wedding_projects`, `saved_hotels`, `hotel_enquiries`.
**Actions.** Invite portal user (AUTH-02); Suspend account (SA, SM, with reason; refuses sign-in); Create subscription (TW-14); Create agreement (TW-15); Create project (TW-31).
**Rules.** Billing and notes tabs render only for permitted roles (W-5).
**As built (7a, D-344).** Once weddings are on, a Weddings panel lists what AMPM plans for this client, each with its days, its place and where it stands, and "New wedding" opens TW-31 with the client already chosen. A Project Manager reads no client's page (§5.2) and starts one from the weddings' list.
**Phase and references.** 1 · A-5, P-3.

### TW-14 Subscription detail
**Purpose.** Manage one subscription through its statuses (SPEC §7).
**Who.** SM, SA; FA for status after payment; SYS. **Template.** T2.
**Regions.** Plan (from TW-92), status chip with allowed transitions, dates, activation source, payments; actions.
**Fields.** `subscriptions`, `plans`, `payments`.
**Actions.** Create (choose plan; status pending_payment; invite to pay); Record manual payment (FA: amount, method, reference, evidence, the day received, never a future one; activates); Suspend and resume (SA, FA); Cancel with reason (SA, SM); Extend end date (SA, audited); Start trial (SM, on trial plans).
**States.** Each status with its explanation and what the client can see (permission-matrix §3).
**Rules.** Activation never happens without a succeeded payment row except trials (SPEC §8).
**Phase and references.** 1 · A-2, A-3 (Q2, Q3).

### TW-15 Service agreement editor
**Purpose.** Record scope, fees, terms and payment stages for any paid service (SPEC §1.2; GP-5; GP-6).
**Who.** SM, SA; HT for hotel-assistance services; PM (a) update. **Template.** T3 with a milestones table.
**Regions.** Account, project (optional), service type, linked hotel enquiry (hotel services), scope text, fee amount and structure, currency, terms version, milestones (name, due date, amount), signed document; status with actions.
**Fields.** `service_agreements`, `payment_milestones`, `documents`.
**Actions.** Send (client sees it in CP-11 or CP-09); Mark accepted offline (evidence upload); Activate; Complete; Cancel.
**States.** Sent and unanswered after N days: reminder suggestion.
**Rules.** Fee values are entered, never defaulted from code (BIZ rule 8).
**Phase and references.** 1 · U-3, U-6 (Q4, Q10).

### Hotels

### TW-20 Destinations
**Purpose.** Maintain the destination catalogue (SPEC §2.4 Hotels "Destinations").
**Who.** HT, SA edit; others read. **Template.** T1 with inline T3 editor.
**Regions.** Name, slug, region, state, country, description, status, public visibility, hero media, hotel count.
**Fields.** `destinations`, `media_assets`.
**Actions.** Add; edit; publish to the website (flag; audited).
**Phase and references.** 1.

### TW-21 Hotels list
**Purpose.** The private hotel database (SPEC §2.4 "hotel profiles"; BIZ §2.A: never public).
**Who.** HT, SA edit; all staff read. **Template.** T1.
**Regions.** Filters (destination, status, freshness: verified, stale, unverified; demo visible; public showcase; rate card status); columns (name, destination, star category, rooms, venues, last verified, rate card status, enquiries open); New hotel; Import (TW-25); bulk set demo visibility.
**Fields.** `hotels`, `hotel_verifications`, `hotel_rate_cards`, `hotel_enquiries` counts.
**Actions.** Open (TW-22); New; Import; bulk.
**Phase and references.** 1 · A-9, A-28, RK-1.

### TW-22 Hotel profile editor
**Purpose.** Maintain everything about a hotel, with verification per field group (SPEC §2.4 "rooms, venues, media, verification").
**Who.** HT, SA edit; PM, SM read; HL (a) read contacts. **Template.** T2.
**Regions.** Header (name, destination, status, freshness summary per field group with next due, Preview as client). Tabs: Profile (identity: name, destination, brand, parent group, name variants (INTERNAL), star category, status; client description, website, total rooms, facilities; Location and access panel: address, locality, city, state, PIN code, Google Maps link, latitude and longitude (staff only), then the airport, the railway station and the city centre, each with its name, distance in km and drive minutes, and access notes (highways and landmarks); Event space panel: the total in sq ft as the hotel published it, and in m² (worked out from the sq ft when that is filled, typed when it is not); Food and beverage panel: cuisine chips from configuration `hotel.cuisine_options` plus Other, and pure vegetarian, separate vegetarian kitchen and alcohol served, each Not known, Yes or No; flags demo_visible and public_showcase; Booking terms panel, seen only by AMPM (INTERNAL, D-178): full buyout for weddings (not required, required or depends), minimum rooms without a buyout, minimum nights, several functions at once (allowed, not allowed or depends) and booking notes; Internal panel with rating and notes, RESTRICTED-NOTES); Contacts (RESTRICTED-CONTACT table: each contact's name, role title, phone in E.164 and email, the primary one marked; the contact sheet adds a Primary contact switch with the hint "Making this the primary contact replaces the current one", and under the phone the form it will be saved in, such as +911234567890); Rooms (the list gives each category's unit type, size in both units and occupancy; the room sheet: name, unit type (Not set, Room, Suite, Villa, Cottage, Tent, Tent suite, Apartment or Other), view, bed configuration, room count, max occupancy, size in sq ft with its m², facilities one per line, description); Venues (the list gives each venue's type, setting, area in both units and its seated, floating and theatre capacities; the venue sheet: name, type (twelve, Other last; the five new ones are Terrace, Garden, Amphitheatre, Meeting room and Lounge), setting (Indoor, Outdoor, or Covered or semi-open; required), area in sq ft with its m², length, width and ceiling height in metres, the capacities labelled "Seated (dinner at round tables)", "Floating (standing reception or cocktails)" and "Theatre (rows of chairs)", capacity notes for a range the hotel gives, other layouts (up to 12 rows, each a name, a maximum and an optional minimum), the pre-function area in sq ft with its m², facilities one per line, description); Rate cards (list with status and validity → TW-23); Verification (log; Record verification per field group, the booking terms as `policies`, with source and notes; the next due date is computed, never typed); Media (upload, caption, order, visibility, rights status, consent source project and document; video processing status); References (past weddings with consent document and client visibility); Enquiries (→ TW-27); Projects (weddings using this hotel).
**Fields.** `hotels`, `hotel_contacts`, `hotel_room_categories`, `hotel_venues`, `hotel_rate_cards`, `hotel_verifications`, `media_assets`, `hotel_wedding_references`, `hotel_enquiries`, `project_hotels`, `configurations` (`hotel.cuisine_options`).
**Actions.** Add a hotel and Edit, one form in sections on a page of its own with Save always in reach (`/hotels-admin/new`, `/hotels-admin/[hotelId]/edit`, D-284); Record verification; Preview as client (renders CP-05 through the client serialiser); Set demo visible; Request public showcase (SM approves on TW-97).
**States.** Field group stale: red label and a "Verify now" shortcut. Media without rights: cannot be set client or public (GP-20). A food fact left Not known is saved empty, never as No. A Maps link, PIN, distance or drive time that fails its check blocks Save, with the reason on the field. So does, on the room, venue and contact sheets: a max occupancy outside 1 to 100; a thirteenth layout, a layout named twice, or a layout minimum above its maximum; a length, width or ceiling height with more than two decimal places; a venue without a setting; more than 100 facilities ("Keep to 100 facilities, one per line"), or one longer than 120 characters ("Each facility is at most 120 characters; put each one on its own line"); a phone that is not one full number (an extension, two numbers), refused with "Enter a full phone number such as +91 141 234 5678. Put an extension in the role title."
**Rules.** The preview is the only way to see what clients see; it uses the real client response model (architecture §6). The booking terms and name variants are INTERNAL: every staff reader of the profile sees them, with no extra grant, and no client view carries them; only the rating and notes need the restricted grant. The coordinates are staff-only too. The other new profile fields reach the client views only in Slice 12 of the hotel information form plan, so until then the preview does not show them. Recording a verification sets its next due date (the verified date plus `hotel.verification_policy.maxAgeDays`) and refreshes the hotel's last verified date at once. The Google Maps link must be https on a Google Maps host, and AMPM's server stores it as given and never opens it. When the destination is in India the PIN code is 6 digits, not starting with 0. Distances take one decimal place at most, from 0 to 999.9 km; drive times are 0 to 600 minutes. Units (D-178): wherever a size or an area has both units (a room's size, a venue's area and pre-function area, the hotel's event space), the m² box shows the figure worked out from the sq ft (round(sq ft × 0.09290304), the converter in `packages/core`), read-only with the hint "Worked out from sq ft"; with the sq ft empty, the m² is typed. m² stays canonical for the client filters. The venue's setting decides `is_indoor`, true only for indoor: clients see indoor or outdoor until Slice 12, so a semi-open venue shows to them as outdoor. The capacities mean what their labels say (decision 11): a range the hotel gives keeps its maximum in the capacity and the range in the notes. Lists such as facilities are one entry per line; a `|` separates entries too, and a comma never does. A hotel has one primary contact: switching it on for another contact makes that one the primary and clears the previous one in the same save (audited), which needs the contacts update permission as well. Phones are saved in E.164, India by default, and an extension goes in the role title; a phone saved before Slice 3 in another form is kept until someone edits it. The five new venue types reach clients now; the other new room and venue fields reach the client views in Slice 12, so until then the preview does not show them.
**Phase and references.** 1 · A-9, A-27, GP-20 (Q9), D-178, decision 11 of the hotel information form plan (capacity meanings).

```text
+----------------------------------------------------------------------+
| < Hotels   The Lake Pavilion . Udaipur . Active   [Preview as client]|
|  Profile 14 Oct, due 12 Jan . Policies 14 Oct, due 12 Jan            |
|  Rooms 14 Oct . Rates STALE 2 Jul . Media 1 Sep [Record verification]|
+----------------------------------------------------------------------+
| [Profile] [Contacts] [Rooms] [Venues] [Rate cards] [Verification]    |
| [Media] [References] [Enquiries] [Projects]                          |
+------------------------------------------+---------------------------+
|  Location and access                     |  Booking terms            |
|  Lake Road . Old City . Udaipur          |  Seen only by AMPM        |
|  Rajasthan . PIN 313001                  |  Full buyout     Depends  |
|  Maps link  https://maps.app.goo.gl/...  |  Min rooms, no buyout 60  |
|  Lat 24.576000  Long 73.680000 (staff)   |  Min nights       2       |
|  Airport      22.5 km   40 min           |  Functions at once        |
|  Railway       4.0 km   15 min           |                   Allowed |
|  City centre   1.5 km   10 min           |  Notes "Buyout above 300  |
|  Event space  2,400 m2 . 25,833 sq ft    |  guests."                 |
|                                          +---------------------------+
|  Food and beverage                       |  Internal (HT, SA)        |
|  [x] Indian [x] Continental [ ] Asian    |  Rating  4 / 5            |
|  [x] Jain food on request   [ ] Other    |  Notes "Sales contact     |
|  Pure veg  No . Veg kitchen  Yes         |  slow in Dec."            |
|  Alcohol served  Not known               |                           |
+------------------------------------------+---------------------------+
```

The venue sheet on the Venues tab (synthetic values; the m² boxes are read-only while a sq ft figure is filled):

```text
+----------------------------------------------------------------------+
|  Edit venue . Example Hills Retreat                [Cancel] [Save]   |
+----------------------------------------------------------------------+
|  Name     Example Ballroom                                           |
|  Type     [Ballroom              v]  Setting  [Indoor            v]  |
|  Area     5000 sq ft     465 m2  Worked out from sq ft               |
|  Length   30.50 m    Width   15.25 m    Ceiling height   6.00 m      |
|  Pre-function area   1000 sq ft     93 m2  Worked out from sq ft     |
|  Seated (dinner at round tables)               300                   |
|  Floating (standing reception or cocktails)    450                   |
|  Theatre (rows of chairs)                      400                   |
|  Capacity notes  Floating 400 to 450 with the foyer open             |
|  Other layouts   Classroom          max 120                          |
|                  U-shape   min 30   max 40          [+ Add layout]   |
|  Facilities      Stage                                               |
|  (one per line)  Dance floor                                         |
+----------------------------------------------------------------------+
```

### TW-23 Rate card editor
**Purpose.** Indicative commercials with verification (GP-8, A-9).
**Who.** HT, SA. **Template.** T3 with an items table.
**Regions.** Name, validity, currency, status; items (type, room category or venue, amount, unit, minimum quantity, inclusions, client visible); source and internal notes (RESTRICTED); Mark verified (requires a verification row: verifier, source, date).
**Fields.** `hotel_rate_cards`, `hotel_rate_items`, `hotel_verifications`.
**Actions.** Save; Mark verified; Retire; Duplicate for the next season.
**Rules.** A card cannot be verified without a verification record; stale is set by the job, not by hand. An item prices one of this hotel's own room categories or venues, or neither, never both (a room or venue of another hotel is refused, AC-04.10). Rates imported from a spreadsheet arrive in draft cards, hidden (TW-25).
**Phase and references.** 1 · A-9 (Q9), D-184.

### TW-24 Verification queue
**Purpose.** What needs re-checking, by due date (SPEC §8 stale rule).
**Who.** HT, SA. **Template.** T1.
**Regions.** Rows per hotel and field group (profile, rooms, venues, rates, availability, media, contacts, and policies for the booking terms): last verified, by whom, due date, status; bulk "Record verification" for a hotel; filters by destination and field group.
**Fields.** `hotel_verifications`.
**Actions.** Record verification; open hotel.
**Rules.** The due date is `next_due_at`, which the server computes when the verification is recorded (the verified date plus `hotel.verification_policy.maxAgeDays`); staff never type it. Recording one also refreshes the hotel's last verified date at once, in the same transaction.
**Phase and references.** 1 · AC-04.3, D-178.

### TW-25 Hotel import
**Purpose.** Load hotels, rooms, venues and rates from spreadsheets, one CSV template per kind (GP-22, RK-1, D-181). Hotels, Rooms and Venues since Slice 3 of the hotel information form plan, Rates since Slice 4.
**Who.** HT, SA, and any custom role holding a kind's create key: the hotel profile create key for Hotels, the rooms and venues create key for Rooms and Venues, the rate cards create key for Rates. The kind picker offers only the kinds the user may import, and rows are checked against the keys they need (see Rules). **Template.** T3 wizard.
**Regions.** Kind picker (Hotels, Rooms, Venues, Rates); Download template (the chosen kind's header row, built in the app from the core template, marked as UTF-8 for Excel) with the kind's column help (its required columns and how its cells read); choose a CSV UTF-8 file of up to 5 MB and 2,000 rows, uploaded as the raw file; a short guide (fixed headers, a blank cell keeps the value, list entries separated by `|`, yes-or-no cells for Hotels; for Rooms and Venues, option cells in any case, sizes in the unit the hotel published, one number per capacity, layouts written `Name: max` or `Name: min-max`; for Rates, amounts in rupees with the upper bound of a range in its own column, rates loading only into draft cards and starting hidden from clients); the preview report: the counts (to create, to update, unchanged, rejected, and for Hotels any new destinations and images importing would add), then the rows that would create or update (line number, the hotel's web address, for Rooms and Venues the room or venue name, for Rates the card name, the item's type and its room or venue, and the columns that would change) and the rejected rows (line number, column and reason), up to 20 of each, the rest in the download; unchanged rows are only counted; the note "A preview can be imported for 24 hours"; once the CSV is edited, the report is marked as the previous CSV's; Download error report (named Download report when no row is rejected: the whole report as a CSV, every row with its outcome); Import; job status.
**Fields.** `import_jobs` (the preview's report and its planned rows), `hotels`, `destinations`, `hotel_room_categories`, `hotel_venues`, `hotel_rate_cards`, `hotel_rate_items`, `media_assets` (pending images by reference, Hotels only).
**Actions.** Choose the kind; Download template; Validate (a preview: nothing changes but its import job, which keeps the report and the planned rows); Download error report, or Download report; Import (imports that preview by its job id; the file is not sent again).
**States.** The staff member's access not read yet (loading), or not readable (an ended session or no network: sign in or retry, never the role denial); no file yet; checking, the kind held until the answer comes; report with every row valid; report with rejected rows (Import still loads the valid ones); report with nothing to create, update or register (Import disabled); Import locked after a change of kind, an edit to the CSV or a finished import, until Validate runs again; imported, with the counts and the per-row report, any row changed since the preview among the rejected ("Changed since preview; validate the file again"); preview no longer importable (older than 24 hours, replaced by a newer preview of the kind, already imported, or not found), or an import that another change raced for a web address (it wrote nothing): the validated state is cleared and the reason shown, and the way on is Validate; file refused whole (larger than 5 MB or 2,000 rows, no data rows under the header, a header the kind's template does not have, a required column missing: `destinationSlug` and `name` for Hotels, `hotelSlug` and `name` for Rooms and Venues, `hotelSlug`, `cardName` and `itemType` for Rates), with the reason.
**Rules.** Headers are fixed per kind, with no column mapping: a header the template does not have refuses the file, and a file may carry any subset of the template's columns as long as it has the kind's required ones. On an existing hotel, room or venue a blank cell leaves the value unchanged, so a re-import never clears or resets anything; a hotel's status and its demo and showcase flags change only when their cell is filled, or when the row creates the hotel (as a draft, out of the demo, not showcased). *Hotels.* A row whose web address belongs to a deleted hotel is a row error, never a failed file. A row moves a hotel to another destination only when its slug cell names the hotel; a web address made from the name that belongs to a hotel elsewhere is a row error. The preview compares a cell only with values the uploader may read. *Rooms and Venues.* A row names its hotel by web address (`hotelSlug`); one that names no hotel, or a deleted one, is a row error. A row matches the hotel's room or venue of the same name, ignoring case, spacing and how an accent is encoded, and updates it in place: an import never renames, deletes or recreates a room or venue, since rate items point at them, and the name of a deleted one creates a new one. Two rooms or venues of the hotel sharing a name are a row error until one is renamed on TW-22; the same name twice in a file is an error on the second line. A new venue needs `venueType` and `setting`. Option cells take any case, spaces and hyphens read as underscores (`Meeting room`, `Semi-open`). A capacity cell takes one number: a range is refused with "Use one number; put the range in capacityNotes". A filled sq ft cell gives the m² (round(sq ft × 0.09290304)) and replaces an m² in the same row; an m² alone on a size stored in sq ft becomes the published figure and clears the sq ft. Contacts are never imported. *Rates.* A row names its hotel by web address, its rate card by name and its item by type and the room or venue it prices; a card the file names that does not exist is created as a draft, an existing draft card takes the rows, and a verified or stale card refuses them (an import never touches a priced card). Items match within the card by type and room or venue, are created hidden from clients and never change visibility; a new item needs its amount and unit. Card dates are set only when the import creates the card, from the first of its rows that can be imported; on any other row a filled date that differs from the card's is a row error. Amounts are rupees with at most two decimals, a range's upper bound in `amountMax`. *Permissions.* Each row is checked on the key its own screen asks, or it is an error: for Hotels, changing an existing hotel (its cells, destination or images) needs the profile update key, a destination the file creates the destinations create key, an image the media create key, and a filled internal rating or notes cell the internal rating and notes key; for Rooms and Venues, a new room or venue needs the rooms and venues create key, a changed one the update key, and a row that names an existing room or venue the rooms and venues read key, without which it is an error with one reason; for Rates, a new card or item needs the rate cards create key, a changed item the update key, a row naming an existing card the rate cards read key and a row naming a room or venue the rooms and venues read key, each without which it is an error with one reason, so the report never says whether a cell matches a row the uploader cannot read. *Import.* Only the person who validated the file may import its preview, within 24 hours and once; a newer preview of the same kind by the same person replaces the older ones. Import checks the uploader's keys again and plans each row again against the catalogue as it is then: a row is refused, and the other rows load, when a value the import compares changed on its hotel, room or venue since the preview, when what it was to create now exists, or when what it was to update was deleted or renamed, or its hotel deleted (a Rooms or Venues row that was to create in a hotel deleted since keeps its deleted-hotel error on `hotelSlug`); for Rates, also when the draft card a row was to add an item to was verified, turned stale, retired, re-dated, deleted or renamed, or now holds that item, or the card a row was to create now exists or lost the row that made it in the preview. Recording a verification is not a change. *Reporting.* A row that changes nothing writes nothing and no audit event, though a hotel row's `imageRef` may still register a new pending image, counted in images registered; the preview counts the images importing would register (those not registered yet), so a file that only adds images can be imported; a run that writes nothing says nothing was imported. The report names the columns that change, never their values, and the downloaded report keeps a cell that starts with `=`, `+`, `-` or `@` as text. Imported rates are unverified until a verification row exists.
**Phase and references.** 1 · A-9 (Q9), D-178, D-181, D-184 · [engineering/hotel-import.md](engineering/hotel-import.md).

### TW-26 Enquiry queue
**Purpose.** All hotel assistance requests by status (SPEC §2.4 "enquiries, visits and negotiations").
**Who.** HT, SA edit; SM read; PM (a). **Template.** T4 board by enquiry status with a T1 list toggle.
**Regions.** Cards (account, hotel, dates, guests, rooms, services requested, owner, age, agreement status); filters (hotel, owner, account, dates, chargeable services); bulk assign.
**Fields.** `hotel_enquiries`, `hotel_enquiry_events` (first row for services), `service_agreements`.
**Actions.** Assign; open (TW-27); transition where §7 allows.
**States.** Unassigned submitted enquiries highlighted; chargeable services without an agreement flagged (U-3).
**Phase and references.** 1 · U-3.

### TW-27 Enquiry detail
**Purpose.** Run an enquiry end to end while keeping internal work internal (SPEC §12).
**Who.** HT, SA edit; PM (a); SM read; FA amounts. **Template.** T2 with T7 timeline.
**Regions.** Header (account, hotel, dates, status with transition control, owner, agreement link, Preview as client). Tabs: Timeline (events with an Internal badge; status changes; a composer with three kinds of entry: Hotel's reply, Negotiation note, Update for the client. A hotel's reply has two boxes: What the hotel said, in the internal panel and never sent to the client, and Tell the client, optional, which is what the client reads of it); Request (the client's fields and services requested); Internal notes (RESTRICTED-NOTES); Site visits (schedule, attendees, internal outcome, client feedback); Proposals (versions → TW-28); Booking (milestones with due, done, amount, contract, document); Agreement (create or link TW-15 when chargeable services are requested); Budget (linked budget lines when a project exists).
**Fields.** `hotel_enquiries`, `hotel_enquiry_events`, `site_visits`, `hotel_proposals`, `booking_milestones`, `service_agreements`, `budget_lines`.
**Actions.** Add to activity (a hotel's reply, a negotiation note or an update for the client); add, edit or remove the internal note; Schedule visit; New proposal; Add milestone; Transition status (guards: confirmed needs a done confirmed milestone and a signed contract); Close with outcome; Preview as client (CP-09).
**States.** Awaiting hotel beyond N days: nudge. Proposal shared and unanswered: reminder action.
**Rules.** The internal badge is unmistakable; the preview proves what the client sees. The server keeps a hotel's reply and a negotiation note from the client whatever the request says, so a private rate cannot be shared by a wrong choice; the client's words are saved beside the reply as an update of their own. Telling the client notifies every client login on the account once and, while the enquiry waits for the hotel, moves it to Response received; a reply kept to staff does neither. A closed enquiry takes no new entry.
**Phase and references.** 1 · U-3, A-4 (Q4), D-261.

```text
+----------------------------------------------------------------------+
| < Enquiries  Sharma . Rambagh Palace . 14-16 Feb 2027                 |
|   Negotiating v   Owner: Priya   Agreement: Negotiation (active)      |
|                                                  [Preview as client]  |
+------------------------------------------+---------------------------+
| [Timeline] [Request] [Internal notes] [Site visits] [Proposals]       |
| [Booking] [Agreement] [Budget]           |  Add to activity          |
|  22 Oct  INTERNAL  Negotiation note       |  (Hotel's reply) (Note)   |
|          "Hotel will drop lawn rental to  |  (Update for the client)  |
|           5.5L if 120 rooms confirmed"    |  INTERNAL                 |
|  21 Oct  Client-visible  Update from AMPM |  What the hotel said      |
|          "Your dates are free. The hotel  |  [                      ] |
|           will hold them until 31 Oct."   |  Tell the client          |
|  21 Oct  INTERNAL  Hotel responded        |  [                      ] |
|          "Free, held to 31 Oct, net rate" |         [Cancel] [Save]   |
|  20 Oct  INTERNAL  Sent to hotel          |                           |
|  19 Oct  Client-visible  Submitted        |                           |
+------------------------------------------+---------------------------+
```

### TW-28 Hotel proposal editor
**Purpose.** Prepare and share a negotiated offer with separate client and internal totals (A-4).
**Who.** HT, SA; PM (a) share; FA read. **Template.** T5 staff side.
**Regions.** Version timeline; line items (type, description, quantity, unit amount, total, client visible); client total (computed from visible lines); Internal panel (internal total, commission basis, margin; RESTRICTED-FINANCE); validity; document; approval status.
**Fields.** `hotel_proposals`, `hotel_proposal_lines`, `approvals`.
**Actions.** Save draft; Share (creates the approval, notifies approvers); New version (supersedes); Record decision on behalf with evidence (PM (a), SA); Withdraw.
**Rules.** Shared versions are immutable; the internal panel never appears in Preview as client.
**Phase and references.** 1 · A-4, P-9 (Q4, Q5).

### Weddings

### TW-30 Projects list
**Purpose.** All weddings the user may see (SPEC §2.4 Weddings).
**Who.** SA, SM, HT, FA all; PM, CD, VC, RG, HL assigned. **Template.** T1.
**Regions.** Columns (code, name, account, dates, destination, status, lead, pending approvals, overdue tasks, readiness summary); filters (status, lead, month, destination); New project (TW-31).
**Fields.** `wedding_projects`, `approvals`, `tasks`, `functions`.
**Actions.** Open (TW-32); New.
**Phase and references.** 2.

### TW-31 Create project wizard
**Purpose.** Create the wedding record with the minimum mandatory fields (SPEC §5, BIZ rule 2; U-6).
**Who.** SA, SM, PM. **Template.** T3 wizard, three steps.
**Regions.** Step 1 Basics (account, name, dates with tentative flag, destination optional, primary hotel optional from the account's enquiries, guest estimate optional, project lead, time zone and currency defaults, linked service agreement optional). Step 2 Members (staff with project roles; client users from account contacts with client role, finance and approval flags, invite). Step 3 Review (back-fill summary: saved hotels, enquiries and agreements that will link; checklists to be created; Create).
**Fields.** `wedding_projects`, `project_members`, `project_hotels`.
**Actions.** Create (code generated; status setup; back-fill; checklists; notifications).
**Rules.** Only name, account, dates and lead are mandatory (field matrix).
**Phase and references.** 2 · U-6, A-5, A-18 (Q5, Q10, Q18).

### TW-32 Project dashboard
**Purpose.** The single source of truth per wedding (SPEC §3 "Wedding project", §2.4 "Project dashboard").
**Who.** Project members and the all-record roles; cards per permission. **Template.** T6 with a project header used by every project screen.
**Regions.** Header (code, name, account, dates, destination, status with transition control and guard messages, lead, project switcher). Cards: Members; Functions timeline with readiness chips; Pending client approvals with age; Overdue tasks; Budget snapshot (client view totals; internal totals and margin for permitted roles in a separate panel); Open client requests; Guests (invited, attending, no response); Rooms (blocked, allocated); Alerts (unpaid milestones, unconfirmed vendors, failed invitations, readiness blocked, incidents open); Recent activity.
**Fields.** `wedding_projects`, `project_members`, `functions`, `approvals`, `tasks`, `budget_lines`, `client_requests`, `guest_function_attendance`, `room_blocks`, `room_allocations`, `payment_milestones`, `vendor_assignments`, `invitation_recipients`, `checklists`, `incidents`, `audit_events`.
**Actions.** Transition status (guards from permission-matrix §7); Put on hold with reason; Open any card.
**States.** Setup: a checklist of what to configure next. Live: the header turns into a live banner with a link to TW-76. Closure: progress of the closure checklist.
**Rules.** Internal finance panel only for FA, SA, PM (a). The large changes still to look at stand first on the page: what changed, from what to what, who made it, who has still to look, and the reader's own task (D-327); the list of weddings counts them.
**As built (6a, D-340).** The alerts are a panel, "What is late", over the large changes: late tasks, what the family has not paid by its day, and the vendors who have not signed though the day is near, a row for each. A row opens the task, the milestone or the vendor when there is one, and the list when there are more. Failed invitations, readiness and incidents join with their slices.
**Around the day (5a of Phase 4, D-419).** Beside "Put on hold": "Mark as ready" while the wedding is getting ready, "Go live" once it is ready, and "Take it back" for one step back with a reason. The family is not told of these; the team is.
**Phase and references.** 2 · W-5, P-3, D-327, D-340.

```text
+----------------------------------------------------------------------+
| < Weddings  AMPM-2027-014 . Aarav & Meera . Sharma account            |
|   Planning v . 14-16 Feb 2027 (tentative) . Jaipur . Lead: Priya      |
+----------------------------------------------------------------------+
|  Functions              Approvals (3)        Overdue tasks (2)        |
|  Mehendi  14 Feb  ready |  Decor v2  3 days   |  Vendor contract      |
|  Sangeet  14 Feb  in pr.|  Sangeet menu v1    |  Confirm mandap       |
|  Ceremony 15 Feb  not s.|  Invitation v3      |                       |
|  Reception 16 Feb not s.|                     |                       |
+-------------------------+---------------------+-----------------------+
|  Budget (client view)   |  Internal (FA, SA, PM)  |  Guests           |
|  Est 1,20,00,000        |  Cost est  68,00,000    |  412 invited      |
|  Approved 86,50,000     |  Margin    18,50,000    |  298 attending    |
|  Billed 25,00,000       |                         |  70 no response   |
+-------------------------+-------------------------+-------------------+
|  Alerts: 1 milestone unpaid . 3 invitations failed . 2 vendors unconfirmed
+----------------------------------------------------------------------+
```

### TW-33 Project settings and members
**Purpose.** Facts, membership, access and the identity-capture switch.
**Who.** SA; PM (a); SM for client users. **Template.** T2.
**Regions.** Facts (name, dates, tentative, destination, hotels with roles, external venues with contacts (RESTRICTED-CONTACT), guest estimate, time zone, currency, hold reason); Access window default from TW-95; Members (staff: project role; client users: client role, finance flag, approval flag, invite new); Access (client access window after closure); Guest data (identity capture enabled, purpose text shown to guests, travel information requested: yes, no, by tier); Danger zone (on hold, reopen by SA).
**Fields.** `wedding_projects`, `project_members`, `project_hotels`, `external_venues`, `configurations` scope project.
**Actions.** Save; Invite; Remove member (audited); Toggle identity capture (W-9).
**Identity documents, as built (7a, D-392).** On the People tab, "Change" beside one of the RSVP team has "Let them open identity documents" for the Super Admin, and the row then says "Opens identity documents". It is there while the guests are switched on. "How guests are asked", on the guest list, has "Ask for an identity document": the Super Admin turns it on, where AMPM's store for them is set up, and whoever sets the rest may turn it off.
**Phase and references.** 2 · A-5, A-8, A-18, A-23 (Q5, Q8, Q18, Q23).

### TW-34 Functions list and editor
**Purpose.** Create and order the wedding's events (SPEC §3 "Functions").
**Who.** PM (a), SA edit; CD, HL limited fields; others read. **Template.** T1 with inline T3.
**Regions.** Rows (name, type, date, times, venue kind and venue, guest estimate, status, readiness chip); editor (fields per field matrix; venue picker from project hotels' venues or external venues).
**Fields.** `functions`, `function_types`, `hotel_venues`, `external_venues`.
**Actions.** Add; edit; cancel with date; reorder by date.
**Rules.** Readiness is derived and read-only here.
**Phase and references.** 2 · A-26, AM-2.

### TW-35 Function workspace
**Purpose.** Everything about one function for staff (SPEC §2.4 "function workspaces").
**Who.** Project roles per tab permissions. **Template.** T2.
**Regions.** Tabs: Overview; Programme (client-visible items editor, publish); Run-of-show (→ TW-73); Vendors (assignments for this function → TW-38); Design (items → TW-40); Menu (menu, versions, items, headcount panel with expected and guaranteed counts, share and approval); Production (→ TW-64); Artists (→ TW-64); Readiness (checklist → TW-74); Guests (invited list and attendance counts); Staffing (shifts → TW-72); Incidents (→ TW-75).
**Fields.** As the linked screens plus `function_programme_items`, `menus`, `menu_versions`, `menu_items`, `menu_headcounts`.
**Actions.** Per tab.
**The menu, as built (4a and 4b, D-378, D-379).** Menus is a tab of the wedding, /weddings/[projectId]/menus, with a card for each and those put away folded below; each opens at /weddings/[projectId]/menus/[menuId] and stands on its function's page too, both only while the `guests` switch is on. There is no board, so the page reads as the family's does (App-Menu, Portal-Menu). A menu is for one function and is worked on in versions as a design is (TW-40): courses, and in each its dishes with a green or a red mark, Jain, vegan, gluten free, contains nuts, and "live counter". The PM, the VC and the SA write; the PM and the SA show a version to the family, take it back, put a menu away. Beside the dishes stand the function's own numbers, counted from the guests' answers when the page is read; who cooks, the hotel or a vendor of the wedding; and, for whoever has a part in the budget, what a plate costs and the line it is paid from. The family is asked to answer by the function's day at the latest. A draft takes its dishes a course at a time, one on each line; the marks, the course and the place of a dish are on its own form. What is new or changed since the version before carries a gold "New" or "Changed", and what is gone is named in a line. The page warns when guests who eat Jain or vegan food come and no dish is marked for them, and never stops the sharing for it.
**Phase and references.** 2 to 4.

### TW-36 Budget workbook
**Purpose.** Estimate, approvals, commitments, actuals, internal cost and variance in one grid (SPEC §3 "Budget/finance", §9 variance).
**Who.** PM (a), FA, SA edit; VC vendor lines; HT hotel lines; CD, HL read client columns. **Template.** T1 grid with grouped rows.
**Regions.** Summary bar (client totals; internal totals and margin only for permitted roles, in a visibly separate band); grid grouped by category and function: title, status, estimate, approved, actual (client columns), internal cost estimate, internal cost actual, margin (internal columns, present only for permitted roles), client visible toggle, approval, links (proposal, contract, invoices, cost entries); filters; Add line; Propose (request approval); Import lines from an accepted proposal; Variance view; Export (audited, class-filtered).
**Fields.** `budget_lines`, `budget_categories`, `approvals`, `vendor_proposals`, `hotel_proposals`, `contracts`, `invoices`, `cost_entries`.
**Actions.** As listed; open a line (TW-37); approved amounts are locked and change only through a change request (flow 6).
**States.** Asking the family about amounts that go beyond the limits says so before it is sent, and one that moves the whole budget further than a Project Manager may decide is left to a Super Admin (R18). The large changes about money that are still to look at stand above the lines (D-327).
**Rules.** Internal columns are omitted from the response for roles without the finance class (W-5).
**Phase and references.** 2 · A-4, A-25, P-3 (Q4, Q25), D-327.

```text
+----------------------------------------------------------------------+
|  Budget . Aarav & Meera                  Client: Est 1,20,00,000      |
|  Approved 86,50,000 . Billed 25,00,000   | Internal: Cost 68,00,000  |
|                                          | Margin 18,50,000 (21 %)   |
+----------------------------------------------------------------------+
|  Category/Function  Item          Status    Estimate  Approved | Cost est | Vis
|  v Venue                                                                 |
|    All        Rambagh Palace     Approved  40,00,000 38,50,000 | 34,00,000 | x
|  v Decor                                                                 |
|    Sangeet    Stage and florals  Approved  12,00,000 11,00,000 |  8,20,000 | x
|    Reception  Mandap, lighting   Proposed  15,00,000     -     | 11,00,000 | x
|  v Catering                                                              |
|    Reception  Dinner 450 plates  Approved  20,25,000 20,25,000 | 17,10,000 | x
|  [+ Add line] [Propose selected] [Import from proposal] [Variance] [Export]
+----------------------------------------------------------------------+
```

### TW-37 Budget line detail
**Purpose.** One line and everything linked to it.
**Who.** As TW-36. **Template.** T2.
**Regions.** Fields; linked vendor assignment or hotel enquiry; proposals and versions; contract; invoices (issued and received); cost entries (FA, RESTRICTED-FINANCE); approval history; change requests; internal notes.
**Fields.** `budget_lines` and linked tables.
**Actions.** Edit per permission; Request approval; Add cost entry (FA, PM, VC, HT per matrix).
**Phase and references.** 2.

### TW-38 Vendor assignments for a project
**Purpose.** Present options, record decisions and track delivery per category (SPEC §3 "Vendors", BIZ Step 8).
**Who.** VC, PM (a), SA edit; CD, HL read; FA read. **Template.** T4 board per category and function (columns: option, shortlisted, selected, contracted, delivering, completed; declined and cancelled collapsed).
**Regions.** Present options (pick vendors from the master with an availability check for the function dates; sets presented_at); cards (vendor, function, scope, client decision chip, proposal status, contract status, deliverables progress); actions per card.
**Fields.** `vendor_assignments`, `vendors`, `vendor_availability`, `vendor_proposals`, `contracts`, `vendor_deliverables`.
**Actions.** Present; Record client decision on behalf with evidence (PM (a), SA); New proposal (TW-39); Contract (TW-63); Cancel with reason.
**States.** Vendor booked elsewhere on the date: warning on present.
**Rules.** Fewer than five options never blocks presenting (SPEC §12).
**As built (4c, D-330).** The wedding's Vendors tab, /weddings/[projectId]/vendors: a card for each kind of work instead of a board of columns, with chips that count them, and those turned down or taken off folded below. Vendors are added first, several at once, for one function or the whole wedding, and sent after, all or none; one can't be sent before somebody has written what it would do. The picker says whether each is free on the days, and a warning stops nothing. One vendor's page is /vendors/[optionId]: what it would do, its days, the family's answer with the message that shows it, whom to ring, and the team's notes. The Vendor Coordinator writes down interest, a shortlist or a no; a yes is the Project Manager's or the Super Admin's to write down.
**As built (4d, D-332).** From 768 up each kind of work is a table with what the family pays, the vendor's latest quote and the margin, the last two for those who may know AMPM's costs; a phone says the same in words. "Our pick" marks one vendor for each work, and the family reads it.
**As built (4e, D-333).** "Remind them" sends the family one message about every vendor they have still to choose, once a day at most and never the day a vendor was sent. A vendor's page has "With the family": one conversation for each vendor, whatever its prices have been, which the family reads and writes in too. Who waits for a reply shows "They wrote" on the list and on the page.
**As built (4f, D-335).** A vendor's page has what they bring and the papers with them (TW-63). A vendor with a signed contract can't be taken off the wedding until the contract is ended, and the page says so. Under the contact, the Vendor Coordinator or the Super Admin can show it to the family, or stop.
**Phase and references.** 2 · P-9 (Q5).

### TW-39 Vendor proposal editor
**Purpose.** Draft, share and version proposals with client and internal amounts (A-4).
**Who.** VC, PM (a), SA edit; FA read. **Template.** T5 staff side.
**Regions.** Title, client description, inclusions, client amount, currency, document; Internal panel (internal cost, margin, linked raw quotes; RESTRICTED-FINANCE); version timeline; approval status; thread with the internal toggle.
**Fields.** `vendor_proposals`, `vendor_quotes`, `approvals`, `comments`.
**Actions.** Share; New version; Record decision on behalf; Withdraw.
**Rules.** Shared versions immutable; Preview as client renders CP-27.
**As built (4d, D-332).** No page of its own: a panel, "What the family pays", on the vendor's page of the wedding (/weddings/[projectId]/vendors/[optionId]), with the newest version, where it stands in words, and every earlier one below with what the family said of it. A version is written and changed in a sheet: what it is for, the price, what is in it, a last day, and boxed as AMPM's own the quote it is built on, the cost and the margin. Sharing asks where the price goes in the budget, a line it has or a new one, and by when an answer is wanted. The Project Manager and the Super Admin write a yes or a no down from the same panel. A document is optional. The comments and "Preview as client" join with CP-27 (4e).
**Phase and references.** 2 · A-4, P-9 (Q4, Q5).

### TW-40 Design items and versions
**Purpose.** Creative work with versions, internal review and client approval (SPEC §3 "Creative/approvals").
**Who.** CD (a), PM (a), SA edit; VC, HL, RG read. **Template.** T1 list with a T5 detail.
**Regions.** List (category, function, title, brief, owner, status, client visible); detail: brief, version timeline, upload files per version, internal review thread (internal by default), Share version (creates approval), client comments with pins, approval history.
**Fields.** `design_items`, `design_versions`, `media_assets`, `comments`, `approvals`.
**Actions.** New item; Upload version; Share; New version from feedback; Archive.
**Rules.** Client sees only shared versions and client-visible items.
**As built (5a, D-336).** A tab of the wedding, /weddings/[projectId]/designs (board Admin-Designs): the design the family has had longest, large, then a card for each other one with its picture, its version and where that stands. Those put away are folded under them. Each design has a page, /designs/[designId]: the pictures of the version looked at, beside where it stands with the family, what it shows, and what comes next; a tab for each version; the details, the brief, and the team's notes on that version. The brief and the notes are boxed as AMPM's own. A version is up to 12 pictures, each with a caption and whether AMPM may use it, and a draft can't be shared until every one is checked and cleared. Once shared, nothing in it changes. AMPM can take it back, or add the next version. The CD, the PM and the SA do all this; only the CD and the SA delete, and only what the family never saw. The client's comments and their pins join with CP-29 (5b).
**As built (5b, D-337).** "What the family says" stands beside the pictures of the version talked about, with the same numbers on the picture as the family sees. Each comment nobody has answered says so, and "Answer Rhea" is the page's one gold button while one waits, unless the family has asked for a next version. The team can also write to the family about all of it. The list and the cards count the comments that wait. The CD, the PM and the SA read and write; for the others there is no conversation. The team's own notes stay apart, boxed.
**Phase and references.** 2 · A-20.

### TW-41 Invitations editor and distribution
**Purpose.** Invitation versions and their sending (SPEC §3 "Invitations/RSVP").
**Who.** CD (a), PM (a) design; RG (a) distribution; SA. **Template.** T2.
**Regions.** Invitation (type, title, design item link, channels, versions with content media and message text, approval status). Distribution (RG): choose approved version, channels, schedule; recipients table (household, channel, status, sent, delivered, opened, provider reference, token status) with resend and revoke; counts; failures create follow-up tasks.
**Fields.** `invitations`, `invitation_versions`, `invitation_recipients`, `rsvp_tokens`.
**Actions.** Share version for approval; Schedule send; Send now; Resend failed; Revoke and reissue token.
**Rules.** Sending requires an approved version and opt-in for WhatsApp recipients (U-10); channel templates come from TW-94.
**As built (5c, D-338).** The versions and the family's yes; the distribution is Phase 3. A tab of the wedding, /weddings/[projectId]/invitations: a card for each, with its picture, how it is meant to go out and where it stands, and those put away folded under them. Each has a page, /weddings/[projectId]/invitations/[invitationId]: the pictures of the version looked at beside its words and what comes next, a tab for each version, the details, and a card that says nothing goes to the guests yet. The words are the same for everyone or one text for each side, and a version can't be shared until they are whole. Pictures are not needed to share it, but every one there is must be checked and cleared. A new version begins with the words before it, and may begin with the pictures of that version or of the design the family agreed to. The CD, the PM and the SA write, share, take back and put away; the RG changes the words of a draft and the details; only the SA deletes, and only what the family never saw. No notes and no conversation: what the family wants changed it says with its answer.
**The reminders, as built (3c, D-375).** Under "Sent so far" a card says whether reminders go by themselves: which one, whose words the others read, how often, and on which day the next one goes to how many homes. The RSVP team and the SA switch them on by choosing a reminder the family said yes to, and another one for homes that read Hindi if there is one, and stop them with one press. The PM reads the card. How often they go is AMPM's setting `guests.reminders`: 7 days after the invitation, twice, and a call 2 days later unless told otherwise. A batch they made says "by itself" where the others have a name.
**The sending, as built (3a and 3b, D-372, D-373).** Under the invitations the tab shows "Sent so far", a row for each batch: whom it went to, how, how many homes, how much of it was opened and where it stands. "Send the next batch" is the page's gold button once the family said yes to one, for the RSVP team and the SA; it opens /weddings/[projectId]/invitations/send. There somebody chooses which invitation, who gets it, how, in which language and when, reads the words, and may have the message sent to themselves. A batch has a page, /weddings/[projectId]/invitations/sent/[batchId]: its figures, every home with where its message is, "Send the failed ones again" and "Call off the rest". An invitation's own page shows its batches and a way to send it. The PM reads all of it and sends nothing. Before it sends, the RSVP team sees how many households get it by email, by WhatsApp and by hand, how many cannot be reached, have it already or are asked to nothing, and can have the message sent to themselves. Nothing leaves between 21:00 and 09:00. A batch can be called off until its last message has left, and what failed can be tried again. No tasks are made of failures: they stand in the batch until somebody deals with them.
**Phase and references.** 2 and 3 · A-7, A-11, AM-12.

### TW-42 Client requests queue and detail
**Purpose.** Handle questions, change requests and support with impact tracking (A-20, A-21, A-25).
**Who.** PM (a), SA decide; assigned staff respond; others per matrix. **Template.** T1 with T7 detail.
**Regions.** Queue on the wedding's Requests tab and, for every wedding, under Weddings: To answer, Yours, With the family, To do, Finished; title, requester, when, what it is about, status, who has it. At a desk the chosen one opens beside the wedding's list; elsewhere each has its page (D-321). Detail: what both sides said; status, kind, about, who has it, who answered, who wrote it down; one box for the words with the actions its status allows; notes only the team sees; and for a change, what it would cost, on which line of the budget, and how far that goes (D-327).
**Fields.** `client_requests`, `comments`, `tasks`.
**Actions.** Take; give to someone; correct title, kind and subject; ask back, answer, say yes or no, mark done, close; write to the family without moving it; write one down for them (PM (a), SA); say what a change costs, before the yes; open its line of the budget, after it. A yes beyond the limits gives out the tasks to look again by itself, and a very large one is the Super Admin's to say (D-327).
**Phase and references.** 2 · A-25 (Q25), D-320, D-321, D-327.

### TW-43 Approvals tracker
**Purpose.** Every approval in a project and its age (SPEC §9 "approval tracker").
**Who.** PM (a), SA; requesters see their own. **Template.** T1.
**Regions.** Rows (type, record, version, requested by and on, required decisions, decisions so far, status, age); filters; Remind; Record decision on behalf with evidence (PM (a), SA).
**Fields.** `approvals`, `approval_decisions`.
**Phase and references.** 2 · P-9.

### TW-44 Documents
**Purpose.** All files on a project with visibility control and access links (SPEC §4 documents).
**Who.** Per owning record; visibility changes per permission-matrix §5.14. **Template.** T1 with file cards.
**Regions.** Filters (owner type, document type, visibility); upload (owner picker, type, visibility); versions; access links (active, expiry, downloads, revoke).
**Fields.** `documents`, `document_access_links`.
**Actions.** Upload; Replace version; Set visibility (audited); Revoke link.
**Rules.** Identity documents never appear here (separate panel in TW-51 with the grant).
**As built (5d, D-339).** For a wedding, a tab of its page: /weddings/[projectId]/files. Every file this person may open: those kept with the wedding itself, and those of its contracts, invoices, bills, prices and quotes, which are changed where they are. Chips by kind, and one for what only the team sees; a table from 768 and rows on a phone, with who can open each. "Upload" keeps a new file for the team alone. A press on one says who can open it and offers, by role, to share it with the family, take it back, put a newer version in its place, or take it off. A newer version stays with the team until it is shared, and the family goes on opening the one it has. The links that were minted are listed at /admin/documents (D-238), not here. Left out: "See what they see", a search on a phone, and the designs as rows.
**Phase and references.** 1.

### TW-45 Closure checklist and final accounts
**Purpose.** Close a wedding with evidence (SPEC §7 closure, §12 closure test).
**Who.** PM (a), SA; FA for final accounts; HL and VC for their items. **Template.** T2.
**Regions.** Status (closure); checklist items (key, title, required, status, owner role, evidence, exception with authoriser) each with a live data check ("3 staying guests not yet confirmed departed", "1 vendor assignment without completion", "final accounts in draft"); Final accounts panel (→ TW-84); Close project (enabled only when complete or complete with exception and final accounts approved); client feedback request; access window date; archive state.
**Fields.** `checklists`, `checklist_items`, `guest_departures`, `lost_and_found_items`, `vendor_assignments`, `project_final_accounts`, `wedding_projects`.
**Actions.** Complete item; Request exception; Authorise exception (P-8); Close; Request feedback.
**The list, as built (6c, D-427).** /weddings/[projectId]/closing, "Closing" in the wedding's menu (Admin-Closing). At the left "Before you can close" with "n of 8": every guest has left, what was found is given back, every vendor has finished, every supplier is paid, the last invoice is sent, the final account is approved, the family has its photos and film, the family was asked how it was. Each has a box, under its name what is still open by name or who ticked it and when, and whose it usually is; the box can be ticked only once nothing is open. A line that is pressed shows the way to where it is settled and "Ask to leave it open", with why and what happens with it instead; a Super Admin answers there, "It can stay open" or "It has to be settled", with a reason. Everybody has their own items alone. At the right is the final account (TW-84). "Close this wedding" stands locked beside the page's name until all eight are settled, and then asks once more; a Super Admin has "Open it again" on a closed one, with why. Three cards below say what closing does, until when the family reads the wedding, and that nothing is deleted after that before AMPM says so.
**The family's side, as built (6d, D-428).** Under the list and the account stand "Their photos and film" and "What the family said". The first says which site the link opens and the line beside it, with "Put in the link", "Change" and "Take the link away" for the Project Manager and the Super Admin while the wedding is being closed; the family hears of the first link there is. The second has each of the family with their rating, their words, and whether they may be quoted; it is read by the Project Manager, Sales and the Super Admin, and it is all that Sales has of this page.
**After the family has read it, as built (6e, D-429).** On a closed wedding a panel of that name stands above the list, for those who close weddings. It says until when the family reads it, or that they no longer do; from then on the Project Manager has "Ask to archive it", and the Super Admin "Archive it", "Not yet" with why, and "Let the family read it again" with why, which says until which day. Who asked, who said not yet and why, who archived it and who let them in again stand there with their dates.
**Lost and found, as built (6a, D-425).** /weddings/[projectId]/lost-and-found, "Lost and found" in the wedding's menu under the day. The title says how many things there are to give back, and under it how many of them nobody knows whose they are. Each has its first photo, what it is, where and at which function it was found, and whether it is kept for somebody; those that went back or went elsewhere stand in a table below. "Something was found" asks what it is, where it was, at which function and on which day (today, at the function that is on), and where it is kept; the thing opens then, so that its photos are added at once, three at most. From its sheet: "Give it back" and "Somebody says it's theirs" ask whose it is, a guest who is found by typing or anybody else by name; "It went elsewhere" asks what became of it; and each has its way back. Hospitality, the Project Manager and the Super Admin do all of it, the RSVP team reads it, and neither the family nor the guests see any of it.
**Phase and references.** 4 · P-8, A-23, U-8 (Q10, Q23), D-425, D-427, D-428, D-429.

### Guests

### TW-50 Guest database
**Purpose.** Guests across assigned weddings for the RSVP team (SPEC §2.4 Guests "Guest database").
**Who.** RG (a), PM (a), HL (a); SA all. **Template.** T1 with bulk actions.
**Regions.** Filters (project, side, tier, function, attendance status, dietary, has travel, has room, source); columns (name, household, project, side, tier, contact, dietary, attendance summary); bulk (set invited functions, assign tier, export without sensitive fields); Add household; Import (TW-58).
**Fields.** `guests`, `family_groups`, `guest_function_attendance`.
**Actions.** Open (TW-51); bulk; export (audited).
**Rules.** Sensitive and identity fields never in the grid or export (P-10).
**As it opens (8a, D-396).** Every page of guests opens on the next wedding to come; those whose last day has passed stand below it in the picker, the latest first. A list with nobody on it offers "Import guests" in gold and "Add a household" beside it, and on a phone, where no file can be chosen, the household alone. A household's page has its two columns from 1280, and one below that.
**Finding one, as built (6f, D-391).** `/guests/find`, "Find a guest" under Guests and over the arrivals, one wedding at a time, from the board Team-FindGuest. One field takes a name, a family's name or a few digits of a number, and nobody is shown before something is typed. What it finds are households. The only one opens at once; of several, the one that is pressed, in its place on a phone and beside the list at a desk. It says which rooms they have and whose side they are on; each person with what they eat, in red what they are allergic to or what helps them get about, and whether they come; each room with who is in it, where it is and for which nights; how they come and go home with their car; "Call" for the first adult who has a number; and "They're here" from their day on. Each part is only there for whoever may read it on the household's page, and an allergy is read for the one household that is open, never for the list. Left out of the board: checking somebody in at a function, scanning a code and working without a signal, which are Phase 4.
**Checking guests in, as built (5d of Phase 4, D-422, board Team-FindGuest).** The wedding's page "Check guests in", /weddings/[projectId]/check-in, one function at a time: the one that goes on, or today's, or the next. A card in the function's colour says "181 of 236 are in" with a bar, and beside it how many are in who hadn't said yes. Under it a search over everybody on the wedding's list, and the households still to come, in, or all of them. Each household has its people with what they eat and, where they hadn't said yes, how that stands ("Said they can't come", "Not invited to this one"); "Check in" on each, and "Check in both" for all of them but those who said no. Whoever is in says since when; pressing that asks before it is taken back. Before the function's own day the page only shows them. It works without a signal on a phone that keeps the wedding. "Find a guest" has the same buttons on the household it finds while a function's guests come, and TW-76 has the card. No code is scanned: the name is quicker, and nobody has to have been sent one.
**Phase and references.** 3 and 4 · A-7, W-11, D-391, D-422.

### TW-51 Household and guest editor
**Purpose.** The full record of a household, with sensitive and identity panels gated separately (P-4, P-5).
**Who.** RG (a) edit; PM (a) read and edit standard fields; HL (a) read; SA. **Template.** T2.
**Regions.** Household (name, side, tier, primary guest, invited by, allowance, source, internal notes RESTRICTED-NOTES); Members (name, age band, contact, dietary, special requests, status, source); Sensitive panel (allergies, accessibility needs; SENSITIVE-GUEST; RG, HL, PM); Attendance grid per function (editable for assisted responses, source ampm_call); Travel (segments); Rooms (allocations); Requests; Identity documents panel (type, masked reference, purpose, retention date; "View document" only with the explicit grant and audited; upload by RG when the project enables capture; W-9); Tokens (status, expiry, last access, resend, revoke); History.
**Fields.** `family_groups`, `guests`, `guest_function_attendance`, `travel_segments`, `room_allocations`, `guest_support_requests`, `identity_documents`, `rsvp_tokens`, `rsvp_responses`.
**Actions.** Edit; Record assisted response (writes attendance and an `rsvp_responses` snapshot with captured_by); Add member; Resend or revoke token; Upload identity document (gated).
**Rules.** The identity panel is absent without the grant; viewing writes an audit event and alerts (P-5).
**Rooms, as built (5c, D-384).** "Where they sleep": each room with who of the household is in it, its nights and whether it is confirmed; whether they need a room, and what they asked for, which whoever gives out rooms changes here. It leads to the rooming board (TW-55).
**Travel, as built (6a, D-386).** "How they travel": how the household comes and goes home, with who is on each, the day and the time, since when they are here, and a button for each way somebody of it has not told yet. The way to everybody's travel is under it.
**Identity documents, as built (7b, D-393).** A panel of its own beside the page, drawn only for whoever may open one on this wedding, and only where the wedding asks for them or has one: whose is here, what it is, who sent it and when; whose is missing is said to those who open every one, while Hospitality reads only those of guests who are checking in. "Open" says first that every opening is written down and told to the Super Admins, asks the Super Admin why, and then shows the picture with the last four of the number, the country and the day it runs out until the sheet is closed; a PDF opens in a tab of its own. Each opening is one, so to see it again is to open it again. "Add one", for the RSVP team where the Super Admin let them, keeps what a guest handed over, a child's too. Changed from the regions above: no masked reference in the list, and no retention date yet (7c).
**Phase and references.** 3 · A-7, A-8, P-5 (Q7, Q8).

### TW-52 Attendance board
**Purpose.** Attendance per function at a glance with inline assisted changes (SPEC §12 duplicates test).
**Who.** RG (a), PM (a) edit; HL (a) read. **Template.** T4 per function (columns: no response, attending, not attending, tentative) with counts.
**Regions.** Function selector; cards per guest with household; drag or inline change (source ampm_call); recalculation notice when headcounts update.
**Fields.** `guest_function_attendance`.
**The numbers for the hotel, as built (4d, D-381).** Under the functions' cards of /guests/headcount, a row for each function: what the hotel was told, on which day and to whom, and how that stands by now: "Still right", "8 more now" with what of ("6 more Jain, 2 more children"), "Food changed", "Not given yet" or "Called off". "Give the numbers" opens a form with those who come by now, each food by itself, for the PM and the SA to change to what they agreed. What was given stays as it is; new numbers are given beside it. Of a function that is called off they write down that the hotel knows. In a browser the last numbers of every function are downloaded as an Excel file to send, without a guest's name, an allergy or a price. A menu's page and its function's page have the same line for their function.
**Phase and references.** 3.

### TW-53 RSVP call list
**Purpose.** Chase non-responders after reminders (U-5).
**Who.** RG (a). **Template.** T1 with a call panel.
**Regions.** Households with no response or tentative past the reminder cadence; call script; log call outcome (reached, voicemail, wrong number, responded) which opens the attendance grid of TW-51 for entry; next attempt date.
**Fields.** `family_groups`, `guest_function_attendance`, `rsvp_responses`, `guest_calls`.
**As built (3c, D-375).** The first view of /guests/links, "Calls and links" under Guests, for the RG, the PM and the SA; the title counts the homes to call. A row has the home, how many they are, why it is on the list, how often it was called and a button that rings it. All, Mine (whom the reader called last) and Later (whose day is still to come). On a wide screen the first home stands open beside the list, on a phone a press opens it as a sheet: whom to ask for, their number and language, then "Are they coming?". Yes is for everybody and every function still open, and a function can be taken off; Some shows each person with their functions; No is for all. A note, then "Save and go to the next one", or in one press No answer, Call back later (which asks for the day) and Wrong number. The calls so far stand under it, and with the household on TW-51, where a call can be written down as well. Under the list four figures: links opened, homes the last message did not reach, homes that replied from their link, homes we wrote down.
**Who is on it.** Nothing is put on the list or taken off it by hand. A home comes on when its reminders are over, the last day to answer has passed, a message did not arrive, it said maybe, or it was asked to one more function after its reply; it leaves when it answers. Changed from the regions above: no call script and no tasks; "voicemail" is No answer. The board's "Print the list" and "Average reply time" are left out: a printed list of names and numbers leaves AMPM's hands, and the time has no use the four figures don't have.
**Phase and references.** 3.

### TW-54 Tokens and distribution status
**Purpose.** Per-household link status and delivery (A-7).
**Who.** RG (a), PM (a), SA. **Template.** T1.
**Regions.** Household, token status, expiry, last access, access count, delivery status per channel, resend, revoke and reissue, extend expiry; bulk resend failed.
**Fields.** `rsvp_tokens`, `invitation_recipients`.
**As built (2a, 3b; D-364, D-373).** /guests/links, "Calls and links" under Guests, one wedding at a time, for the RG, the PM and the SA. After the calls (TW-53), four views: the shared links, the households' own, the messages to send by hand, and those that didn't arrive. A press on a link opens it; a new one and a stop ask once more first. One link at a time for each household, each side and the whole wedding, made once the RSVP team's phone number is in the guest settings. A link shows its address to copy, where it stands, the day it opens until and how often it was opened. It can be stopped, replaced by a new one in the same press, or given another last day, the wedding's own at most. While the wedding has no phone for its guests, these pages and the sending of invitations say so and open the place where it is written (D-396).
**The messages, as built (3a and 3b, D-372, D-373).** They stand in the batch's page, in the two last views here, and with the household's link on its own page (TW-51). A message to send by hand opens in a sheet with "Open WhatsApp", which writes the words into the chat, then "I sent it" or "Wrong number", which can be taken back. Changed from the regions above: nothing is sent again from a single line, only a batch's failed ones together. One line for each household and batch: to whom, how, where it stands and why it failed, when it left, arrived and was opened, and who sent it by hand. For one that waits for the team: the number, all the words with the household's link, and what came of it.
**Phase and references.** 3 · P-4.

### TW-55 Rooming
**Purpose.** Room blocks, allocations, check-in and check-out (SPEC §3 "Rooms/logistics", GP-11).
**Who.** HT and PM (a) for blocks; HL (a), RG (a) for allocations; SA. **Template.** T2.
**Regions.** Tabs: Blocks (hotel, category, dates, blocked, released, deadline, status, internal rate (RESTRICTED-FINANCE), client rate, contract); Allocations (grid of rooms by category and date with occupants; drag guests from the attending list; capacity and block validation; ad hoc flag); Check-in (today's arrivals, set room number, identity check indicator with gated view, mark checked in); Check-out (mark checked out, confirm departure → `guest_departures`); Rooming list export (names, dates, category only; audited).
**Fields.** `room_blocks`, `room_allocations`, `room_allocation_occupants`, `guests`, `guest_departures`, `identity_documents` (gated).
**Actions.** As listed; every allocation change audited (SPEC §7).
**Rooms held, as built (5a, D-382).** /weddings/[projectId]/rooms, "Rooms" in the wedding's menu under Bookings, beneath Hotels, for whoever reads room blocks while guests are switched on. It has no board, so it follows the wedding's other pages: a heading with how many rooms there are on the fullest night and for how many people, the gold button "Hold rooms", and a card for each of the wedding's hotels. In it a row for each kind of room: how far the hotel has gone, the day the rest go back (gold from a week before, red once it is past), how many are left and how many went back, the nights, how many people that holds and what the family pays. What AMPM pays and the team's notes stand under "Only the team sees this", the first for its readers alone. "Give back" asks how many; "Change" has the rest. A wedding with no hotel, and hotels whose kinds of room AMPM does not know, say what comes first. Changed from the regions above: no contract column (the Contracts page has it), and the rooming board gets a page of its own under Guests (5c).
**Who sleeps where, as built (5c, D-384).** /guests/rooms, "Rooms" under Guests, one wedding at a time, from the board Admin-Rooms. The title says how many of the rooms are given out and how many guests have none yet. A gold band names the first room that needs a look: somebody in it no longer comes, or it has too few beds; "Take them out" is one press. On the left the homes that come and have no room, with what they asked for; a press opens the rooms with a bed for each of them, the closest fit first, and who goes can be unticked. With a mouse a home can be dragged on to a room as well. On the right the rooms by wing and floor, the ground floor first: number, beds taken, who is in it, "Kept for the couple", or only an outline while it is empty. A room opens as a sheet with its people, nights and beds: move somebody, take them out, change the room, take it off the board, confirm it. Hospitality confirms a wing at once; a room that needs a look is left out. Rooms are added several at a time by their numbers ("211-214"), or as many as there are while the hotel has given none, for the nights the hotel holds that kind. On a phone the two halves are tabs. The Hotel team reads the rooms, from the wedding's own Rooms page, without who still waits. A household's page (TW-51) has "Where they sleep". Left out: the board's "Fill the rest for me", for AMPM gives out every room itself (Q19). "Send to hotel" is the list below. Whoever comes before their room starts, or goes home after it ends, is counted in a quiet line over the rooms, with who they are, the day they travel and the way to their room, and the same stands in the room's sheet. It stops nothing, for some sleep elsewhere first, and it is said only to those who read how the guests travel (8a, D-396).
**The list for the hotel, as built (5d, D-385).** "List for the hotel" on /guests/rooms opens a sheet with a part for each hotel that has rooms on the board: how many confirmed rooms and guests its list has now, whether the hotel has the right one, what changed since ("4 rooms added, 2 changed since"), and what is left off: rooms nobody has confirmed, those kept for somebody, and people who no longer come. How many of the rooms were booked apart is said there too, since the file cannot. Hospitality downloads an Excel file with a row for each room (names, kind of room, arrives, leaves, nights), sends it itself, and then writes down who at the hotel has it. A list the rooms have moved on from is downloaded again first. The RSVP team and the Project Manager read the sheet without its buttons. A phone sends whoever wants the file to a browser.
**At the hotel's desk, as built (5e of Phase 4, D-423).** Hospitality checks a confirmed room in from the day it opens: "Check in" on the room's own sheet, on Arrivals, on Find a guest and on the household's page. It opens one short sheet with who they are and the room's number, which the desk often gives only now; "They have the key" says it. The room then says "Here since 14:05" and has "Check out", and beside each stands the way back of a press by mistake: "Not checked in yet", "Not checked out yet". While its guests are there a room is neither changed nor taken off the board. Changed from the regions above: no tabs of their own for check-in and check-out, for a family is looked for by its name or on the day's arrivals, and the identity documents stay on the household's page. Behind the wedding day's switch.
**Who has gone home, as built (6a of Phase 4, D-424).** /guests/departures, "Departures" under Guests, one wedding at a time, drawn like Arrivals: a day at a time, the title says how many of the day are still here, and each line is one flight, train or drive in the order of the clock with whoever goes on it, their rooms and their car. Those whose way home nobody knows stand on the last morning of their rooms. Pressed, a household opens with a tick for each of them, "They've gone", its rooms to check out, its car's driver to call and "Never came" said apart. Both can be taken back, and what was said counts for the closing list. Hospitality, the RSVP team and the Super Admin say it; the Project Manager reads it. Behind both switches, the guests' and the wedding day's; it needs a signal.
**Phase and references.** 3 (blocks and allocations), 4 (check-in, check-out, departures) · A-19 (Q19), D-382, D-383, D-384, D-385, D-423, D-424.

### TW-56 Travel and transport
**Purpose.** Arrivals, departures, vehicles, transfers and manifests (SPEC §3 "travel segment, transfer, vehicle").
**Who.** RG (a), HL (a) edit; PM (a) read; VC transport vendor read. **Template.** T2.
**Regions.** Tabs: Travel (segments: guest, direction, mode, carrier, reference, scheduled, actual, status, booked by, ticket; import from guest submissions); Vehicles (type, registration, seats, driver, driver phone RESTRICTED-CONTACT, status); Transfers (type, pickup, drop, scheduled, vehicle, passengers assigned from segments, status, coordinator; seat validation); Manifests (arrivals and departures by time window, per vehicle; export audited, no identity data).
**Fields.** `travel_segments`, `vehicles`, `transfers`, `transfer_passengers`.
**Actions.** Add, edit, assign, mark boarded or no-show, export.
**As built (6a, D-386).** /guests/travel, "Travel" under Guests, one wedding at a time, from the board Admin-Travel. The title says how many have said how they come and how many have not. A day at a time, the first being today or the next on which somebody travels: "Arriving", and on the days people leave "Going home", each a table in the order of the clock. A line is one flight, train or drive with everybody on it, however many households: its number, where it comes from or goes to, whose it is or how many, how many of them want a car, and in red whoever does not come any more. Pressed, it opens with each household on it, what was noted, and a way to change that household's part or take them off. Beside it, "Haven't said yet", the homes with somebody who comes and has not said how, or how they go home: pressed, one opens the form with those people ticked. On a phone the two halves are a press apart. The form says who travels, on what, from where, which day (the wedding's first, or the day after its last, until somebody changes it), at what time if they know, and whether to meet them with a car. By road there is neither a number nor a station. Left out of the board: "Ask them on WhatsApp", for a household is asked through its own link.
**As built (6d, D-389).** Each line also names its car and driver. In gold it says how many who asked for one have none, with "Give a car" beside it for Hospitality and the Super Admin, and "Look again" when somebody in a car no longer comes or travels at another time. Under the day's table stand "The cars on Friday 12 February". On a desk each car has a line over the hours of the day, eight to six or as far as its rides go, with a bar for each ride that says how many it is for. On a phone each car has its rides listed, or "Free all day". A ride opens with its driver and "Call" (only for those who may change the cars), when it is there and back, how many of its seats are taken and who is in it, with what became of a journey beside the name; then "Change it" and "Call it off". The form ticks whoever on that flight asked for a car, one tick for a household, with "Only some" for part of it. Whoever else asked that day and has none is offered below, and those who are in another car come last, with its name. The time is when they land; on the way home it is three hours before a flight and an hour and a half before a train. The car is the smallest one that is free then and has the seats, and each car in the list says when it is out. "Add a pickup" over the page is for people of several flights. "Add a car" asks what the team calls it, its seats, its plate, its driver and the driver's number. While there is no car yet, "Give a car" and "Add a pickup" ask for the first one and then lead on to the pickup (D-396). "Print for drivers" gives a PDF of the day in a browser, a part for each car that goes out. A household's page names its car, or says that there is none yet. The days along the top are also those on which only a car goes out, such as the evening before a flight at night.
**As built (6e, D-390).** `/guests/arrivals`, "Arrivals" under Guests, one wedding at a time, from the board Team-Arrivals. The title says how many guests are here and how many are still to come. A day at a time, the first being today or the next on which somebody comes; when some of the day before were never marked, a button leads to them. The day has one bar, here, due and late, and a search by guest, household, flight or city from eight households on. A row is a household: how many come, by what and from where, its room or the kind of it while the hotel has given no number, its car, and when it is expected now. Beside that stand "40 min late", "Here", "No car yet" and "Look again" where they are so. Those still to come are first, by their time. "They're here" stands on the row from half an hour before the time, and a row that was pressed keeps its place until the minute turns. A press on the row opens it: who they are, each room with its hotel, each car with its driver and "Call", whom of them to ring, the notes, "They're here" or "They're not here yet", and "It comes at another time". That asks for one time, says what it comes to ("40 min late"), and counts for everybody on the flight who is not here yet. "By car", beside the list at a desk and a press away on a phone, is the passenger list: each car that meets somebody that day, how many of its people are here, and each household in it. The Project Manager reads all of it and marks nobody. On the travel page a flight says that it is late and how many of it are here, and its pop-up can give it another time on its day, flights home too. Left out of the board: working without a signal, which is Phase 4.
**The room, as built (5e of Phase 4, D-423).** In a household's pop-up on Arrivals its rooms have "Check in" and "Check out" for Hospitality (TW-55). That they are here and that they have their key are said apart: a family is met at the airport long before.
**Phase and references.** 3 and 4 · D-386, D-389, D-390, D-423.

### TW-57 Guest support requests
**Purpose.** Tickets from guests (SPEC §3 "request/ticket").
**Who.** RG (a), HL (a), PM (a), SA. **Template.** T1 with T7 detail.
**Regions.** Queue (type with sensitive types badged, guest, household, status, assignee, age); detail with thread, assign, resolve with text.
**Fields.** `guest_support_requests`, `comments`.
**As decided (2a, D-364; the API is built, the page comes with 2e).** First the guests nobody found and those who need a new link: the name and number they gave, how often they asked, from which link, and the households it could be. The team says whose household it is, and the same name and number then opens it with a code, or closes the request with a reason. Other kinds of request, assigning and comments come with the pages that send them.
**As built (2e, D-370).** `/guests/help`, one wedding at a time, from the board Admin-GuestHelp: the open requests, the longest waiting first, with the reader's own and the settled ones under two chips. At a desk the chosen one stands beside the list; below that it has a page of its own, `/guests/help/[projectId]/[helpId]`. Each says who has it. Anybody on the wedding who may write guest help takes it or gives it to somebody else, who is told. Somebody the list does not know is matched to a household, from the ones they could be of or by a search of the guest list, and none is chosen beforehand; each says who of it is like them and how large it is, because two families often have one name. For a link that stopped, the RSVP team makes the household a link of its own there and copies it. What a household asks leads to its page, where the team changes the reply, and is then marked as sorted. Left out of the board: "What guests ask for most", which needs the travel and room requests of slices 5 and 6; "Write one down"; and the red age, because AMPM has set no time after which a guest has waited too long.
**Phase and references.** 3.

### TW-58 Guest import
**Purpose.** Load a family's spreadsheet into households and guests (GP-22).
**Who.** RG (a), PM (a), SA. The family sends the file and the team brings it in (Q7). **Template.** T3 wizard.
**Regions.** Template download; upload; column mapping (household, names, side, tier, contacts, functions invited, dietary); validation (duplicates by phone or email within the project flagged, never auto-merged); apply; job status.
**Fields.** `import_jobs`, `family_groups`, `guests`, `guest_function_attendance`.
**As built (1d, D-360).** `/guests/import`, in four steps after the board Admin-GuestImport. Choose a file: the family's own Excel or CSV as it is, or an example to send them. Match columns: each column of their file with its first cells and what it is, suggested from its header; an identity column is never taken and has no choice; a column of allergies or of what helps a guest shows nothing and is taken only if the team says so. Whose guests they are is asked in place of the board's switch, because every guest has a side. Fix problems: the cells that cannot be read, put right there, and whoever may be on the list already, left out unless ticked. Add them: what will be added and left out, then one press. Everything is counted again by the server at each change, and nothing is on the list before the last press. A phone app has no file to choose yet, and says so in place of the button. Where a file names a household for some and leaves it blank below them, the team is asked what the blank means, with the household above them or on their own, before it goes on (D-396).
**Phase and references.** 3 · A-7.

### Vendors

### TW-60 Vendor master
**Purpose.** The vendor database (SPEC §2.4 Vendors "Vendor master").
**Who.** VC, SA edit; PM, CD, HL, FA, SM read client fields. **Template.** T1.
**Regions.** Columns (name, categories, base city, service area, status, rating (RESTRICTED-NOTES, VC and SA only), availability indicator for a chosen date, portfolio count, active assignments); filters; New vendor; bulk status.
**Fields.** `vendors`, `vendor_category_links`, `vendor_availability`, `media_assets`.
**As built (4a, D-328).** The list answers about up to 31 days at once, to the roles that read availability (VC, SA, PM), and can leave out whoever is taken on any of them.
**As built (4b, D-329).** /vendors: a table from 768, rows on a phone. What vendors do are chips with their counts; the status and the days are under Filters. Bulk status changes up to 200 at once, all or none. The first picture a family may see is the vendor's own on the list, a drawing until there is one. No column for the number of pictures.
**As built (4f, D-335).** Three columns more, for whoever reads every wedding (VC, SA, FA): how many weddings the vendor has with AMPM, the day of the next one, and whether that one has its contract signed. A phone says the same in a line.
**Phase and references.** 2 · A-22.

### TW-61 Vendor profile editor
**Purpose.** Maintain a vendor with client-facing and internal parts separated.
**Who.** VC, SA edit; FA bank details; others read client fields. **Template.** T2.
**Regions.** Tabs: Profile (name, client description, website, Instagram, base city, service area, categories, status); Contacts (RESTRICTED-CONTACT); Internal (rating, notes; RESTRICTED-NOTES); Compliance (GSTIN; bank details document RESTRICTED-BANK); Availability (date ranges with status, verified date, source); Portfolio (media with rights); Assignments (across projects); Quotes (TW-62); Contracts (TW-63). Preview as client shows the option card.
**Fields.** `vendors`, `vendor_category_links`, `vendor_availability`, `media_assets`, `vendor_assignments`, `vendor_quotes`, `contracts`.
**As built (4a, D-328).** Contacts, the internal part and the bank details are each read and written on a route of their own, so the page asks only for the parts its reader may have. The bank details are one paper Finance attaches; the Super Admin and Finance alone open it.
**As built (4b, D-329).** /vendors/[vendorId], one page of panels instead of tabs, and only the panels its reader may have. The profile is changed at /edit; the contact, the rating with the notes, and each run of days in a sheet of its own. The pictures are at /photos and the client preview at /preview, drawn from the family's own model.
**As built (4c, D-330).** A Weddings panel: each wedding the vendor was offered for, what for, when and where it stands, the latest first, and a way to it for whoever works on that wedding. The Vendor Coordinator reads them all, a Project Manager their own.
**As built (4d, D-332).** A panel, "What they asked us": every quote on those weddings, the latest first, for those who may know AMPM's costs.
**As built (4f, D-335).** The Weddings panel is "Work with us": each wedding the vendor was chosen for says whether its contract is signed too, and, for those who may read vendor contracts and payments, what AMPM pays for it and what it has paid.
**Phase and references.** 2 · GP-21, P-3.

### TW-62 Vendor quotes
**Purpose.** Raw quotes received from vendors, internal only (A-4).
**Who.** VC, SA edit; FA, PM (a) read. **Template.** T1.
**Regions.** Project, vendor, assignment, version, amount, received, valid until, document, status, notes; link to the proposal built from it.
**Fields.** `vendor_quotes`.
**Rules.** RESTRICTED-FINANCE table; never previewed to clients.
**As built (4d, D-332).** No page of its own: a panel, "What they ask us", on the vendor's page of the wedding, the latest first, each with its day, its last day, its file and notes. A quote behind a price the family was shown stays as it is. The vendor's own page lists what it asked on every wedding its reader reaches.
**Phase and references.** 2 · P-3 (Q4).

### TW-63 Vendor contracts and deliverables
**Purpose.** Contracts, deliverables and completion per assignment (SPEC §3 "contract, assignment, scope").
**Who.** VC, PM (a), SA; FA amounts; HL marks delivered. **Template.** T2.
**Regions.** Contracts (party vendor, amount, dates, status, document, signed date); deliverables (title, function, due, status, accepted by and at); completion confirmation; linked received invoices and outbound payments.
**Fields.** `contracts`, `vendor_deliverables`, `vendor_assignments`, `invoices`, `payments`.
**As built (4f, D-335).** No page of its own: two panels on the vendor's page of the wedding, /weddings/[projectId]/vendors/[optionId], once the family chose it. "What they bring" lists each thing with its function, its day, how late it is, and who saw it come and found it right. The Vendor Coordinator, the Project Manager and the Super Admin keep the list; Hospitality marks what has come; the Project Manager alone accepts something, sends it back with what to put right, and says that the vendor is done, once everything is accepted and a contract is signed. Beside it, marked as the team's own, are the contracts with this vendor and what AMPM was asked to pay and has paid, for those who may read each. A new contract starts with the vendor, what the price is for, what AMPM pays and its line of the budget; a new invoice with the vendor and that line. Both open on their own pages, as before (3c, 3d), where a vendor of the wedding is now chosen from a list, or named by hand.
**Phase and references.** 2 · D-335.

### TW-64 Artists and production
**Purpose.** Performers, riders and production items per function (SPEC §3 "artist booking, technical rider, production item").
**Who.** VC, PM (a), HL (a), SA. **Template.** T2 per function.
**Regions.** Artists (assignment, name, type, slot, status, rider document, hospitality and travel requirements, internal fee RESTRICTED-FINANCE); Production items (category, description, quantity, status, owner, readiness item link).
**Fields.** `artist_bookings`, `production_items`, `documents`.
**As built (1e of Phase 4, D-406).** The wedding's page "Artists and stage", /weddings/[projectId]/production, the same on a phone and at a desk. Each function has two parts: "Who's performing", by when, and "Stage needs", by when each thing has to work, which takes the place of the board's timeline of tests. A line unfolds what the act needs, its papers and what can be done; a thing moves on by one button that names the next step. What an act is paid shows only to those who read AMPM's own costs. Files are added from a browser.
**Phase and references.** 4 · A-4 · D-405, D-406.

### Tasks and Operations

### TW-70 Tasks
**Purpose.** Accountability for everything (SPEC §3 "Tasks/risk").
**Who.** All staff for their tasks; PM (a) for project tasks. **Template.** T4 board and T1 list.
**Regions.** Scope switch (my tasks, project, all for SA); filters (owner, due, priority, status, function, milestone, client visible); cards; New task; dependencies; bulk reassign or re-date.
**Fields.** `tasks`, `task_dependencies`.
**Actions.** Create; transition (blocked needs a reason); complete; cancel.
**Phase and references.** 2.

### TW-71 Task detail
**Purpose.** One task with its links. **Template.** T2 with T7 thread. **Regions.** Fields, related record, dependencies (blocked by, blocks), comments (internal), history. **Phase.** 2.

### TW-72 Staffing roster
**Purpose.** Who is on site, when, in which role (GP-30).
**Who.** PM (a), HL (a), SA edit; staff see their own shifts. **Template.** T1 and week view.
**Regions.** Per function: user, on-site role, shift start and end, status; overlap warnings; Publish roster (notifies).
**Fields.** `staff_assignments`.
**As built (2c and 2d of Phase 4, D-409, D-410).** The wedding's page "Staff roster", /weddings/[projectId]/roster: a line for each person, a column for each function, their times in its colour, and a column for shifts at no function where there are any. A press on a time opens its form, a press on "Off" puts them on it. Two places at once and a day over AMPM's limit are said in the gold band, with one press that gives a shift to somebody who is free; nothing is refused. "Send everyone their times" tells only those for whom something is new. The server prints it for those who write it. Creative, the Vendor Coordinator and the RSVP team have their own times here, on Today and in the calendar once they are sent.
**On and off duty (5c, D-421).** From three hours before their shift somebody says "I'm here", then "I'm done", with a way back for a press by mistake; also on TW-76 and on Today, and without a signal. Whoever writes the roster can say it for them on TW-76.
**Phase and references.** 4.

### TW-73 Run-of-show editor and live view
**Purpose.** The internal cue sheet and its execution (SPEC §3 "run-of-show", §2.4 "event-day status").
**Who.** PM (a), HL (a), SA edit; VC vendor cues; CD, RG read. **Template.** T1 grid (editor) and T8 (live view).
**Regions.** Editor: sequence, planned start and end, cue, description, owner, vendor assignment, status; reorder; import from the programme. Live view: now line, current and next cues, Start and End buttons writing actual times, Skip with reason, owner avatars, sync indicator and queued changes (W-10).
**Fields.** `run_of_show_items`.
**Actions.** Edit; Start; End; Skip; Export cue sheet.
**States.** Offline: cached cues readable, actions queued, banner with the count of queued updates.
**Rules.** Never client-visible.
**As built (2b of Phase 4, D-407, D-408).** The editor is the wedding's page "Run of show", /weddings/[projectId]/run-of-show, one function at a time, opening on the one going on or the next to come. Moments stand in the order of their times, so there is nothing to drag; a moment's form asks for clock times and the day follows from the function. Beside the sheet stand what is new since the crew's version and the moments that overlap; an overlap stops nothing. "Move the times" moves what is still to come, all of it or from one moment on. Creative and the RSVP team see the version they were sent.
**The live view (5b of Phase 4, D-420, board Team-Live).** While a function goes on, a card in its own colour stands over the sheet, and beside it on a wide page: its name and place, India's time, "On time" or how late it is, what is now with one large button ("Start it" for what lasts a while, else "Mark done"), what is still on beside it, the next three moments, and "Report an incident". What is now is the first moment that is due and that nobody has seen to, else what goes on, else the next to come. "5 min late" moves that moment and everything after it, for whoever writes the sheet; "Skip it" asks why; "Undo last" takes back the last press of this screen while the record still stands as it left it. The sheet's rows give every way to and from a moment to whoever may change it or calls it. All of it works without a signal on a phone that keeps the wedding, and the page is read again every twenty seconds. Nothing is sent to the crew once the function has begun: everybody reads the one sheet.
**Without a signal (4c of Phase 4, D-414).** A strip over every page of the phone app says since when, and how many updates are saved on the phone; the person's own page (/account) lists them, and those that weren't taken with the reason. The first page opens on the weddings the phone keeps. Every page of the wedding's day opens though nobody opened it before; a page with parts that need a signal says so in one line.

**Signing in and out on a phone, and what wasn't taken (4d of Phase 4, D-415).** The person's own page (/account) says until when they stay signed in, and the strip says it over every page in the last three hours. Signing out with updates still waiting asks first: "3 updates haven't reached AMPM", Stay signed in or Sign out anyway. The wedding's page (TW-32) lists for whoever runs it the updates from phones that weren't taken: what was done, by whom and when, what stood by then, the words written with it, Open and I've seen it. Nothing is there while there is none.
**Phase and references.** 4 · T-11, U-7 (Q1).

```text
+----------------------------------------------------------------------+
|  Sangeet . 14 Feb . LIVE        Now 19:42        Sync: 2 queued (offline)
+----------------------------------------------------------------------+
|  19:30  Guests seated            Done 19:33           Priya           |
|  19:40  Welcome by family        In progress 19:41    Priya   [End]   |
|  19:55  Dance performance 1      Next                 DJ Arjun [Start]|
|  20:15  Artist set               Pending              VC: Soundwave   |
|  21:00  Dinner service opens     Pending              Hospitality     |
|  ...                                                                  |
|  [Report incident]                                   [Skip next]      |
+----------------------------------------------------------------------+
```

### TW-74 Readiness board
**Purpose.** Required checks per function and authorised exceptions (SPEC §7, §12).
**Who.** PM (a), HL (a), SA write the checks; they, CD, VC and RG mark them and ask for exceptions; SA alone allows one (P-8, Q10). **Template.** T8 and T1.
**Regions.** Per function: checks (title, required, who sees to it, when it is due, where it stands, what it is stuck on, its exception with why, what covers for it, until when and the answer); how ready the function is, worked out; a line on what keeps it from going live.
**Fields.** `checklists`, `checklist_items`, `functions.readiness_status`.
**Actions.** Give a function its checks; Add, change or take away a check; Mark done, stuck or open again; Ask for an exception; Allow or refuse one (SA); Take one back. AMPM's own list, which a function starts from, is written under Settings, on the Lists page (SA; TW-93).
**On the day (5a of Phase 4, D-419).** A function that is ready has "Go live", gold for the first one on its own day; one that is going on says since when, and has "It's over"; both have a way back, which asks for a reason. Each asks once more on a sheet, and what still keeps a function from going live is said there in the server's words. Hospitality has "Go live" on that function's day alone.
**Phase and references.** 4 · P-8, A-26 (Q10). Built in Phase 4, 1c (D-404): the wedding's page "Checks", on every screen. The boards' "Call hotel" is left out: a check held by somebody outside AMPM has their name alone.

### TW-75 Incidents
**Purpose.** Report, assign, escalate and resolve (SPEC §3 "incident, resolution").
**Who.** Any project staff report; PM (a), HL (a), SA manage. **Template.** T1 with T7 detail.
**Regions.** Log (title, description, severity, category, function); queue with timers; detail: assign, escalate, resolve (notes required when critical), close; updates thread; client-visible toggle (off by default).
**Fields.** `incidents`, `incident_updates`.
**States.** Critical unassigned past the configured minutes: escalated automatically and highlighted.
**As built (3a and 3b of Phase 4, D-411).** The wedding's page "Incidents", /weddings/[projectId]/incidents. The worst one that is open stands on a card under a band that says how bad it is, since when and from whom, gold for a high or critical one; beside it everything said and done so far, with its times. "Call …" rings whoever has it, and for one that can't wait a Super Admin too; "Write what fixed it" ends it. The others that are open are rows below, and a press puts one in the card's place; what was fixed is a table with who fixed it and in how long. "Report an incident" is a sheet for anybody on the wedding: what it is about and how bad it is are tiles, what happened is typed in one go and its first sentence names it, and where and who sees to it are filled in where they are known. Whoever runs the wedding gives one to one of the wedding's people, to a Super Admin or to a name with a number, and says when it is looked at again. The page reads itself again every half minute. Photos stand on the card (4e, D-416): anybody on the wedding takes one or adds one from their phone, or a file in a browser, up to ten; one opens over the whole window with who took it and when, and whoever took it, or whoever runs the wedding, takes it off there. On a phone a photo needs no signal: the card says how many wait for one.
**Phase and references.** 4.

### TW-76 Event-day console
**Purpose.** One screen for the wedding day (SPEC §2.4 "event-day status").
**Who.** PM (a), HL (a), SA; on-duty staff. **Template.** T8.
**Regions.** Today's functions with readiness and live status; current cues (from TW-73); arrivals and transfers in the next hour (from TW-56); open incidents by severity; staff on duty; quick actions (report incident, call lead); sync indicator.
**Fields.** `functions`, `run_of_show_items`, `travel_segments`, `transfers`, `incidents`, `staff_assignments`.
**As built (5c of Phase 4, D-421, board Team-Console).** The wedding's page "On the day", /weddings/[projectId]/today, put together from the pages it shows, so nobody reads a part here that they could not open there. The reader's own times come first with "I'm here". While a function goes on, its live card (TW-73) stands beside the cue sheet; before, a card says which one is next, in how long, and how many of its checks are done. Under them: today's functions, the open incidents with how long each has been open, "Report an incident" and "Call" the wedding's lead, who arrives within the hour for whoever reads the travel, and who is on duty for whoever writes the roster, those who should be here and haven't said so first. How many of the guests of the function in hand are in stands over the incidents, with the way to check them in (5d, D-422). A part that could not be read says so by itself.
**Phase and references.** 4 · T-11, T-14, D-421, D-422.

```text
+----------------------------------------------------------------------+
|  Aarav & Meera . Sat 14 Feb . LIVE            Sync ok   [Report incident]
+------------------------------+---------------------------------------+
|  Functions                   |  Now and next                         |
|  Mehendi   Lawn   Completed  |  19:41 Welcome by family (in progress)|
|  Sangeet   Ballrm LIVE 19:42 |  19:55 Dance performance 1            |
|  Ceremony  Mandap Ready      |  Arrivals next hour: 12 guests, 2 cars|
+------------------------------+---------------------------------------+
|  Incidents (1 open)          |  On duty (6)                          |
|  HIGH  Generator fault, lawn |  Priya (lead) . Rohan (hospitality)   |
|        Assigned: Vikram 19:20|  Vikram (production) . ...            |
+------------------------------+---------------------------------------+
```

### Finance and Reports

### TW-80 Payments ledger
**Purpose.** Inbound and outbound money with reconciliation (SPEC §2.4 "Permitted payment records, reconciliation").
**Who.** FA, SA edit; SM, PM (a), VC, HT read per direction. **Template.** T1 with a reconciliation view.
**Regions.** Ledger (direction, counterparty, purpose, amount, method, the bank's or the gateway's reference, status, date, related record); Record manual payment (inbound or outbound, evidence); Refund (gateway, reason); Reconciliation (gateway settlements against the ledger: matched, unmatched, actions). Milestones due are listed in TW-82.
**Fields.** `payments`.
**Rules.** Outbound rows are RESTRICTED-FINANCE.
**As built (6d, D-343).** "For the accountant" is a page of its own in Finance, for Finance and the Super Admin. It is taken for this month, the last one, this financial year or the last one (from 1 April), or any days up to a year. It says what those days come to: what AMPM invoiced, what it was invoiced, money in, money out and costs. "Download for Excel" gives a workbook with a sheet for the totals, the invoices, the payments and the costs. A cost that is on an invoice too names it, so nobody adds the same money twice. The phone app shows the figures and sends the person to a browser for the file.
**Phase and references.** 1, and the accountant's file 2 · A-2, GP-17 (Q2), D-343.

### TW-81 Invoices
**Purpose.** Keep the invoices AMPM sends its clients and the ones it receives (GP-17).
**Who.** FA, SA; VC and HT write down received invoices of their own side. **Template.** T2 inside the wedding.
**Regions.** On the wedding's Payments tab. AMPM's own: number, days, total and PDF copied from its accounts software (Q16), one for each milestone; send to the family, cancel with a reason, what was paid on it. Received: who from, the budget line it is spent on, its file, what AMPM paid.
**Fields.** `invoices`, `cost_entries`, `payments`.
**Rules.** Nothing is sent without its PDF. Received invoices are internal and never reach a client (D-325). The platform makes no invoice: no tax, no credit note, no number of its own. A milestone that was paid before it had an invoice still gets one: it stays paid, and the family is told that the invoice is there and that there is nothing to pay. Only an invoice that comes to more than what was paid asks for the rest (D-484).
**Phase and references.** 2 · A-16 (Q16), D-325, D-484.

### TW-82 Milestones and dunning
**Purpose.** Payment stages of a wedding, and what is owed over all of them (GP-6).
**Who.** FA, SA; SM, PM (a) read. **Template.** T1, with a page for each milestone.
**Regions.** Late, the next 30 days, later and paid, for what families owe and for what AMPM owes hotels and vendors; one milestone with its invoice, its payments and what was given back; remind the family; let one go with a reason.
**Fields.** `payment_milestones`, `payments`.
**Rules.** Late is worked out from the day it is due. Reminders follow the setting `finance.payment_reminders` (D-325).
**Phase and references.** 2 · D-325.

### TW-83 Reports hub
**Purpose.** The reports of SPEC §9 with permission-filtered exports.
**Who.** Per permission-matrix §5.16. **Template.** T1 of reports; each report is a T1 with filters, a table, counts and an Export action.
**Regions.** Lead source and conversion funnel; subscription status and payment history; hotel shortlist, enquiries, visits and milestones; wedding progress, deadlines and approvals; budget estimate, approved, payments, actual and variance (client view); internal cost and margin; vendor selection, contracts, deliverables and payments; RSVP progress and attendance; rooming and manifests; schedules, run-of-show and readiness; overdue tasks, incidents and closure.
**Rules.** Exports strip sensitive, identity, bank and secret classes always and finance classes unless permitted (P-10); every export is audited.
**As built (6c, D-342).** "Reports", a page of Finance. Phase 2 has six: how weddings are going, what families answered, what families pay, what weddings cost us, vendors on weddings, and requests to hotels; the lead funnel stands beside them and the subscriptions stay on Finance. The hub has a card for each report the person's role has, with the finding as its title ("Families have paid 9% of what they approved") and a few bars. A report has its own page: the same finding, then a row for each thing, which opens where that thing is looked after. It narrows to weddings under way, finished or all, to one wedding, to the answers that wait or are late, or to requests since a day. Costs and margins are in the panel only the team sees. A margin is told against AMPM's target once a Super Admin sets one in Rules. "Download" is on the report, for the roles that may take it, and holds what the page shows. Rooming, schedules and incidents come with Phases 3 and 4.
**The guests' report, as built (3d, D-377).** "How guests answered" joins them once the `guests` switch is on, for the RSVP team, the PM, Hospitality and the SA; its finding is how many households have still to answer. A row for each function: how many come of those asked, how many are still to answer, what they eat and how many are children. A row opens the wedding's headcount (TW-52). It is numbers alone, on the page and in its file, which Hospitality does not take. The RSVP team and Hospitality have no other report, so "Reports" is in their menu only with that switch.
**The two of the wedding day, as built (7a, D-430).** Both stand behind the `wedding_day` switch. "How functions are run", for the PM, Hospitality, Vendors and the SA, has a row for each function that goes ahead: its checks, its cues, which sheet the crew holds and whether it was changed since, and how late it began. A row opens the checks, or the run of show once the function has begun. "What is still open", for the PM, Finance and the SA, has a row for each wedding: late tasks, incidents to fix, what is left before it is closed, and where its final account stands. Finance and the SA are sent what each wedding left as well, inside "Only the team sees this"; a PM's answer holds no such field. The PM and the SA may take either as a file, and only the SA's has the margin.
**Phase and references.** 2 to 5 · D-342, D-377, D-430.

### TW-84 Final accounts
**Purpose.** Reconcile and approve a wedding's accounts before closure (SPEC §3 "final account").
**Who.** FA, SA; PM (a) read and prepare. **Template.** T2.
**Regions.** Totals (client billed and paid; vendor and hotel cost and margin RESTRICTED-FINANCE); what is missing before it can be prepared (a milestone without an invoice, a supplier's bill on no budget line); status transitions (reconciled, approved, back to draft with why); closing statement PDF (client-facing totals only).
**Fields.** `project_final_accounts`, `invoices`, `payments`, `cost_entries`.
**As built (6b, D-426).** The panel "Final account" on /weddings/[projectId]/closing, "Closing" in the wedding's menu (Admin-Closing). Its facts are Agreed, Invoiced, Paid and Still to come; under "Only the team sees this" stand what the hotels and the vendors cost, what is left with its percentage, and what AMPM still has to pay. Nothing is typed. "Prepare the final account" is there once the wedding is being closed and nothing is missing; each missing thing opens where it is put right. Somebody else approves it, or sends it back with why. When an invoice, a payment or a cost comes later, the panel says by how much it moved and asks to prepare it again. "See the family's statement" opens the PDF; the family has it on its own budget page once the account is approved.
**Phase and references.** 4 · A-4, D-426.

### Settings

The Settings area holds TW-90 users and roles, TW-91 roles and permissions, TW-92 plans and packages, TW-93 reference data, TW-94 notification templates, TW-95 configuration, TW-96 audit log and TW-97 public content. Only Super Admin sees it in full (permission-matrix §5.1); Finance sees budget categories in TW-93 and Sales sees TW-97.

### TW-90 Users and roles
**Purpose.** Staff accounts and roles (SPEC §2.4 Settings "Users, roles").
**Who.** SA. **Template.** T1.
**Regions.** Staff (name, email, roles, authenticator status, status, last sign-in); Invite staff; assign roles; disable; reset authenticator. Client logins are managed in TW-13.
**Fields.** `users`, `user_roles`.
**Phase and references.** 1 · A-13.

### TW-91 Roles and permissions viewer
**Purpose.** See the effective matrix (permission-matrix.md as data). **Who.** SA edit non-system keys; others read. **Regions.** Role by permission key grid with scope; change log. **Phase.** 1.

### TW-92 Plans and packages
**Purpose.** Configurable commercial plans (SPEC §10). **Who.** SA. **Regions.** Plans (fields per field matrix), modules per plan, demo plan, terms version, retire. **Phase.** 1 · A-3 (Q3).

### TW-93 Reference data
**Purpose.** Lead sources, service types, function types, budget categories, vendor categories, checklist templates, questionnaire template, status display labels. **Who.** SA; FA for budget categories; VC for vendor categories. **As built (4b, D-329).** The vendor categories are at /vendors/categories, beside the list they narrow: add, rename, retire. **As built (7a, D-344).** "Kinds of function" on the Lists page: a Super Admin adds one, renames it and takes it out of use, and may bring it back. The four with a colour of their own keep it whatever they are called; every other kind has the deep peacock. **Phase.** 1 onward.

### TW-94 Notification templates and channels
**Purpose.** Templates per event and channel, with provider template identifiers (WhatsApp approved template, SMS DLT template); channel enablement; test send. **Who.** SA. **Phase.** 1 · A-11 (Q11).

### TW-95 Configuration
**Purpose.** Thresholds and rules: verification age, large-change limits and the days to look again (D-327), how long before its day a vendor should have signed (D-340), the margin AMPM means to keep (D-342), escalation chain, reminder cadence, retention periods, client access window, demo reset schedule, upload limits, identity capture default. **Who.** SA. **Phase.** 1 · A-17, A-25.

### Guests' details, as built (7c, D-394)
**Purpose.** A guest asks what AMPM holds of them, or asks that it goes (AC-27.2). **Who.** SA, while the guests are switched on. **Where.** Settings, among the records. **Regions.** A search by name, number or email over every wedding, whoever was taken off a list included; a row for each with household, wedding and whether they are on the list; the chosen guest on a sheet with whose guest they are, how to know that it is them who asks, "Download what we hold" (a PDF, on the website) and "Erase them for good". **Before erasing** the sheet says that no headcount changes, what becomes of the household and to whom AMPM writes from then on, that words about them in a chat, a task or a file stay, and that it can't be undone; who asked is chosen, never typed. **Phase.** 3.

### Clean-ups, as built (7d, D-395)
**Purpose.** What AMPM kept as long as it said it would waits here for a yes (AC-15.8, AC-27.3). **Who.** SA. **Where.** Settings, among the records; the page that held the hotel forms' clean-ups alone until now. **Regions.** One card for each kind that has any: identity documents, guests of past weddings, old leads, then what is left of hotels' forms. Each says what a yes takes and how long AMPM keeps it, with a box to tick for every wedding or lead, how much it is and the day it is due by, or was. "Delete" asks once more and can't be undone; "Keep longer" asks for how long and why. One that is kept shows until when, by whom and why, and "Choose all" leaves it out; one that was agreed to and isn't all gone yet says so and offers nothing. **Told.** Every SA, in the app and by email, of what is new, and once a week of what is late. **Phase.** 3.

### TW-96 Audit log
**Purpose.** Search the append-only history (SPEC §10). **Who.** SA all; FA finance entities; PM (a) own projects. **Regions.** Filters (actor, entity, action, project, date); row detail with before and after (secrets masked); export (SA). **Phase.** 1.

### TW-97 Public content (dropped by AMPM, Q12)
**Purpose.** Edit website pages and showcase items (A-12). AMPM decided on 25 October 2026 that staff will not edit website content through the app; this screen is not built and is kept for reference only. **Who.** SA, SM. **Regions.** Pages (sections per template, SEO fields, preview, publish); Showcase (media with rights check, destination, hotel, source project, publish); destination and hotel public flags. **Phase.** 1 · W-4, GP-20 (Q12).

---

## 10. Guest RSVP portal

A mobile-first wizard reached only through a tokenised link (A-7, P-4, W-6). No sign-in, no navigation, two utility links on every step (Need help → GR-09, Privacy notice → PUB-08), a language switch (T-8), and autosave per step. Every screen names the wedding and the responding household so a forwarded link is obviously someone else's.

### GR-01 Invitation landing
**Purpose.** Exchange the token for a guest session and set context (SPEC §2.5 step 1).
**Who.** GU. **Entry.** Link from an invitation, reminder or reissue. **Template.** T3 single step.
**Regions.** Wedding title and dates (project name, date range, destination); "This invitation is for the <household name> household"; the functions this household is invited to (names, dates); consent notice (what is collected, why, how long, who to contact; W-13) with Continue; language switch.
**Fields.** `rsvp_tokens` (exchange), `wedding_projects` client fields, `family_groups.name`, `functions` for invited members, consent recorded on `rsvp_responses.payload_json`.
**Actions.** Continue (records consent and notice version); Not you? (GR-08 variant explaining how to get the right link).
**States.** Expired, revoked or unknown token → GR-08. Already submitted → the wizard opens at GR-06 with "Update your response" until expiry.
**Rules.** Nothing is shown before the token is validated; no other household is ever named.
**As decided (2a, D-364).** The page shows the wedding's name, dates, place and hotel, and the household's name only after the link, or the guest's name and number, has led to it. A guest on a side's or the wedding's link gives their name and phone number here, and the code sent to that number opens their household. Anybody who has no code reads that AMPM will confirm the invitation, in the same words whatever the reason.
**As built (2c, D-367).** `/rsvp`, from the board Rsvp-1-Welcome: the greeting, the couple's name, which side invites, the place and the days, the last day to answer, one button, the privacy notice to open before anything is given, and the RSVP team's number. The secret leaves the address bar at once and stays with the tab. The notice's line says who sees the reply (AMPM's team, and the family who is coming), not the board's "Only the RSVP team sees your answers", which isn't so. Whoever said already that the household is theirs goes on where they were. Hindi comes with 2f.
**As built (2f, D-371).** English and Hindi, by the switch the board has over the picture. The page starts in Hindi for a household the team knows to read it, on its own link, and in a browser set to Hindi; what the guest presses goes before both and stays in the tab. It holds for every page of the reply, the privacy notice, dates and times, and whatever is refused. The programme's PDF and the calendar file stay in English.
**Phase and references.** 3 · A-7, P-4, W-6, W-13 (Q7, Q17).

```text
+--------------------------------------+
|  Aarav & Meera                       |
|  14-16 February 2027 . Jaipur        |
|                                      |
|  Hello Mehta family                  |
|  You are invited to:                 |
|   . Mehendi      Sat 14 Feb, 11:00   |
|   . Sangeet      Sat 14 Feb, 19:00   |
|   . Ceremony     Sun 15 Feb, 10:00   |
|   . Reception    Mon 16 Feb, 19:30   |
|                                      |
|  We collect your attendance, meal    |
|  preference and travel details to    |
|  host you well. Details are kept     |
|  until <date> and shared only with   |
|  the AMPM hospitality team. <link>   |
|                                      |
|           [ Continue ]               |
|  Not you?   Need help?   EN / HI     |
+--------------------------------------+
```

### GR-02 Confirm your household
**Purpose.** Confirm who is responding and who is in the household (SPEC §2.5 steps 2 and 3).
**Who.** GU. **Template.** T3 step 2 of 6.
**Regions.** Responding person (pick a member; confirm phone and email; WhatsApp opt-in checkbox with notice, U-10); members list (name, age band) with "Edit my details" on the own row; Add a member (only while the household's allowance remains: name, age band, relation); note that members cannot be removed but can be marked not attending.
**Fields.** `guests` (own row contact fields, `source = self_added` for additions), `family_groups.max_additional_guests`, `users` none.
**Actions.** Continue; Add member.
**States.** Allowance exhausted: the add button is absent (not disabled) and a line says to contact the family.
**Rules.** Other households never appear; added members are capped server-side (A-7).
**As decided (2a, D-364).** Before anything else of the household is shown, the guest says "Yes, that's us" or "That's not us"; the second ends the session and asks the team.
**As built (2c, D-367).** `/rsvp/household`, from the board Rsvp-2-Household. A household's own link asks only "Is this you?"; a link that many hold asks for a name and a number first, then for the 6-digit code sent to that number and to the guest's email on the list, and changing either lets go of the household found. Whoever is not on the list reads the same page, and "I didn't get a code" ends where "That's not us" does. The card shows the household's name and how many it is, without the board's initials: nobody is named before the yes. Not found and "That's not us" end on one and the same page (AC-10.12). Six steps are counted, or seven where the wedding asks for the journey or a room (6b, D-387); WhatsApp's opt-in is not here.
**As built (2d, D-369).** Somebody is added on GR-03, under who is coming, where they are answered for at once: a name, and adult, child or infant. A line says how many more the household can bring; one that can bring nobody sees nothing of it, and one that is full reads whom to call. They are asked to everything the household is asked to, and can be taken off again until the reply is sent.
**Phase and references.** 3 · A-7 (Q7).

### GR-03 Attendance
**Purpose.** Attendance per member per invited function (SPEC §2.5 step 4).
**Who.** GU. **Template.** T3 step 3 of 6, grid.
**Regions.** Function cards (name, date and time, venue, dress code from client-visible programme) each with a row per invited member and three choices: Attending, Not attending, Maybe; "Same for everyone" shortcut per function; running count for the household.
**Fields.** `guest_function_attendance` (`status`, `response_source = self_service`), `functions` client fields, `function_programme_items` dress code.
**Actions.** Continue (requires an answer for every invited member and function, Maybe allowed).
**States.** A member not invited to a function has no row for it.
**Rules.** Tentative is stored as tentative, never as attending (data-model §12).
**As decided (2b, D-365).** A guest answers yes or no. "Maybe" is the team's own note, and to the guest it is a question not answered yet.
**As built (2c, D-367).** `/rsvp/coming`, from the boards Rsvp-3-Coming and Rsvp-Laptop: on a phone a card for each person with an arch for each function they are asked to, at a desk a table. Everybody starts as coming but for what AMPM was told already, and a press changes one answer; the check before sending (GR-06) shows them all again. The phone also says when each function is, which the board does not. A household whose reply is sent goes to GR-07 instead.
**Phase and references.** 3 · A-7.

```text
+--------------------------------------+
|  Step 3 of 6 . Who is coming?        |
+--------------------------------------+
|  Sangeet . Sat 14 Feb, 19:00         |
|  Rambagh Palace, Ballroom . Festive  |
|  Same for everyone: [Yes] [No] [Maybe]|
|   Anil Mehta     (Yes) ( No) (Maybe) |
|   Sunita Mehta   (Yes) ( No) (Maybe) |
|   Riya Mehta     (Yes) ( No) (Maybe) |
|   Kabir Mehta    (Yes) ( No) (Maybe) |
+--------------------------------------+
|  Ceremony . Sun 15 Feb, 10:00        |
|  ...                                 |
+--------------------------------------+
|  3 of 4 attending Sangeet            |
|  [Back]                  [Continue]  |
+--------------------------------------+
```

### GR-04 Meals and needs
**Purpose.** Dietary preference and optional needs per attending member (GP-24).
**Who.** GU. **Template.** T3 step 4 of 6.
**Regions.** Per member attending at least one function: dietary preference (veg, non-veg, Jain, vegan, eggetarian, other); allergies (optional, free text, labelled "shared only with the AMPM hospitality team"); accessibility needs (optional); special requests (optional).
**Fields.** `guests.dietary_preference`, `allergies_text` (SENSITIVE-GUEST), `accessibility_needs` (SENSITIVE-GUEST), `special_requests`.
**Actions.** Continue (dietary preference required for attending members; the rest optional, BIZ rule 7).
**Rules.** Sensitive fields are never shown back to anyone outside the permitted classes (permission-matrix §4).
**As decided (2b, D-365).** Food, allergies and needs, without special requests. What AMPM knows of an allergy is not shown on the page; what the guest writes is added to it and never replaces it.
**As built (2d, D-369).** `/rsvp/meals`, from the board Rsvp-4-Meals: a card for each person who comes to anything, with the six kinds of food the platform keeps (the board has three) and a way to add an allergy or need, which then stands on gold beside the name. "Other" opens those words. Everybody who comes needs a food; what is missing is said on the card, and focus goes to the first. A household where nobody comes skips the page. The foot says that the family never sees allergies or needs.
**Phase and references.** 3 · GP-24 (Q7).

### GR-05 Travel and accommodation
**Purpose.** Collect travel and accommodation details when the wedding team asks for them (SPEC §2.5 step 5); identity document only when the project requires it (W-9).
**Who.** GU. **Template.** T3 step 5 of 6; the whole step is skipped when the project does not request travel information for this household (TW-33 setting).
**Regions.** Arrival (mode, carrier, reference, date and time, from; ticket upload optional); Departure (same); "Do you need a pickup?"; Accommodation (staying at the wedding hotel: yes, no, undecided; room sharing notes); Identity document block only when enabled: purpose text, accepted types (passport, voter ID, driving licence; Aadhaar not accepted), upload, consent checkbox with the retention statement (A-8).
**Fields.** `travel_segments` (`booked_by = guest`), `guest_support_requests` type travel for pickups, `identity_documents` (masked reference computed server-side), `documents` for tickets.
**Actions.** Continue; Skip for now (travel can be added later through the same link).
**States.** Identity block absent unless enabled; upload failures explain file type and size limits.
**Rules.** Aadhaar numbers are refused on upload (A-8, GP-41). Files go to the restricted store; the guest sees only "received" afterwards.
**As built (6b, D-387).** `/rsvp/travel`, from the board Rsvp-5-Travel: "The way there" and "The way home", each with three tiles (flight, train, by road) and then what the ticket says: its number, the day, the time, and whether they want to be picked up or taken there. Only the day is needed, and only once a way is chosen; "We don't know yet" takes it back. Then "Do you need a room?", with their wishes in their own words, or the rooms kept for them with the hotel, the nights and who of them sleeps there. It is one journey each way for everybody who comes; whoever travels apart is sent to the RSVP team (GR-09). The page is a step of the reply only where the wedding asks for journeys or rooms and somebody comes, and all of it may be left open. After the reply the same page tells the rest, each part once: what AMPM has is shown, and only the team changes it. Left out: no ticket to upload, no place they come from, and nothing of identity documents: those are asked for on a page of their own, after the reply.
**Identity documents, as built (7b, D-393).** `/rsvp/identity`, a page of its own that is reached from the thank you (GR-07), so that no upload stands between a guest and their answer. It is there only where the wedding asks and once the household has replied, and asks each grown-up who comes for one: whose it is, what it is (passport, voter ID, driving licence, something else), the last four of its number, where it is from and until when it is good for a kind that says so, a photo or a PDF, and their yes to what AMPM does with it. "Please don’t send an Aadhaar card" stands on the page, and one that is named is refused. A phone’s photo is made smaller before it leaves the phone, and nothing of an ID is kept in the tab. Each is sent once; the page then says "We have it" and nothing else of it, and only the RSVP team can change one.
**Phase and references.** 3 · A-8, P-5, W-9 (Q7, Q8).

### GR-06 Review and submit
**Purpose.** Confirm everything before writing it (SPEC §2.5 step 6).
**Who.** GU. **Template.** T3 step 6 of 6.
**Regions.** Summary per step with Edit links; Submit (double-submission guard; the button disables and the request is idempotent per token and draft version).
**Fields.** Writes `guest_function_attendance`, `guests`, `travel_segments`, `rsvp_responses.payload_json` in one transaction (flow 7).
**Actions.** Submit.
**Rules.** Submission is atomic; a failure keeps the draft.
**As decided (2b, D-365).** A household sends its reply once. When the invitation has changed since the page was opened, nothing is written and the page shows it again.
**As built (2d, D-369).** `/rsvp/check`, from the board Rsvp-6-Review: a row for each person with their food, what they are not coming to and what they need in words, and an arch for each function, pale where they don't come; under it the ways back to both steps. The page says "Once sent, only the RSVP team can change it." and has a way to ask the team first. Sending the same answers again is the same reply, over a refresh too; a refusal keeps every answer. **The journey and the room (6b, D-387)** are lines of their own with the way back to GR-05, or one line that says they come later.
**Phase and references.** 3.

### GR-07 Confirmation
**Purpose.** Confirm the submission and give the contact route (SPEC §2.5 "system confirms submission and provides a contact route").
**Who.** GU. **Template.** Single page.
**Regions.** Thank-you with the household's attendance summary; "You can update your response until <expiry>" (same link); hospitality contact (phone, WhatsApp); add the invited functions to your calendar (ICS); Need help (GR-09).
**Fields.** `rsvp_tokens.expires_at`, project contact configuration, `functions`.
**Actions.** Update response (reopens the wizard); Add to calendar; Need help.
**As decided (2b, D-365).** There is no "Update response" (Q7): the page shows what was sent, and a change is asked for on GR-09.
**As built (2d, D-369).** `/rsvp/done`, from the board Rsvp-7-Done: the peacock, how many are on the list, an arch for each function somebody comes to with its day and time, those days for the phone's calendar or as a PDF, and what was sent. The files say when and where; how a function goes, line by line, is not in them. Allergies and needs are not shown again. The board's "We've sent a copy on WhatsApp" waits for a provider. A household where nobody comes is thanked, over the place's own scene and without the days. If the reply was sent from another device, the page says that what was changed on this one wasn't sent. **The journey and the room (6b, D-387)** stand under the days as AMPM has them, also when the team wrote them, with a button to GR-05 while something is still asked. **IDs for the hotel (7b, D-393)** come last: whose AMPM has, whose is still to send, and the way to send them.
**Phase and references.** 3.

### GR-08 Link unavailable
**Purpose.** Explain an invalid, expired, revoked or closed link without revealing data (P-4).
**Who.** Anyone with a bad link. **Template.** Single page.
**Regions.** Message by state: expired ("Responses closed on <date>, contact the family or AMPM"), revoked ("This link was replaced"), unknown ("We could not find this invitation"); a small form (name, phone) that creates a task for the RSVP team to reissue; hospitality contact.
**Fields.** `tasks` for the RSVP team.
**Rules.** No wedding, household or guest data is shown for an invalid token beyond the project name for expired links.
**As decided (2a, D-364).** A link that no longer opens says whom to ring and names no wedding, also when it has expired; the form for a new link leaves a request on TW-57.
**As built (2c, D-367).** From the board Rsvp-Problem, on `/rsvp` and wherever a link stops while a page is open. A link that was replaced or is too old offers "Get a new link", which asks for a name and a number and tells the RSVP team; the team sends it, so the button does not name WhatsApp. A wedding that is over, and a link AMPM knows nothing of, show only whom to ring.
**As built (2f, D-371).** The other language is offered in its own words at the foot ("हिन्दी में पढ़ें"), here and where there is no link.
**Phase and references.** 3 · P-4.

### GR-09 Support request
**Purpose.** Let a guest ask for help with travel, rooms, meals or access needs (SPEC §3 "request/ticket").
**Who.** GU (within a valid session). **Template.** T3 single form.
**Regions.** Type (travel, room, dietary, accessibility, general); description; the household's contact for a reply; Submit; confirmation with the expected response time.
**Fields.** `guest_support_requests`.
**Rules.** Dietary, accessibility and complaint types are treated as sensitive on the staff side (permission-matrix §4).
**As decided (2b, D-365).** One message and how to hear back (WhatsApp, a call or email), on the main contact's own number or address. After the reply it is a correction, before it a question.
**As built (2d, D-369).** `/rsvp/ask`, from the board Rsvp-Correction, reached from GR-06 and GR-07. Email is offered only where the family gave an address. The message stays in the tab until it is sent, and the page then says how the team will answer.
**Phase and references.** 3.

---

## 11. Coverage

### SPEC §2 screen map

| SPEC §2 item | Screens |
|---|---|
| §2.1 Home | PUB-01 |
| §2.1 How it works | PUB-02 |
| §2.1 Destinations / selected work | PUB-04 |
| §2.1 Services | PUB-03 |
| §2.1 Enquiry form | PUB-06, PUB-09 |
| §2.1 Demo / subscription | PUB-07, DM-01, CP-11 |
| §2.2 Sign in / account activation | AUTH-01, AUTH-02, AUTH-03, AUTH-04 |
| §2.2 Subscriber home | CP-01 |
| §2.2 Destination list and detail | CP-02, CP-03 |
| §2.2 Hotel search / filter results | CP-04 |
| §2.2 Hotel detail | CP-05 |
| §2.2 Compare hotels and save favourites | CP-06 |
| §2.2 Request hotel assistance | CP-07 |
| §2.2 Track enquiry, negotiation, site visit, proposal, booking status | CP-08, CP-09, CP-10 |
| §2.3 Wedding dashboard | CP-20 |
| §2.3 Wedding overview and contacts | CP-21 |
| §2.3 Functions list and workspaces | CP-22, CP-23 |
| §2.3 Budget summary | CP-24, CP-25 |
| §2.3 Vendor options, portfolio, proposal, decisions | CP-26, CP-27 |
| §2.3 Design studio | CP-28, CP-29 |
| §2.3 Invitations / save-the-dates | CP-30 |
| §2.3 RSVP progress and authorised guest views | CP-31, CP-32, CP-33 |
| §2.3 Menus and food-service approvals | CP-34 |
| §2.3 Shared documents, schedules, AMPM contacts, notifications | CP-38, CP-21, CP-39 |
| §2.4 Home | TW-01, TW-02 |
| §2.4 Leads / Clients | TW-10 to TW-15 |
| §2.4 Hotels | TW-20 to TW-28 |
| §2.4 Weddings | TW-30 to TW-45 |
| §2.4 Guests | TW-50 to TW-58 |
| §2.4 Vendors | TW-60 to TW-64 |
| §2.4 Tasks / Operations | TW-70 to TW-76 |
| §2.4 Finance / Reports | TW-80 to TW-84 |
| §2.4 Settings | TW-90 to TW-97 |
| §2.5 Guest opens link, sees context | GR-01 |
| §2.5 Confirms contact and family group | GR-02 |
| §2.5 Responds for self and family | GR-02, GR-03 |
| §2.5 Attendance per function | GR-03 |
| §2.5 Travel and accommodation if requested | GR-05 |
| §2.5 Submit, confirmation, contact route | GR-06, GR-07, GR-09 |
| §2.5 AMPM reviews and records call-assisted responses | TW-51, TW-52, TW-53 |

### BIZ §6 main screens

| BIZ §6 | Screens |
|---|---|
| Public: Home, About, Services, How It Works, selected work, Contact, Request a Demo | PUB-01, PUB-05, PUB-03, PUB-02, PUB-04, PUB-06, PUB-07 |
| Client: Dashboard, wedding overview, hotel options, functions, client-facing budget, vendor proposals, designs, approvals, documents, guest information | CP-20, CP-21, CP-04 to CP-06, CP-22, CP-24, CP-26, CP-28, CP-35, CP-38, CP-31 |
| Team: Dashboard, enquiries, clients, weddings, hotels, vendors, functions, budgets, guests, RSVP, tasks, documents, approvals, reports | TW-01, TW-26, TW-12, TW-30, TW-21, TW-60, TW-34, TW-36, TW-50, TW-52, TW-70, TW-44, TW-43, TW-83 |
| Guest: invitation details, attendance confirmation, guest details, travel and accommodation, confirmation message | GR-01, GR-03, GR-02, GR-05, GR-07 |

### Flowchart reconciliation (audit §9)

| Flowchart element | Resolution |
|---|---|
| PORTAL-FLOW tabs Home, My Wedding, Approvals, More | Kept, plus Hotels (W-1); Home differs by account state (§2) |
| PORTAL-FLOW "Countdown, updates" | CP-20 (countdown only with dates, W-12) |
| PORTAL-FLOW "Proposals and selections, budget/design approvals, change requests" | CP-35, CP-26, CP-27, CP-29, CP-36 |
| PORTAL-FLOW "Client-facing budget, invoices and payment status" | CP-24, CP-25 (finance flag, W-5) |
| PORTAL-FLOW "Contracts, shared files, messages, questions, AMPM support" | CP-38, CP-36, CP-37 (requests, not chat, W-8) |
| PORTAL-FLOW "Access verified? No → Contact AMPM for access help" | AUTH-01, AUTH-04 |
| TEAM-FLOW five tabs | Mobile navigation (W-2); desktop rail follows SPEC §2.4 |
| TEAM-FLOW "Enquiry / lead, Consultation, Questionnaire" | TW-10, TW-11 (activity types, W-12) |
| TEAM-FLOW "Qualified client → create wedding record, unique ID, approved scope" | TW-15, TW-31 |
| TEAM-FLOW "Wedding master, functions and plans, guest/hospitality" | TW-32, TW-34, TW-35, TW-50 to TW-57 |
| TEAM-FLOW "Assign owner, deadline and checklist, track completion" | TW-70, TW-71, TW-74 |
| TEAM-FLOW "Finance, vendors, documents, reports, database, settings" | TW-80 to TW-84, TW-60 to TW-64, TW-44, TW-83, TW-21 (database = hotels, W-12), TW-90 to TW-97 |
| TEAM-FLOW "Live wedding operations: production, show flow, readiness, incidents" | TW-64, TW-73, TW-74, TW-75, TW-76 |
| TEAM-FLOW "Post-wedding closure: final invoices, reconciliation, feedback, archive" | TW-81, TW-84, TW-45, CP-40, CP-41 |

### Acceptance scenarios (SPEC §12) and where they are exercised

| Scenario | Screens |
|---|---|
| Public enquiry saves source and owner; team tracks follow-up | PUB-06, TW-10, TW-11 |
| Subscription activates hotel discovery without exposing wedding modules | CP-11, CP-01 (locked entries), TW-14 |
| Demo account cannot access records outside demo scope | DM-01, CP-01 to CP-06 in demo state |
| Hotel search shows freshness; unverified availability never confirmed | CP-04, CP-05, TW-23, TW-24 |
| Negotiation and site visit recorded without exposing internal notes | TW-27 with Preview as client, CP-09 |
| Engaged client receives correct project and permissions | TW-31, TW-33, CP-20 |
| Multiple functions with independent vendors, schedules, budgets, approvals | TW-34, TW-35, TW-36, TW-38 |
| Fewer than five vendor options allowed | TW-38, CP-26 |
| Approval refers to the exact version; revisions do not overwrite | CP-10, CP-27, CP-29, CP-34, TW-39, TW-40, TW-43 |
| Self-service and assisted RSVP update the same database without duplicates | GR-03, TW-51, TW-52, TW-53 |
| Attendance changes update totals and flag downstream impacts | GR-06, TW-52, TW-35 menu tab, TW-55, TW-56 |
| Unauthorised users cannot reach restricted data by URL, API or file link | Every screen through architecture §6; TW-44 links; CP-38 downloads |
| Readiness cannot complete without checks or an authorised exception | TW-74 |
| Incidents assigned, escalated, closed with notes | TW-75, TW-76 |
| Closure checks departures, lost and found, vendor completion, reconciliation | TW-45, TW-55, TW-63, TW-84 |

---

## 12. Open questions for the screen review

Each has a default in this draft; the audit Q number shows where AMPM's answer is needed.

1. **Locked or hidden modules for subscriber-only accounts** (W-1, Q10). Locked with an explanation is the default.
2. **Mobile grouping of the team workspace** (W-2, CF-3). Hotels and Guests under More on phones is the default.
3. **Family members as portal users** (CP-21, Q5). The Client Owner requests; AMPM adds. AMPM may prefer self-invitation by the Owner.
4. **Readiness visibility to clients** (CP-22, CP-23). Hidden in this draft.
5. **Vendor contacts after selection** (CP-26, CP-27, Q4, Q22). Decided and built (4f, D-335): hidden, until AMPM shows one to the family of one wedding, on the page of a vendor it chose.
6. **Guest-facing programme and calendar files** (GR-07, CP-23). Offered in this draft; AMPM may want programmes private until the week of the wedding.
7. **Demo content** (DM-01, A-28). Masked real hotels and one sample wedding is the default.
8. **Booking milestone amounts to the client** (CP-09, W-14, Q4).
9. **Identity capture default and purpose text** (TW-33, GR-05, Q8). Off by default.
10. **Counts for Viewers** (CP-33, Q7). Numbers only is the default.
11. **Finance home** (TW-01). Finance uses dashboard cards rather than a separate workspace; a dedicated Finance home can be added if the role grows.
