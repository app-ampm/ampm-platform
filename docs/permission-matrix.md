# AMPM Platform — Role and Permission Matrix

**Status:** DRAFT v0.2, 25 October 2026. AMPM's decisions of 25 October applied where they change the matrix (§0a) and stamped on every assumption in §0. Not yet signed off.
**Companions:** [requirements-audit.md](requirements-audit.md) (findings and Q numbers), [data-model.md](data-model.md) (tables referenced here, assumptions A-1 to A-30).
**Source of truth being extended:** AMPM Developer Technical Specification v1.0 §6 (roles), §6.1 (client versus internal visibility), §7 (statuses), §9 (exports) and the security note in §4.

The governing rule, from SPEC §6.1: *backend APIs and file storage must enforce access; hiding frontend controls is not sufficient.* Every cell in this matrix is a server-side check, applied to API requests, file links, exports and notifications alike.

---

## 0. Assumptions used

Assumptions A-n are defined in data-model.md §0. The permission-specific ones below extend them.

| ID | Audit ref | Assumption adopted in this draft | If AMPM decides otherwise |
|---|---|---|---|
| P-1 | Q6, A-6 | The nine staff roles from SPEC §6 are global roles. Five of them (Project Manager, Creative, Vendor Coordinator, RSVP, Hospitality) act only on weddings they are members of; four (Super Admin, Sales, Hotel team, Finance) act across all records in their module. **AMPM (2026-10-25): Partly decided. Departments confirmed; final roles and cost access to be confirmed.** | Changing a role's reach changes its scope qualifier in the matrix, nothing else. |
| P-2 | Q5, A-5 | Three client roles per wedding: Owner (full client access, approves, sees finance), Approver (approves, sees finance only if flagged), Viewer (reads shared information, no finance, no guest list). **AMPM (2026-10-25): Changed. Two family representatives with equal rights replace the owner, approver and viewer roles.** | Fewer roles collapse columns; more roles add columns. |
| P-3 | Q4, A-4 | Four finance visibility tiers: client-facing amounts; internal cost and margin; vendor and hotel contracts, quotes and received invoices; bank details. Each tier has its own permission key. **AMPM (2026-10-25): Confirmed. Internal commercial data never reaches clients; internal access restricted to authorised personnel.** | A transparent fee model removes the second tier's secrecy but keeps the keys. |
| P-4 | Q7, A-7 | A guest token grants access to one family group only: read its members, update their attendance and dietary preferences, add members up to the group's allowance, submit travel details and support requests. Nothing outside the group is reachable. **AMPM (2026-10-25): Changed. Links per side or combined; guests identify themselves; no editing after submission; no access to other households.** | A shared wedding link would require a self-identification step before any of this. |
| P-5 | Q8, A-8 | Identity documents are readable only by RSVP staff holding an explicit `guests.identity_documents.read` permission on that wedding and by Hospitality staff at check-in. Super Admin has audited break-glass read. Clients, Finance, Sales, Creative and Vendor Coordinators never see them. Exports never include them. **AMPM (2026-10-25): Confirmed. Identity documents restricted to authorised staff; break-glass not addressed.** | Removing break-glass makes Super Admin equal to the other excluded roles. |
| P-6 | Q13, A-13 | Staff sign in with email, password and an authenticator app. Clients sign in with email and password with optional phone OTP. Guests never sign in; they hold a token. Demo prospects sign in like clients to a demo account. **AMPM (2026-10-25): Changed. Mobile OTP for prospects and clients; staff method to be finalised.** | Phone-OTP-only for clients changes the sign-in step, not the matrix. |
| P-7 | Q3, A-28 | A Demo Prospect sees a curated subset of real hotels with commercial fields masked, one sample wedding read-only, and can save hotels and submit an enquiry that routes to Sales rather than to the Hotel team. **AMPM (2026-10-25): Changed. Demo users see a limited set of hotels with indicative prices, not masked prices.** | Invented sample hotels instead of masked real ones changes the data, not the permissions. |
| P-8 | Q10 | Readiness exceptions (letting a function go live with a required check unmet) may be authorised by the Project Manager of that wedding or by Super Admin. **AMPM (2026-10-25): Changed. Only Eva's authorised personnel may authorise exceptions; the authority is configurable but the policy names Eva.** | AMPM may restrict this to Super Admin. |
| P-9 | Q6 | Decisions that belong to the client (approvals, vendor selection) can be recorded on the client's behalf by the Project Manager or Super Admin only with an evidence document attached; the audit log shows who recorded it. **AMPM (2026-10-25): Confirmed. On-behalf decisions allowed with a note or supporting record.** | AMPM may forbid on-behalf recording entirely. |
| P-10 | Q17 | Exports never include SENSITIVE or identity fields. Exports containing internal cost and margin are limited to Finance and Super Admin. Every export is audited with its filter and row count. **AMPM (2026-10-25): Confirmed. Exports and APIs must never expose internal commercial data; stands.** | None structural. |
| P-11 | Q22, A-22 | Vendors and hotels have no principal type. **AMPM (2026-10-25): Confirmed. No vendor principal.** | A vendor portal adds a principal with read access to its own assignments and deliverables only. |

---

## 0a. Changes from AMPM's decisions (25 October 2026)

| Decision | Change in this matrix |
|---|---|
| Q5 only two family representatives, one per side, with equal rights | The client roles Owner, Approver and Viewer are replaced by one role, **CR** (client representative). §6 is rewritten with a single CR column. Whether the two share a login or hold separate accounts on the same wedding is open; separate accounts are recommended and assumed here, so that approvals carry the representative's name. |
| Q7 guests cannot edit after submission; representatives see summaries and cannot edit the list | §6 guest rows become read-only for CR; corrections route to the RSVP team (TW-53, TW-57). Guest links are per side or combined (P-4 changed), so GU access is bound to the side link and the household the guest identified. |
| Q10 only Eva's authorised personnel may approve exceptions | Readiness and closure exceptions are authorised by SA only (P-8 changed); the Project Manager may request, not authorise. The authority stays configurable. |
| Q4 internal commercial data never reaches clients; the wedding fee is set outside the app; milestone payments not online in the first release | Finance tiers unchanged (P-3 confirmed). The CR finance rows are marked "to confirm" because AMPM has not said which client-facing amounts the wedding portal shows; online milestone payment is removed from the first release. |
| Q6 department-based access | Unchanged in principle: the assigned-project scoping (a) is the department boundary. Final roles and cost access are still to be confirmed; the Finance, Sales and Creative roles stay until AMPM's staff structure says otherwise. |
| Q3 and Q13 demo after mobile OTP, with indicative prices | DP sees a configured demo set with indicative prices (P-7 changed); CR and DP sign in with mobile OTP (P-6 changed). |
| Q20 live chat | New rows for conversations and messages in §5.9 and §6. |
| Q8 and Q17 no automatic deletion | Retention jobs propose deletions; SA approves (§8). |
| Q23 three months of read-only access, archive on approval | §3 and §7 updated: the window is three months; archiving is an SA action. |
| Q12 no website editing | The CMS rows in §5.15 are dormant. |

## 1. Authorisation model

Access is decided in seven layers, in this order. A request must pass every applicable layer.

1. **Principal type.** Who is calling: a staff user, a client user, a demo user, a guest token or the system (scheduled jobs and webhooks). Principal type is fixed per login; a staff user is never also a client user.
2. **Global role** (staff only). Roles map to permission keys (`roles`, `permissions`, `role_permissions`). A user may hold several roles; permissions are the union.
3. **Project scope.** Roles marked *assigned* reach a wedding only through an active `project_members` row. Client users reach a wedding only through their membership and never see another wedding, even on the same account, unless they are members of it too.
4. **Entitlement** (client principals only). The modules a client may use come from their subscription, service agreements and project memberships combined (§3). Entitlement is computed per request and cached for at most five minutes.
5. **Record visibility.** A record is reachable when its owning record is reachable and, where it has one, its `visibility` or `client_visible` value admits the principal. A file attached to a proposal is visible exactly when the proposal is. A hotel's own documents (its fact sheets, menus and floor plans) are the exception: they follow their §5.3 row, "Hotel documents", and are always internal (D-187).
6. **Field visibility class** (§4). Each field belongs to a class; the API serialises a separate response model per class set, so restricted fields are never sent and then hidden.
7. **Action.** Create, read, update, delete, approve, share, export, as the matrix states.

Three consequences the implementation must honour:

- **Separate response models.** One endpoint, several serialisers chosen by principal and permission. Never one model with fields blanked out in the client.
- **Denial is silent about existence.** A client asking for a record they cannot see receives the same response as for a record that does not exist (SPEC §12 URL and API tampering test).
- **Files follow records.** Download links are short-lived signed URLs minted only after the record check passes (`document_access_links`).

---

## 2. Roles and principals

| Code | Role or principal | Source | Reach |
|---|---|---|---|
| SA | Super Admin | SPEC §6 | Everything; the only role that configures roles, packages and statuses. Restricted reads are audited. |
| SM | Sales / Relationship Manager | SPEC §6 | Leads, demos, accounts, subscriptions, service agreements, website content. All records. |
| HT | Hotel / Destination Team | SPEC §6 | Hotel database, verification, enquiries, site visits, hotel proposals, booking milestones, room blocks. All records. |
| PM | Wedding Project Manager | SPEC §6 | Assigned weddings: everything inside the project, including client-facing finance and internal cost of that project. |
| CD | Creative / Design Team | SPEC §6 | Assigned weddings: design items, versions, invitations, programme theme fields. |
| VC | Vendor Coordinator | SPEC §6 | Vendor master across all records; assignments, proposals, quotes, deliverables, production on any project. |
| RG | RSVP / Guest Team | SPEC §6 | Assigned weddings: guests, family groups, invitations distribution, attendance, tokens, travel, guest requests, identity documents with explicit permission. |
| HL | Hospitality / Logistics Team | SPEC §6 | Assigned weddings: rooming, transport, departures, lost and found, run-of-show, readiness items, incidents. |
| FA | Finance / Accounts | SPEC §6 | Budgets, cost, quotes, contracts, invoices, payments, milestones, final accounts, bank details. All records. |
| CR | Client representative | Q5 (replaces the A-5 roles) | Own wedding: one representative for the bride's side and one for the groom's side, with equal rights: all client-visible information, decisions, requests and chat; approved guest summaries, not the guest list; finance per Q4 once confirmed. Separate authenticated accounts assumed. |
| GU | Guest (token) | SPEC §6 | One family group's RSVP, travel and support, through a tokenised link. |
| DP | Demo Prospect | WHY stage 2 | Demo account: masked hotel discovery and one sample wedding. |
| SYS | System | — | Scheduled jobs, webhooks and automation listed in §8. |

A staff user with no project membership and only the Creative role, for example, can sign in and see nothing but their own tasks and notifications until a Project Manager adds them to a wedding. This is also AMPM's department rule: a department manager on a phone sees only the sections of the weddings they are assigned to.

---

## 3. Client entitlement resolution (audit GP-1)

How a client principal's module set is derived from `subscriptions`, `service_agreements` and `project_members`. Rows are account states; cells say what the client can reach. "Role rules" means the CO/CA/CV columns of §6 then apply.

| Account state | Hotel discovery (search, profiles, verified rate cards) | Saved hotels and compare | Hotel assistance (requests, enquiry tracking, proposals) | Wedding workspace (dashboard, functions, designs, vendors, approvals, documents, requests) | Client finance (budget, invoices, payments, milestones) | Guests and RSVP progress | Menus | Support questions |
|---|---|---|---|---|---|---|---|---|
| Demo account (`is_demo`), reached after mobile OTP | Read the configured demo set only: up to three locations, one or two hotels each, with indicative prices and street view (Q3) | Create and read, demo data | Create, but the request becomes a Sales lead activity; may request a Zoom call | Read one sample wedding | Read sample | Read sample | Read sample | Chat and requests routed to Sales |
| Trial subscription | Not used: AMPM decided the demo serves this purpose (Q3); the status stays available in configuration | | | | | | | |
| Active discovery subscription, no project | Read | Create and read | Create and read status | — | — | — | — | Create |
| Expired, cancelled or suspended subscription, no project | Saved hotel names only; profiles and rates hidden | Read | Read status of existing enquiries only | — | Read own invoices and payments | — | — | Create |
| Active hotel-assistance agreement, no subscription | Read the hotels named in that agreement's enquiries only | Read | Create and read | — | Read invoices for that service | — | — | Create |
| Active wedding project (member), any subscription state | Read hotels linked to the project; full search only with an active subscription | Create and read | Create and read | Read and act (both representatives) | Contents to confirm with AMPM (Q4); internal data never | Approved summaries only (Q7) | Read and approve | Create; live chat |
| Project on hold | As active, read-only; approvals paused | Read | Read | Read-only | Read-only | Read-only | Read-only | Create |
| Project closed, within the three-month window (Q23) | As above, read-only | Read | Read | Read-only | Read-only | Read-only | Read-only | Create, support type only |
| After the window, archived on AMPM's approval (Q23) | — | — | — | — (membership set to removed) | — | — | — | Request documents from AMPM outside the portal |
| Account suspended | Sign-in refused | | | | | | | |

Rules that apply to every row:

- Entitlement changes never delete or hide records from AMPM staff; they only change what the client can reach (WHY §4, SPEC §7).
- A downgrade is always read-only access first, removal later; the client is told what changed and when.
- Payment confirmation activates only the purchased entitlement (SPEC §8): a subscription payment never grants wedding workspace access, and a service agreement never grants hotel search.

---

## 4. Field visibility classes

Every column in data-model.md belongs to exactly one class. The class decides which serialiser includes it and which permission key unlocks it.

| Class | What it contains (examples) | Readable by | Writable by |
|---|---|---|---|
| PUBLIC | `cms_pages`, published `cms_showcase_items`, `destinations` with `public_visible`, `hotels` with `public_showcase`: name, destination, hero media only | Anyone, including unauthenticated website visitors | SA, SM (content); HT (hotel showcase flag) |
| CLIENT | Fields marked CLIENT in the data model and records flagged `client_visible` or shared: hotel profiles, rooms, venues, verified rate items; enquiry status and client notes; proposals' client amounts; budget estimate, approved and actual amounts; client invoices and inbound payments; shared designs, menus, programme, invitations; vendor names and client descriptions; own guest list standard fields; attendance; own rooming and travel; shared documents; tasks flagged client-visible; request responses | Client principals of that wedding per §6; all staff with module access | Staff per §5; clients only through the actions in §6 |
| INTERNAL | Everything not otherwise classed: unshared drafts, enquiry events not flagged internal-only, run-of-show, readiness items, staff assignments, tasks, vendor assignments' internal status, verification records, import jobs | Staff with module access per §5 | Staff per §5 |
| RESTRICTED-NOTES | `internal_notes` on hotels, vendors, projects, functions, enquiries, family groups, guests; `internal_rating`; `hotel_enquiry_events` with `internal_only`; `comments` with `is_internal`; `site_visits.outcome_internal`; incidents by default | Staff with module access per §5; never client, guest or demo principals | Same |
| RESTRICTED-FINANCE | `budget_lines.internal_cost_estimate` and `internal_cost_actual`; `vendor_proposals.internal_cost`; `hotel_proposals.internal_total_amount`; `room_blocks.internal_rate_amount`; `artist_bookings.fee_internal`; `vendor_quotes` (whole table); `cost_entries` (whole table); `project_final_accounts` cost and margin totals; `invoices` with direction received; `contracts` with party vendor or hotel; outbound `payments` | SA, FA on all records; PM on assigned projects; VC for vendor-side values; HT for hotel-side values | FA, SA; PM (estimates on assigned projects); VC (vendor quotes and vendor cost); HT (hotel internal amounts) |
| RESTRICTED-CONTACT | `hotel_contacts` (whole table); `vendors` contact name, phone, email; `external_venues` contacts; `vehicles.driver_phone` | SA; HT (hotels); VC (vendors); PM on assigned projects; HL on assigned projects for venues, drivers and hotel contacts; SM for hotels | HT, VC, PM, HL per resource |
| RESTRICTED-BANK | `vendors.bank_details_document_id` and the document behind it; `client_accounts` billing fields beyond name | SA, FA | FA, SA |
| SENSITIVE-GUEST | `guests.allergies_text`, `guests.accessibility_needs`, `guest_support_requests` of type dietary, accessibility or complaint | RG, HL and PM on assigned projects; SA; Client Owner for their own wedding; the guest for their own row | RG on assigned projects; the guest for their own row; CO |
| RESTRICTED-IDENTITY | `identity_documents` (whole table) and the files behind it | RG with `guests.identity_documents.read` on assigned projects; HL at check-in on assigned projects; SA break-glass (audited and alerted); the guest for their own document's existence and status only | RG; the guest uploading their own |
| SECRET | `password_hash`, `mfa_secret_ref`, `token_hash` columns, `storage_key` columns | SYS only; never serialised | SYS only |

Exports (SPEC §9) include PUBLIC, CLIENT and INTERNAL fields subject to the matrix, include RESTRICTED-FINANCE only for FA and SA, and never include SENSITIVE-GUEST, RESTRICTED-IDENTITY, RESTRICTED-BANK or SECRET (P-10).

---

## 5. Permission matrix: staff roles

Legend: **C** create, **R** read, **U** update, **D** delete (soft), **A** approve, decide or authorise, **S** share with the client (set client visibility), **X** export. A trailing **(a)** limits the actions to weddings the user is a member of; **(o)** limits them to records the user created or owns. **—** means no access. Where a resource name says "client fields" or "internal fields", the row covers only that visibility class. Every staff user holds their own notification preferences (W2 slice 2c, D-211) through the Notifications log row at own scope, as they read their own inbox; no other row is needed. Suspending a client account and lifting the suspension (its logins refused at sign-in, their sessions ended) is the Super Admin's and Finance's alone, whatever the account row's update grant says (D-215, `canSuspendClientAccount` in packages/policy). On the Functions row (§5.6), CD's "theme, dress code" and HL's "logistics notes" limit what they edit: both read the whole function of their own weddings (D-313).

### 5.1 Administration

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Staff users and global roles | CRUD | R | R | R | R | R | R | R | R |
| Client user logins (invite, reset, disable) | CRUD | CRU | — | CRU (a) | — | — | — | — | — |
| Roles and permissions | CRUD | R | R | R | R | R | R | R | R |
| Configurations (thresholds, labels, templates, escalation rules) | CRU | — | — | — | — | — | — | — | R |
| Audit log | RX | — | — | R (a) | — | — | — | — | R finance entities |
| Import jobs | CR | — | CR hotels | CR (a) guests | — | CR vendors | CR (a) guests | — | — |
| Notifications log | R | R (o) | R (o) | R (o) | R (o) | R (o) | R (o) | R (o) | R (o) |
| Hotel form contributors (find, export, correct, mask) | RUX | — | — | — | — | — | — | — | — |
| Developer page (updates, provider keys) | RU | — | — | — | — | — | — | — | — |
### 5.2 CRM and commercial

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Leads and lead activities | CRUD | CRUD | R | R | — | — | — | — | — |
| Client accounts and contacts | CRUD | CRUD | R | RU (a) | — | — | R (a) | R (a) | RU billing |
| Plans and plan modules | CRUD | R | — | — | — | — | — | — | R |
| Subscriptions | CRUD | CRU | R | — | — | — | — | — | RU status |
| Service agreements | CRUD | CRU | CRU hotel services | RU (a) | — | — | — | — | R |
| Payment milestones | CRUD | R | — | R (a) | — | — | — | — | CRUD |
| Payments inbound from clients | CRUD | R | — | R (a) | — | — | — | — | CRUD |
| Payments outbound to vendors and hotels | CRUD | — | R | R (a) | — | R (a) | — | — | CRUD |
| Payment ledger | R | — | — | — | — | — | — | — | R |

### 5.3 Hotels

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Destinations | CRUD | R | CRUD | R | R | R | R | R | R |
| Hotel profiles, client fields | CRUD | R | CRUD | R | R | R | R | R | R |
| Hotel internal rating and notes | RU | R | RU | R | — | — | — | — | — |
| Hotel contacts | CRUD | R | CRUD | R | — | — | — | R (a) | — |
| Room categories and venues | CRUD | R | CRUD | R | R | R | R | R | R |
| Rate cards and rate items | CRUD | R | CRUD | R | — | — | — | — | R |
| Verifications | CRU | R | CRU | R | R | R | R | R | R |
| Hotel media and rights status | CRUDS | RU rights | CRUDS | R | R | R | — | — | — |
| Wedding references | CRUD | R | CRUD | R | — | — | — | — | — |
| Saved hotels (created by clients) | R | R | R | R (a) | — | — | — | — | — |
| Hotel documents | CRUD | R | CRUD | R | — | — | — | — | — |
| Hotel information requests | CRUA | R | CRUA | R | — | — | — | — | — |

Hotel information requests (D-188) are the hotel information form's requests to hotels and their links. SM and PM read each request as a summary: the API answers them with the summary response model, without the recipient or the events, which only SA and HT read. Issuing a request's link, reissuing it and recording a share are U, audited with the action `share`; the matrix's S means sharing with the client, which a request never is.

### 5.4 Hotel consultancy

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Hotel enquiries, client fields | CRUD | CR | CRU | CRU (a) | — | — | — | — | R |
| Enquiry internal notes and internal-only events | CRU | R | CRU | CR (a) | — | — | — | — | — |
| Site visits | CRU | R | CRU | CRU (a) | — | — | — | — | — |
| Hotel proposals, client amounts | CRUS | R | CRUS | RUS (a) | — | — | — | — | R |
| Hotel proposals, internal amounts | RU | — | RU | R (a) | — | — | — | — | R |
| Booking milestones | CRU | R | CRU | CRU (a) | — | — | — | — | RU |

### 5.5 Wedding projects

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Wedding projects (create, edit, status) | CRUD | CR | R | CRU (a) | R (a) | R (a) | R (a) | R (a) | R |
| Project internal notes | RU | — | — | RU (a) | — | — | — | — | R |
| Project hotels and external venues | CRU | — | CRU | CRU (a) | R (a) | R (a) | R (a) | RU (a) | — |
| Project members, staff | CRUD | — | — | CRUD (a) | R (a) | R (a) | R (a) | R (a) | — |
| Project members, client users and their flags | CRUD | CRU | — | CRUD (a) | — | — | — | — | — |

### 5.6 Functions, programme and run-of-show

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Functions | CRUD | R | R (a) | CRUD (a) | RU (a) theme, dress code | R (a) | R (a) | RU (a) logistics notes | R |
| Programme items (shared schedule) | CRUDS | — | — | CRUDS (a) | R (a) | R (a) | R (a) | CRU (a) | — |
| Run-of-show items | CRUD | — | — | CRUD (a) | R (a) | RU (a) vendor cues | R (a) | CRU (a) | — |
| Readiness checklist items | CRU | — | — | CRU (a) | RU (a) | RU (a) | RU (a) | CRU (a) | — |
| Readiness exceptions (Q10: Eva's authorised personnel only) | A | — | — | request only | request only | request only | request only | request only | — |
| Function status (planned, confirmed, cancelled) | U | — | — | U (a) | — | — | — | — | — |

### 5.7 Budget and finance

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Budget categories | CRUD | R | R | R | R | R | R | R | CRUD |
| Budget lines, client-facing amounts | CRUDS | — | RU hotel lines | CRUS (a) | R (a) | RU (a) vendor lines | — | R (a) | CRUS |
| Budget lines, internal cost | RU | — | RU hotel lines | RU (a) | — | RU (a) vendor lines | — | — | RU |
| Cost entries | CRUD | — | CR hotel | CR (a) | — | CR (a) | — | — | CRUD |
| Vendor quotes | CRUD | — | — | R (a) | — | CRUD | — | — | R |
| Contracts with the client | CRUS | R | — | RUS (a) | — | — | — | — | CRUS |
| Contracts with vendors and hotels | CRU | — | CRU hotel | R (a) | — | CRU vendor | — | — | RU |
| Invoices issued to the client | CRUS | R | — | R (a) | — | — | — | — | CRUS |
| Invoices received from vendors and hotels | CRU | — | CR hotel | R (a) | — | CR (a) vendor | — | — | CRU |
| Final accounts | CRUA | — | — | RU (a) | — | — | — | — | CRUA |

### 5.8 Vendors, artists and production

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Vendor categories | CRUD | R | R | R | R | CRU | R | R | R |
| Vendor profiles, client fields | CRUD | R | — | R | R | CRUD | — | R | R |
| Vendor contacts | RU | — | — | R (a) | — | RU | — | R (a) | — |
| Vendor internal rating and notes | RU | — | — | R (a) | — | RU | — | — | — |
| Vendor bank details | R | — | — | — | — | RU | — | — | RU |
| Vendor availability | CRU | — | — | R | — | CRU | — | — | — |
| Vendor assignments and client decisions | CRUD | — | — | CRU (a) | R (a) | CRU | — | R (a) | R |
| Vendor proposals, client amounts | CRUS | — | — | RUS (a) | R (a) | CRUS | — | — | R |
| Vendor proposals, internal cost | RU | — | — | R (a) | — | RU | — | — | R |
| Vendor deliverables | CRUD | — | — | CRUA (a) | R (a) | CRU | — | U (a) mark delivered | — |
| Artist bookings | CRUD | — | — | CRU (a) | R (a) | CRU | — | R (a) | — |
| Artist fee, internal | RU | — | — | R (a) | — | RU | — | — | R |
| Production items | CRUD | — | — | CRU (a) | R (a) | CRU | — | CRU (a) | — |

### 5.9 Creative, approvals and client requests

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Design items and versions | CRUDS | — | — | CRUS (a) | CRUDS (a) | R (a) | R (a) | R (a) | — |
| Comments, internal | CRUD | CR (o) UD | CR (o) UD | CR (a) UD (o) | CR (a) UD (o) | CR (a) UD (o) | CR (a) UD (o) | CR (a) UD (o) | CR (o) UD |
| Comments, client-visible replies | CRUD | — | CRU hotel threads | CRU (a) | CRU (a) design threads | CRU (a) proposal threads | CRU (a) guest threads | — | CRU invoice threads |
| Client requests (questions, change requests, support) | CRUDA | R | RU hotel-related | CRUA (a) | RU (a) | RU (a) | RU (a) | RU (a) | R |
| Approvals, submit for decision | CRU | — | C hotel proposals | CRU (a) | C (a) designs, invitations | C proposals | — | — | C budget lines, contracts, invoices |
| Approval decisions, on the client's behalf with evidence | A | — | — | A (a) | — | — | — | — | — |
| Live chat conversations and messages (Q20) | CRUD | CRU | CRU hotel conversations | CRU (a) | R (a) | R (a) | CRU (a) guest conversations | CRU (a) | R |

### 5.10 Guests and RSVP

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Invitations and versions | CRUDS | — | — | CRUS (a) | CRUS (a) | — | RU (a) | — | — |
| Invitation distribution (recipients, send) | CRU | — | — | R (a) | — | — | CRU (a) | — | — |
| Family groups and guests, standard fields | CRUD | — | — | CRU (a) | — | — | CRUD (a) | RU (a) | — |
| Guest sensitive fields (allergies, accessibility) | R | — | — | R (a) | — | — | RU (a) | R (a) | — |
| Guest internal notes | RU | — | — | R (a) | — | — | CRU (a) | R (a) | — |
| Identity documents | R break-glass | — | — | — | — | — | CRU (a) with explicit grant | R (a) check-in only | — |
| Attendance | CRU | — | — | RU (a) | — | — | CRU (a) | R (a) | — |
| Function check-ins | CRU | — | — | CRU (a) | — | — | CRU (a) | CRU (a) | — |
| RSVP tokens (issue, revoke) | CRU | — | — | CRU (a) | — | — | CRU (a) | — | — |
| RSVP responses (submission log) | R | — | — | R (a) | — | — | CR (a) | — | — |
| Guest support requests | CRU | — | — | RU (a) | — | — | CRU (a) | CRU (a) | — |

### 5.11 Rooms, travel and transport

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Room blocks, client fields | CRU | — | CRU | CRU (a) | — | — | R (a) | R (a) | R |
| Room blocks, internal rate | RU | — | RU | R (a) | — | — | — | — | R |
| Room allocations and occupants | CRUD | — | R | RU (a) | — | — | CRU (a) | CRUD (a) | — |
| Travel segments | CRU | — | — | R (a) | — | — | CRU (a) | CRU (a) | — |
| Vehicles, transfers, passengers | CRUD | — | — | RU (a) | — | R (a) transport vendor | R (a) | CRUD (a) | — |
| Guest departures | CRU | — | — | R (a) | — | — | RU (a) | CRU (a) | — |
| Lost and found | CRU | — | — | RU (a) | — | — | R (a) | CRU (a) | — |

### 5.12 Menus

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Menus, versions, items | CRUDS | — | — | CRUS (a) | R (a) | CRU (a) | R (a) | R (a) | — |
| Headcounts | CR | — | — | CR (a) | — | R (a) | R (a) | R (a) | — |

### 5.13 Tasks, staffing and incidents

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Tasks | CRUD | CRU (o) | CRU (o) | CRUD (a) | CRU (a) | CRU (a) | CRU (a) | CRU (a) | CRU (o) |
| Task dependencies | CRUD | — | — | CRUD (a) | CR (a) | CR (a) | CR (a) | CR (a) | — |
| Staff assignments | CRUD | — | — | CRUD (a) | R (o) | R (o) | R (o) | CRU (a) | — |
| Incidents (report, assign, escalate, resolve, close) | CRUD | — | — | CRUA (a) | CR (a) | CR (a) | CR (a) | CRU (a) | — |

### 5.14 Documents and media

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Documents on records the role can reach | CRUD | CRU | CRU | CRUD (a) | CRU (a) | CRU | CRU (a) | CRU (a) | CRU |
| Set client visibility on a document | S | — | S hotel proposals | S (a) | S (a) designs | S proposals | — | — | S invoices, client contracts |
| Media assets | CRUD | RU rights, showcase | CRUD hotels | R, CUD (a) designs, invitations | CRUD (a) designs, invitations | CRUD vendors | — | — | — |
| Expiring access links | CRUD | C (o) | C (o) | C (a) | C (a) | C (o) | C (a) | C (a) | C (o) |

A hotel's documents library (the fact sheets, menus, beverage menus, floor plans and other files a hotel sends, D-187) follows the §5.3 row "Hotel documents" for its documents and their expiring links, not the first and last rows above, and its documents are never set client-visible.

### 5.15 Closure, feedback and public website

| Resource | SA | SM | HT | PM | CD | VC | RG | HL | FA |
|---|---|---|---|---|---|---|---|---|---|
| Closure checklist items | CRU | — | — | CRU (a) | — | RU (a) vendor completion | — | RU (a) departures, lost and found | RU final accounts |
| Close the project | A | — | — | A (a) when the checklist is complete and final accounts are approved | — | — | — | — | — |
| Archive the project after the window (Q23) | A | — | — | request only | — | — | — | — | — |
| Approve a retention deletion proposed by the retention job (Q17) | A | — | — | — | — | — | — | — | — |
| Guest data requests (find, export, erase) | RXD | — | — | — | — | — | — | — | — |
| Client feedback | R | R | — | R (a) | — | — | — | — | — |
| CMS pages and showcase items | CRUD | CRU | R | R | R | R | R | R | R |

### 5.16 Reports and exports
| Report (SPEC §9) | May run | May export | Excluded from the export |
|---|---|---|---|
| Lead source and conversion funnel | SA, SM | SA, SM | — |
| Subscription status and payment history | SA, SM, FA | SA, FA | — |
| Hotel shortlist, enquiries, site visits, booking milestones | SA, HT, SM, PM (a) | SA, HT | Internal amounts unless FA or SA |
| Wedding progress, deadlines, approval tracker | SA, PM (a), SM | SA, PM (a) | — |
| Budget estimate, approved, payments, actual, variance (client view) | SA, FA, PM (a) | SA, FA, PM (a) | — |
| Internal cost and margin variance | SA, FA, PM (a) | SA, FA | — |
| Vendor selection, contracts, deliverables, payment status | SA, VC, PM (a), FA | SA, VC, FA | Bank details |
| RSVP progress and function attendance | SA, RG (a), PM (a), HL (a) | SA, RG (a), PM (a) | Sensitive guest fields |
| Rooming list and arrival or departure manifests | SA, HL (a), RG (a), PM (a) | SA, HL (a) | Identity documents; the hotel rooming list export carries names, dates and room category only and is audited |
| Function schedules, run-of-show, production readiness | SA, PM (a), HL (a), VC (a) | SA, PM (a) | — |
| Overdue tasks, incidents, final reconciliation, closure report | SA, PM (a), FA | SA, PM (a) | Margin unless FA or SA |

---

## 6. Permission matrix: client, guest and demo principals

Same legend as §5. "Own" means the wedding or account the principal belongs to; no client principal ever reaches another wedding. CR is the single client role after AMPM's decision (Q5): the two representatives have the same rights. A principal's own inbox holds only the in-app notices addressed to them; marking one read is a read receipt, so the read grant covers it (staff read theirs through the Notifications log row, own scope). Rows marked "to confirm" wait for AMPM's answer on client-facing finance (Q4).

| Resource | CR (both representatives) | GU | DP |
|---|---|---|---|
| Hotel discovery (per entitlement §3) | R | — | R masked |
| Saved hotels and compare | CRUD own account | — | CRUD demo |
| Hotel assistance requests | CRU own | — | C, routed to Sales |
| Enquiry status, non-internal events, site visit dates, client feedback | R, U feedback | — | R sample |
| Hotel proposals, client amounts | R, comment, A | — | R sample |
| Wedding dashboard, overview, milestones | R | — | R sample |
| Family and decision-maker contacts (`account_contacts`) | R; changes through a request | — | — |
| Functions and shared programme | R | R invited functions only | R sample |
| Client budget: estimate, approved, actual amounts of client-visible lines | To confirm (Q4); internal data never | — | R sample masked |
| Invoices issued to the client, inbound payments, milestones | To confirm (Q4) | — | — |
| Pay a milestone online (A-2) | — (not in the first release, Q4) | — | — |
| Vendor options, client descriptions, portfolios | R, comment | — | R sample |
| Vendor decision (interested, shortlisted, selected, declined) | U (either representative) | — | — |
| Vendor proposals, client amounts | R, A | — | R sample |
| Shared design versions | R, comment, A | — | R sample |
| Invitations and save-the-dates, shared versions | R, A | — | — |
| Family groups and guests, standard fields | R approved summaries only (Q7) | own group: R members, U attendance and dietary, C members up to allowance | — |
| Guest sensitive fields (allergies, accessibility) | — | own row: RU | — |
| Guest internal notes | — | — | — |
| Identity documents | — | own: C upload when the project requires it, R status only | — |
| Attendance and RSVP progress | R summaries | own group: RU | R sample |
| Rooming (own guests) | R summaries | own allocation once confirmed: R | — |
| Travel and transport (own guests) | R summaries | own group: CRU travel details when requested | — |
| Menus, shared versions | R, A | — | R sample |
| Client requests: questions, change requests, support | CRU own | C support request | C, routed to Sales |
| Approval decisions | A (either representative; P-9 on-behalf with a note) | — | — |
| Shared documents | R, download | R documents shared to guests | R sample |
| Upload documents (signed contract, guest list file) | C | — | — |
| Tasks flagged client-visible (pending decisions) | R | — | — |
| Notification preferences | own | — | own |
| Notifications (own inbox) | R | — | R |
| Feedback after the wedding | C | — | — |
| Exports | To confirm (Q4); never guest data | — | — |
| Live chat (Q20) | CRU own conversations | — | C, routed to Sales |

Guest link rules (P-4 changed by Q7): a link identifies a side (bride or groom) or the whole wedding, and a guest identifies their household against the loaded list before responding; a household link remains possible. The RSVP portal never shows counts, other households, budgets or staff names. A submitted response is locked; corrections go to the RSVP team. Revoking a link invalidates it immediately; a new link is issued. Every submission writes an `rsvp_responses` snapshot.

Demo prospect rules (P-7 changed by Q3): the demo is authorised by AMPM after an enquiry, opened with mobile OTP, limited to the configured locations and hotels with indicative prices and street view, and expires after the configured duration; it is reset to the seed state on a schedule. Nothing a demo user creates is visible to any other principal except Sales.

---

## 7. Status transitions and who may make them

Status lists are the enumerations on each table in data-model.md. This section adds the allowed transitions and the principal that may trigger each one (audit GP-19). "System" means the automation in §8.

### Subscription
| From | To | Who |
|---|---|---|
| pending_payment or trial | active | System on payment succeeded; FA, SM or SA manually, with a payment record attached |
| active | expiring | System, at `ends_at` minus the configured notice period |
| expiring | expired | System, at `ends_at` |
| active or expiring | suspended | SA, FA (non-payment, dispute) with reason |
| suspended or expiring | active | SA, FA from a suspension; SA alone from expiring, by extending the end date past the notice period (D-216) |
| any | cancelled | SA, SM with reason; a client asks for cancellation through a client request; System for a `pending_payment` subscription left unpaid past the configured window (D-214) |
| expired or cancelled | active | New subscription row; the old one is never reactivated |

### Hotel enquiry
| From | To | Who |
|---|---|---|
| draft | submitted | Either CR; SM or HT on the client's behalf |
| submitted | awaiting_hotel | HT |
| awaiting_hotel | response_received | HT |
| response_received | negotiating | HT |
| negotiating or response_received | visit_scheduled | HT, PM (a) |
| any active | proposal_received | HT |
| proposal_received | client_decision | HT, PM (a), when a proposal is shared |
| client_decision | confirmed | HT, SA, only when a booking milestone of type confirmed is done and a contract is signed |
| any | closed | HT, SA, PM (a), with an outcome; Either CR while the enquiry is active, with the outcome withdrawn |

### Wedding project
| From | To | Who |
|---|---|---|
| setup | planning | PM (a), SA |
| planning | approvals | PM (a) |
| approvals | pre_production | PM (a), when the configured key approvals are approved |
| pre_production | ready | PM (a), SA, when every confirmed function is ready |
| ready | live | PM (a), SA |
| pre_production or ready | live | System, when its first function goes live |
| ready | pre_production | PM (a), SA, with a reason |
| live | ready | PM (a), SA, with a reason |
| live | closure | PM (a), SA, once every function of it is over |
| closure | closed | PM (a), SA, only when the closure checklist is complete and final accounts are approved by FA |
| any | on_hold | PM (a), SA, with reason; approvals are paused |
| on_hold | previous status | PM (a), SA |
| closed | closure | SA only, audited |

### Approval
| From | To | Who |
|---|---|---|
| draft | submitted | The requester per §5.9 |
| submitted | approved, revision_requested or rejected | Either CR; PM (a) or SA on the client's behalf with a note or record (P-9 confirmed). Approved needs `required_decisions` approvals, one by default; one rejection or revision request moves it immediately |
| any | superseded | System, when a new version of the record is created or the record is closed (D-317) |

### Vendor assignment
| From | To | Who |
|---|---|---|
| option or shortlisted | shortlisted or declined | Either CR as a client decision; VC, PM (a) or SA recording the client's decision |
| option or shortlisted | selected | Either CR; PM (a) or SA on the client's behalf with evidence |
| selected | contracted | System, when the contract is signed |
| contracted | delivering | System, when the first of the work is under way |
| contracted or delivering | selected | System, when the contract is ended |
| delivering | completed | PM (a), when every deliverable is accepted |
| any | cancelled | PM (a), VC, SA, with reason |

The System's three moves follow from what a person did, in the same change (D-335): whoever may move a vendor's contract signs or ends it, and whoever may mark a deliverable starts the work.

### Vendor deliverable
| From | To | Who |
|---|---|---|
| pending or rejected | in_progress | VC, PM (a), SA |
| pending, in_progress or rejected | delivered | VC, PM (a), SA, HL (a) |
| delivered | in_progress | VC, PM (a), SA, when it was marked by mistake |
| delivered | accepted | PM (a) |
| delivered or accepted | rejected | PM (a), with what to put right |

### Function status and readiness
| From | To | Who |
|---|---|---|
| planned | confirmed | PM (a) |
| planned or confirmed | cancelled | PM (a), SA |
| readiness: not_started, in_progress, blocked, ready | derived | System, from the readiness checklist; an exception needs SA, Eva's authorised personnel (P-8 changed by Q10) |
| ready | live | PM (a), SA, HL (a) on the day |
| live | completed | PM (a), SA |
| live | ready | PM (a), HL (a), SA, with a reason |
| completed | live | PM (a), SA, with a reason |

### Incident
| From | To | Who |
|---|---|---|
| open, in_progress or escalated | assigned | PM (a), HL (a), SA |
| assigned or escalated | in_progress | The assignee, PM (a), HL (a), SA |
| any open state | escalated | The assignee, PM (a), HL (a), SA, or System per the escalation rules |
| open, assigned, in_progress or escalated | resolved | The assignee, PM (a), HL (a), SA; a critical incident requires resolution notes |
| resolved | closed | PM (a), SA |
| resolved or closed | assigned | The assignee, PM (a), HL (a), SA |
| resolved or closed | open | PM (a), HL (a), SA |

### Task
| From | To | Who |
|---|---|---|
| not_started or in_progress | in_progress, blocked, completed | The owner, PM (a), SA |
| blocked or completed | in_progress, completed | The owner, PM (a), SA |
| any | cancelled | The creator, PM (a), SA |

### Room allocation
| From | To | Who |
|---|---|---|
| requested or confirmed | proposed | HL (a), RG (a), PM (a), SA |
| proposed | confirmed | HL (a), SA |
| confirmed | checked_in | HL (a), SA |
| checked_in | checked_out | HL (a), SA |
| checked_in | confirmed | HL (a), SA |
| checked_out | checked_in | HL (a), SA |
| any | cancelled | HL (a), PM (a), SA |

### Client request
| From | To | Who |
|---|---|---|
| submitted | under_review | The assigned staff member |
| under_review | clarification_requested | The assigned staff member |
| under_review | answered (question) | The assigned staff member |
| under_review | accepted or rejected (change request) | PM (a), SA |
| accepted | implemented | PM (a) |
| any | withdrawn | The requester |
| under_review | answered (support request) | The assigned staff member |
| clarification_requested or answered | under_review | The assigned staff member; Either CR, by writing back |
| answered, rejected or implemented | closed | The assigned staff member, PM (a), SA |

### Project closure checklist (SPEC §7 closure statuses)
The spec's closure sequence (open items, departure, vendor reconciliation, final accounts, closure review, closed) maps to the eight items of a wedding's closing list (D-427). Each item is read and completed by the role in §5.15, and may be asked to stay open by the same; only a Super Admin allows that ("Exception to a check"), and never for the final account. The project closes per the wedding project table above.

### Hotel information request
| From | To | Who |
|---|---|---|
| open | submitted | System, when a verified contributor submits the hotel form |
| submitted | in_review | SA, HT, claiming the request for review |
| in_review | submitted | SA, HT, releasing the claim |
| in_review or submitted | changes_requested | SA, HT, with a note to the hotel |
| changes_requested | submitted | System, when a verified contributor submits the form again |
| in_review | merged | SA, HT, through the merge |
| submitted or in_review | rejected | SA, HT, with a reason |
| open or changes_requested | revoked | SA, HT, with a reason; System, when the hotel is deleted |
| submitted or in_review | revoked | System, when the hotel is deleted |
| merged | changes_requested | SA, HT, reopening the request, refused while another request for the hotel is live |

A request's expiry is worked out from `expires_at`, never stored as a status. The moves a hotel's people cause are the System's, since this table names no hotel actor (D-188). Deleting a hotel revokes its live request, whatever its live status, so a deleted hotel never keeps one (D-188 §3).

### Contract
| From | To | Who |
|---|---|---|
| draft | sent | SA, HT, PM (a), VC, FA, each on the contracts §5.7 lets them change |
| draft or sent | signed | SA, HT, PM (a), VC, FA, each on the contracts §5.7 lets them change, with the signed paper attached and the day it was signed |
| signed | active | SA, HT, PM (a), VC, FA, each on the contracts §5.7 lets them change |
| signed or active | completed | SA, HT, PM (a), VC, FA, each on the contracts §5.7 lets them change |
| any | terminated | SA, HT, PM (a), VC, FA, each on the contracts §5.7 lets them change, with a reason |

Signing a contract with a hotel or a vendor commits the budget lines it pays for, each of which the family has approved, and ending it lets them go again. Signing one with a hotel marks the "Contract signed" step of its enquiry done, and ending it takes that step back (D-324). Signing one with a vendor of the wedding moves that vendor to contracted, and ending the last such contract moves it back to selected (D-335). Taking a vendor off a wedding ends its contracts that are not signed yet; one that is signed has to be ended first, by whoever §5.7 lets change it (D-335). All of these are the System's, in the same change.

### Payment milestone
| From | To | Who |
|---|---|---|
| pending | invoiced | System, when its invoice goes out |
| pending or invoiced | paid | System, when what the client paid covers it |
| paid | pending or invoiced | System, when a payment is taken off or given back, or its amount grows |
| invoiced | pending | System, when its invoice is cancelled |
| pending or invoiced | waived | SA, FA, with a reason |
| waived | pending or invoiced | SA, FA, taking that back |

### Invoice
| From | To | Who |
|---|---|---|
| draft | issued | SA, FA, with its PDF attached |
| draft or issued | cancelled | SA, FA, with a reason |
| issued | partially_paid or paid | System, when a payment is written down against it |
| partially_paid | paid | System, when a payment is written down against it |
| paid | partially_paid | System, when a payment is taken off or given back |
| partially_paid or paid | issued | System, when every payment is taken off or given back |

The invoices are made in AMPM's accounts software and kept here (Q16). One AMPM received from a hotel or a vendor is a draft at no time: it is there to be paid from the day it is written down. Whether a milestone or an invoice is late is worked out from its day, never stored as a status (D-325). Letting a milestone go cancels an invoice of it that nothing was paid on.

### Design
| From | To | Who |
|---|---|---|
| briefing | in_progress | System, when its first version is started |
| in_progress | briefing or approved | System, when the version being worked on is deleted |
| in_progress or approved | review | System, when a version is shown to the family |
| review | approved | System, when the family says yes, or a newer version than the one they agreed to is taken back |
| review | in_progress | System, when the family says no or asks for a change, or the version is taken back |
| approved | in_progress | System, when a newer version is started |
| briefing, in_progress, review or approved | archived | CD (a), PM (a), SA, which takes back a version the family is deciding on |
| archived | briefing, in_progress or approved | CD (a), PM (a), SA |

A design stands where its versions put it, so nobody sets its status by hand, except to put it away and to bring it back (D-336).

### Design version
| From | To | Who |
|---|---|---|
| draft | shared | CD (a), PM (a), SA, with at least one picture, and every picture checked and cleared for use |
| shared | withdrawn | CD (a), PM (a), SA, which ends the question |
| shared | approved, revision_requested or rejected | System, when the family's answer is settled (the Approval table above) |
| shared, revision_requested or rejected | superseded | System, when a newer version is shared |
| approved | superseded | System, when the family says yes to a newer version |

What the family was shown stays as it was: its words and its pictures change only while it is a draft (AC-09.1). A draft may be deleted by whoever may delete designs (§5.9), and its number is free again, since the family never saw it.

### Invitation
| From | To | Who |
|---|---|---|
| draft | review | System, when a version is shown to the family |
| draft | approved | System, when the version being worked on is deleted |
| review | approved | System, when the family says yes, or a newer version than the one they agreed to is taken back |
| review | draft | System, when the family says no or asks for a change, or the version is taken back |
| approved | draft or review | System, when a newer version is started or shown |
| draft, review or approved | closed | CD (a), PM (a), SA, which takes back a version the family is deciding on |
| closed | draft or approved | CD (a), PM (a), SA |

An invitation stands where its versions put it, as a design does (D-338). A yes makes it approved and sends nothing (AC-09.7): who gets it and when is the RSVP team's own act (§5.10), which moves each household's message (below) and never the invitation.

### Invitation version
| From | To | Who |
|---|---|---|
| draft | shared | CD (a), PM (a), SA, with its words written for everyone or for each side, and every picture checked and cleared for use |
| shared | withdrawn | CD (a), PM (a), SA, which ends the question |
| shared | approved, revision_requested or rejected | System, when the family's answer is settled (the Approval table above) |
| shared, revision_requested or rejected | superseded | System, when a newer version is shared |
| approved | superseded | System, when the family says yes to a newer version |

The family says yes to a version as a whole: its pictures, and its words for both sides. After it was shown nothing of it changes; a draft may be deleted by whoever may delete invitations (§5.10).

### Message to a household
| From | To | Who |
|---|---|---|
| waiting | sending or by_hand | System, when its time comes |
| waiting | cancelled | System, when the household has answered or left the list, the family no longer stands by the words, or the wedding is over; RG (a), SA, with its batch |
| waiting | failed | System, when nobody of the household can be reached |
| by_hand | cancelled | RG (a), SA, with its batch |
| sending | sent, failed or cancelled | System, as the mail server or the provider says, or when its batch was called off meanwhile |
| sending | waiting | System, when guests are to be left alone by the time it is its turn, or when it never reached the queue |
| sent | delivered or failed | System, as the mail server or the provider says |
| delivered | failed | System, when it came back after all |
| by_hand | sent or failed | RG (a), SA, who sent it from their own WhatsApp |
| sent or failed | by_hand | RG (a), SA, when a message sent by hand was written down by mistake |
| failed | waiting | RG (a), SA, to try again |

The RSVP team sends an approved invitation in a batch, one message to each household, and never between 21:00 and 09:00 in India. Where the batch stands (scheduled, sending, by hand, done) is worked out from its messages and never stored; it can be called off until the last of them has left, and what has gone stays sent (D-372).

### Guest link
| From | To | Who |
|---|---|---|
| open | stopped | RG (a), PM (a), SA; System, when its household is taken off the list |

A stopped link never opens again: a new one is a new row. Stopping one ends every session on it at its next request. Whether a link has run out is worked out from its last day and the wedding's, never stored as a status, and whoever may change it can give it a later day (D-364).

### Guest help request
| From | To | Who |
|---|---|---|
| open | resolved | RG (a), HL (a), PM (a), SA, by saying whose household it is, or that what a household asked is done |
| open or resolved | closed | RG (a), HL (a), PM (a), SA, with a reason |

A guest opens one from the side's or the wedding's link when the list does not know them, or from a link that no longer opens; it changes nobody's place on the list. Once it is resolved, the same name and number open that household, with a code sent to that number. Closing one that was resolved says that it was the wrong household: they open it no more, and the pages opened by a shared link end (D-364). A household that is known opens one from its own page, a correction once its reply is sent and a question before; its answers are then changed by the team alone, and it is settled once (D-365).

### Menu
| From | To | Who |
|---|---|---|
| draft | review | System, when a version is shown to the family |
| draft | approved | System, when the version being worked on is deleted |
| review | approved | System, when the family says yes, or a newer version than the one they agreed to is taken back |
| review | draft | System, when the family says no or asks for a change, or the version is taken back |
| approved | draft or review | System, when a newer version is started or shown |
| draft, review or approved | closed | PM (a), SA, which takes back a version the family is deciding on |
| closed | draft or approved | PM (a), SA |

A menu stands where its versions put it, as a design does (D-378). Its function's guests never move it: how many come is counted from their answers, and what the hotel or the caterer was told is a record of its own.

### Menu version
| From | To | Who |
|---|---|---|
| draft | shared | PM (a), SA, with a dish on it, for a function that goes ahead |
| shared | withdrawn | PM (a), SA, which ends the question |
| shared | approved, revision_requested or rejected | System, when the family's answer is settled (the Approval table above) |
| shared, revision_requested or rejected | superseded | System, when a newer version is shared |
| approved | superseded | System, when the family says yes to a newer version |

The family says yes to a version as a whole: every dish of it. After it was shown nothing of it changes; a draft may be deleted by whoever may delete menus (§5.12).

### Room block
| From | To | Who |
|---|---|---|
| requested | held or contracted | HT, PM (a), SA |
| held | requested or contracted | HT, PM (a), SA |
| contracted | requested or held | HT, PM (a), SA |

How far the hotel has gone (D-382). That some or all of the rooms went back is not a status: it is read from how many are held and how many were given back.

### Readiness check
| From | To | Who |
|---|---|---|
| pending or blocked | done | PM (a), HL (a), CD (a), VC (a), RG (a), SA |
| pending | blocked | PM (a), HL (a), CD (a), VC (a), RG (a), SA, with what it is stuck on |
| blocked or done | pending | PM (a), HL (a), CD (a), VC (a), RG (a), SA |
| any | not_applicable | PM (a), HL (a), SA, only for a check that is not required |
| not_applicable | pending | PM (a), HL (a), SA |

A required check is met by being done, and by nothing else but an exception (D-401).

### Exception to a check
| From | To | Who |
|---|---|---|
| none, refused or ended | asked | PM (a), HL (a), CD (a), VC (a), RG (a), SA, for a required check that is still open |
| asked | none | PM (a), HL (a), CD (a), VC (a), RG (a), SA |
| asked | allowed or refused | SA |
| allowed | ended | System, when its time is up; SA |
| allowed, refused or ended | none | System, once the check is done |

While an allowed exception has time left its check holds nothing up (D-402).

### Artist booking
| From | To | Who |
|---|---|---|
| enquiry | held, confirmed, performed or cancelled | PM (a), VC, SA |
| held | enquiry, confirmed, performed or cancelled | PM (a), VC, SA |
| confirmed | enquiry, held, performed or cancelled | PM (a), VC, SA |
| performed | enquiry, held, confirmed or cancelled | PM (a), VC, SA |
| cancelled | enquiry, held, confirmed or performed | PM (a), VC, SA |

A correction is as common as a step, so an act moves from any place to any other, each time on the record. Held, confirmed and performed need to say who it is (D-405).

### Production item
| From | To | Who |
|---|---|---|
| planned | ordered, delivered, installed, tested or struck | PM (a), VC, HL (a), SA |
| ordered | planned, delivered, installed, tested or struck | PM (a), VC, HL (a), SA |
| delivered | planned, ordered, installed, tested or struck | PM (a), VC, HL (a), SA |
| installed | planned, ordered, delivered, tested or struck | PM (a), VC, HL (a), SA |
| tested | planned, ordered, delivered, installed or struck | PM (a), VC, HL (a), SA |
| struck | planned, ordered, delivered, installed or tested | PM (a), VC, HL (a), SA |

A check is done once everything linked to it is tested, and open again once one of them no longer is, by the hand of whoever moved it (AC-13.4, D-405). Taking a thing down once the function is over opens nothing.

### Run-of-show cue
| From | To | Who |
|---|---|---|
| pending | in_progress, done or skipped | The assignee, PM (a), HL (a), VC (a), SA |
| in_progress | pending, done or skipped | The assignee, PM (a), HL (a), VC (a), SA |
| done | pending, in_progress or skipped | The assignee, PM (a), HL (a), VC (a), SA |
| skipped | pending, in_progress or done | The assignee, PM (a), HL (a), VC (a), SA |

The assignee is whoever calls the cue. VC (a) moves the cues of vendors only. A skipped cue says why (D-407).

### Shift
| From | To | Who |
|---|---|---|
| planned | confirmed | System, when its times are sent |
| confirmed | planned | System, when something of it is changed |
| planned or confirmed | on_duty | The assignee, PM (a), HL (a), SA |
| on_duty | off_duty | The assignee, PM (a), HL (a), SA |
| on_duty | confirmed | The assignee, PM (a), HL (a), SA |
| off_duty | on_duty | The assignee, PM (a), HL (a), SA |
| planned or confirmed | cancelled | PM (a), HL (a), SA |
| cancelled | planned | PM (a), HL (a), SA |

The assignee is whoever is on the shift. A shift is taken off by its status, so that whoever was on it hears of it too (D-409).

### Lost property
| From | To | Who |
|---|---|---|
| logged | claimed, returned or disposed | PM (a), HL (a), SA |
| claimed | logged, returned or disposed | PM (a), HL (a), SA |
| returned | claimed | PM (a), HL (a), SA |
| disposed | logged | PM (a), HL (a), SA |

Claimed and returned name a guest of the wedding or somebody else by name, and disposed says what became of it (D-425).

### Final account
| From | To | Who |
|---|---|---|
| draft | reconciled | PM (a), FA, SA |
| reconciled | approved | FA, SA |
| reconciled | draft | PM (a), FA, SA |
| approved | draft | FA, SA |
| approved | reconciled | PM (a), FA, SA |

Whoever prepared it does not approve it, unless the setting `finance.final_account` says that one person may. Going back to draft says why. An approved one is prepared again only when it says something else than it did then (D-426).

---

## 8. Automation performed by the system principal

Mapped from SPEC §8. The system acts without a user but every change is still written to `audit_events` with `actor_type = system`.

| Trigger | Action |
|---|---|
| Payment webhook succeeded for a subscription | Set the subscription active and grant exactly its plan's modules |
| Daily, for hotel verifications older than `maxAgeDays` in configuration `hotel.verification_policy` | Mark the verification and dependent rate cards stale; show the stale label; never present stale rates as confirmed |
| Every 15 minutes, when the server's free disk space is below `warnGiB`, or below `floorGiB`, in configuration `storage.disk_guard` (D-177) | Notify the active Super Admin and Hotel team staff in-app and by email, on a move to a worse level and then at most once a day per level; one in-app notice when the space is back above `warnGiB` |
| Approval submitted | Notify the client approvers of that wedding and the requesting staff member |
| Material client request accepted, or a budget line, date or venue changes beyond the configured threshold | Note the change (`wedding_changes`) and give each person whose work it touches one task to look again, with a step for each affected function, task, contract, hotel enquiry and unpaid milestone (D-327). Vendor assignments and run-of-show items join when they are built |
| Attendance changes | Recalculate function totals and the numbers beside a menu, both counted at the next read (D-359, D-378); flag room allocations and transfers for the affected guests |
| Daily, `remindDaysBefore` days (configuration `rooms.release`) before rooms go back to a hotel, for those it holds or has signed for | Tell whoever runs the wedding and the Hotel team, once for each day they go back on, all of a wedding's rooms together (D-382) |
| Every 5 minutes, for people in a room who no longer come; and when somebody else changes a room that was confirmed | Tell the Hospitality members of that wedding, else whoever runs it: once for each person who drops out, and at most hourly for changes (D-383). Transfers join when they are built |
| Whenever a dashboard is read | Surface overdue tasks, unpaid milestones and unconfirmed vendors on the team's home and on the wedding, worked out as they are read, with no job (D-340, note 24). Checks of a function past their time join them while the wedding day is on (D-401) |
| Every minute, for a high or critical incident nobody has for longer than configuration `wedding_day.incidents` | Take it up to the Super Admins, once, and tell them and whoever runs the wedding (D-411) |
| Any notification sent | Log recipient, channel, timestamp and delivery status |
| Subscription reaches `ends_at` minus notice period, then `ends_at` | Move to expiring, then expired; notify Sales and the client; remove subscription modules only |
| Project closed plus three months (Q23) | Tell the PM (a) that the family read it to the end; the PM asks the SA to archive it (note 52); on approval set client memberships to removed; keep every record |
| Retention job (daily) | Propose deletions (identity documents, guest data, leads) per the configured policy; nothing is deleted until SA approves (Q8, Q17) |
| Demo accounts, on schedule | Reset demo data to seed |

---

## 9. Actions that must be audited

Every row below writes an `audit_events` row with before and after values. This is the concrete list behind SPEC §10 "audit trail for approvals, financial changes, permissions and important edits".

- Any change to `user_roles`, `role_permissions`, `project_members` or a user's status.
- Any change to `configurations`.
- Every approval submission and decision, including on-behalf decisions and their evidence.
- Every change to `budget_lines` amounts, `vendor_proposals`, `hotel_proposals`, `contracts`, `invoices`, `payments`, `payment_milestones`, `cost_entries`, `project_final_accounts`.
- Every change to a subscription or service agreement status.
- Every change of `client_visible`, `visibility`, `internal_only` or `is_internal` on any record (sharing and unsharing).
- Every status transition in §7.
- Every read of RESTRICTED-IDENTITY data, every read of RESTRICTED-FINANCE data by a Super Admin outside Finance, and every break-glass read.
- Every export, with the report name, filters and row count.
- Every change to `room_allocations` and `room_allocation_occupants` (SPEC §7 "keep change history").
- Every RSVP token issue, revocation and use: its issue, change and stop by who did it, and its use when a guest says that the household is theirs, by the link and the session and never by a name (D-364).
- Every deletion by a retention job.
- Every change to a household, a guest, their needs or a note on them, by the names of the fields alone: what was written is never in the history, so erasing a guest leaves nothing of them there (Q8, D-354). A family's file that is brought in is one row more, with the fields its columns were and the counts, never its name or its cells (D-360).

---

## 10. Permission keys

Keys follow `module.resource.action` with an optional `:assigned` or `:own` scope suffix, and are seeded from this matrix. Actions are `create`, `read`, `update`, `delete`, `approve`, `share`, `export`, plus class-specific reads such as `read_internal_cost`, `read_internal_notes`, `read_contacts`, `read_sensitive`, `read_identity`. Examples:

| Key | Meaning |
|---|---|
| `hotels.profiles.update` | Edit hotel client-facing fields (HT, SA) |
| `hotels.rate_cards.read` | Read rate cards and items (HT, SA, SM, PM, FA) |
| `hotels.contacts.read` | Read hotel sales contacts (HT, SA, SM, PM, HL:assigned) |
| `consultancy.proposals.share` | Set a hotel proposal to shared (HT, SA, PM:assigned) |
| `consultancy.proposals.read_internal_amount` | Read the internal total (HT, SA, FA, PM:assigned) |
| `projects.members.update:assigned` | Add or remove members on own projects (PM) |
| `budget.lines.read_internal_cost:assigned` | Read internal cost on own projects (PM) |
| `budget.lines.read_internal_cost` | Read internal cost everywhere (FA, SA) |
| `vendors.quotes.read` | Read raw vendor quotes (VC, FA, SA) |
| `approvals.decisions.create_on_behalf:assigned` | Record a client decision with evidence (PM) |
| `guests.identity_documents.read:assigned` | Read identity documents on own projects (RG with explicit grant, HL at check-in) |
| `guests.identity_documents.read` | Break-glass read everywhere (SA, audited and alerted) |
| `guests.sensitive.read:assigned` | Read allergies and accessibility needs (RG, HL, PM) |
| `functions.readiness.authorise_exception:assigned` | Authorise a readiness exception (nobody: only SA does, Q10, with the unscoped key) |
| `projects.close:assigned` | Close a project (PM; SA holds the unscoped key) |
| `reports.budget_internal.export` | Export internal cost and margin reports (FA, SA) |

Client and guest principals do not use permission keys; their access is computed from membership, entitlement (§3) and the fixed rules in §6.

---

## 11. Open questions for review

Each has a default in this draft; the audit Q number shows where AMPM's answer is needed.

1. **Readiness exception authority** (P-8). Project Manager plus Super Admin, or Super Admin only? (Q10)
2. **Break-glass reads** (P-5). Should Super Admin be able to read identity documents at all, or should that require two people? (Q8)
3. **On-behalf decisions** (P-9). Allowed with evidence, or never? (Q5)
4. **Vendor contacts after selection.** Decided and built (D-335): restricted, until whoever may change vendor contacts (§5.8) shows one to the family of one wedding, for a vendor that family has chosen. It is taken back the same way, and ends when the vendor comes off the wedding. (Q4, Q22)
5. **Client Owner edits to the guest list after invitations go out.** Allowed in this draft, with the RSVP team notified; AMPM may prefer changes to route through requests. (Q7)
6. **Client Viewer and the guest list.** No access in this draft, counts only. (Q7)
7. **Sales visibility of project budgets.** None in this draft; Sales sees service agreement fees only. (Q6)
8. **Hospitality access to hotel contacts** on assigned projects. Granted in this draft for on-site coordination. (Q6)
9. **Multiple required approvals.** `required_decisions` defaults to 1 for every record type; AMPM may set 2 for budget and contract approvals. (Q5)
10. **Engaged clients and hotel search.** This draft lets an engaged client without a live subscription see only the hotels linked to their project. AMPM may prefer the package to include discovery. (Q3, Q10)
11. **Client requests written down by AMPM** (D-321). The Project Manager creates one for the family on assigned weddings (§5, `CRUA (a)`), after a call or a meeting; AMPM's rows gave them `RUA (a)`. To confirm. Turning a client's chat message into a request needs no create right of its own: whoever may change that conversation may do it, the request is the client's, and it gives nobody the right to answer it.
12. **Budget lines** (D-322). A "hotel line" or a "vendor line" (§5.7) is one marked as bought from a hotel or from a vendor; the Hotel team and the Vendor Coordinator work on those, on any wedding and on their own, and neither can mark a line so that it leaves them. An amount the family approved is corrected by Finance alone, with a reason: the Super Admin and the Project Manager are refused, and ask the family about a new one. Only the Super Admin deletes a line, and none that the family is asked about or approved. The Project Manager and Finance both put lines to the family. A line made from a hotel proposal the family accepted starts out approved, and whoever may add a line may make one (D-323). To confirm.
13. **Contracts and what was spent** (D-324). A contract's kind decides who works on it (§5.7): the Hotel team keeps the hotels' and the Vendor Coordinator the vendors', on every wedding; Finance writes the client's and changes any; a Project Manager changes the client's on their own weddings and only reads the others; Sales reads the client's. Whoever keeps a contract marks it as signed. A cost is reached through its line: the Project Manager, the Hotel team and the Vendor Coordinator write one down on the lines they work on, and only Finance and the Super Admin put one right or take it off. To confirm.
14. **Milestones, invoices and what was paid** (D-325). Finance and the Super Admin keep a wedding's milestones and AMPM's own invoices, and write down every payment, in and out; a Project Manager reads them all on their own weddings, and Sales reads what clients owe. A hotel's invoice is written down by the Hotel team, on any wedding, and a vendor's by the Vendor Coordinator, on the weddings they are on; each also adds its first file and reads whether it is paid, and neither pays it or replaces that file. The family reads its own milestones, and an invoice once it is sent; never a draft, a cancelled one, or anything a hotel or a vendor asked AMPM for.
15. **What a family reads of its money** (D-326). Both representatives alike read the lines the team shared with their planned and approved amounts, the milestones, the invoices AMPM sent and what was paid, and download all of it as one statement. The planned amounts can be kept back by a setting. Either can say that an invoice is paid: Finance is told and looks in the bank, and only Finance or the Super Admin writes a payment down. A demo's sample wedding shows no budget. The two rows of §6 stay to be confirmed until AMPM answers Q4 and R7; until then this is how it is built.
16. **Large changes** (D-327, R18). Beyond 10 percent on a line, 5 percent of the whole budget, or a new date or place, others look again; the limits are the setting `weddings.large_changes`. The Project Manager puts to the family what moves the whole budget by 15 percent at most, counting what the family is deciding on already, and beyond that only a Super Admin asks. In the same way only a Super Admin says yes to a family's own change that would move it further. What a change costs is said by whoever may look after the request and work on the budget. The changes still to look at are read by everyone who reads the wedding, those about money only by those who read its whole budget, and by no client. To confirm.
17. **Vendors** (D-328). The Vendor Coordinator and the Super Admin keep the vendors, what they do, whom to ring, the rating, the notes and when each is free, on no wedding in particular. What the team reads of a vendor is its profile, without those parts; the list tells its rating to whoever keeps ratings, and when it is free to whoever reads that. The reads §5.8 gives a Project Manager and Hospitality on their own weddings are note 18. Bank details follow §4, not the Vendor Coordinator's cell of §5.8: Finance attaches the paper, Finance and the Super Admin open it, each opening is audited, and nobody else is told whether there is one. The pictures of a vendor's work follow "Media assets" (§5.14), at the vendor's own address and never set to everyone; whoever reads the profile may also see what a family would be shown, which holds the cleared pictures alone (D-329). No client reads any of this. To confirm.
18. **Vendor options** (D-330). An option is a vendor AMPM offers a wedding for one kind of work, for one function or for all of it. The Vendor Coordinator writes them on every wedding, a Project Manager on their own, and the Super Admin anywhere; a family reads one only once it is sent. A family's own answer is given by whoever approves for it, and may go straight from an option to a yes, or turn one down after shortlisting it. AMPM writes an answer down for one of them with a note of how it came or the message itself; a yes is written down by the Project Manager or the Super Admin alone (P-9). While a vendor is an option that still stands, or is chosen, on a wedding of theirs, a Project Manager reads its contact, rating and notes there and Hospitality its contact, through that wedding and nowhere else. When a vendor is free, and that another of AMPM's weddings has it on the same days, is told to whoever reads vendor availability; the other wedding is never named. To confirm.
19. **Vendor quotes and proposals** (D-332). The Vendor Coordinator and the Super Admin keep the quotes and say what a proposal costs AMPM. A Project Manager on the wedding reads both, may change the words and the client amount of a draft, and shares it; the cost and the quote behind it are refused from them. The Creative Director reads the client amounts and is told of no cost. A family reads a version once it is shared, never a draft, a quote, a cost or a margin. Whoever shares a price chooses where it goes in the budget among all of its lines, by name alone, and may have a new line planned for it, which follows from the right to share and gives no other right on the budget. A price that moves the whole budget beyond the limit is asked by a Super Admin, as any other (note on D-327). An answer is written down for the family by the Project Manager or the Super Admin alone (P-9). To confirm.
20. **What a family says of its vendors** (D-333). Either representative reads every vendor it was sent, with its prices, and writes in the one conversation there is about each; whoever approves for the wedding also answers. On AMPM's side the Vendor Coordinator and the Project Manager on the wedding, and the Super Admin, read it and write back; nobody else of the team does. Whoever may change an option may remind the family of those it has still to choose. A demo's sample wedding shows invented vendors, without prices or a conversation, and takes no answer. To confirm.
21. **What a family says of its designs** (D-337). Either representative reads every version it was shown and writes on the newest one, on a place in the picture or about all of it; whoever approves for the wedding also answers. On AMPM's side the Creative lead and the Project Manager on the wedding, and the Super Admin, read it and write back; for the rest of the team, who may read the design, there is no conversation. While the wedding is on hold the family writes nothing. A demo's sample wedding shows invented designs with an invented family's comments, and takes no answer. To confirm.
22. **Invitations** (D-338). The Creative lead and the Project Manager on the wedding, and the Super Admin, write an invitation in versions, keep its pictures, show a version to the family, take it back, and put an invitation away or bring it back. AMPM's row gave the Creative lead no right to share one (§5.10), as it has for designs; both stand here so that a design and the invitation drawn from it are put to the family by the same person. The RSVP team reads them, and changes the details and the words of a draft; sending is its own act and comes with the guests. The Super Admin alone deletes one, and only what the family never saw. Either representative reads every version it was shown; whoever approves for the wedding answers. The other teams, Finance among them, have no invitations, and a demo's prospect is told of none. To confirm.
23. **A wedding's files** (D-339). A file kept with a wedding itself is read, added and replaced by everyone who reaches the wedding and whose role has "Documents on records the role can reach" (§5.14), with two kept narrower by what they say: a contract is for those who read the contract with the client (§5.7), and a list of guests for those who read the guests (§5.10). A new file is the team's own. Sharing it and taking it back is "Set client visibility": the Super Admin, the Project Manager on the wedding, and Finance for a contract. The Super Admin and the Project Manager take one off. A file on a record (a contract, an invoice, a bill, a vendor's price or quote) follows that record and is changed there. Either representative opens what was shared, the papers of what they were sent, and what either of them sent; both may send, and neither takes one off. While the wedding is on hold they send nothing. A demo's sample wedding has a programme to print and three files AMPM made up, to open and not to send. To confirm.
24. **What is late** (D-340). It gives no right of its own: each part follows the right to read what is late. Late tasks are for those who read them (§5.13), payments a family has not made for those who read its milestones (§5.7), and work with no vendor signed for those who read a wedding's vendors (§5.8), all of it only on weddings the person may open. A part that is not theirs is left out without a word. What AMPM owes its hotels and vendors is never in it. A wedding on hold or closed has nothing late, and a demo's is not counted. No client reads any of this.
25. **The team's calendar** (D-341). It gives no right of its own. Whoever opens weddings (§5.5) has one, and each thing on it follows the right to read it: functions (§5.6), visits, tasks (§5.13), the family's payments (§5.7) and the family's answers. The reader's own shifts are on it once they were sent (note 42, D-410), and nobody else's. A wedding on hold is not on it, a demo's is not, and one that is over keeps its days with nothing due. Each person may make one private link that shows it on their own phone. The link carries titles, days and times, with the names of the weddings, and of the tasks only the person's own; no place, client, note or amount. It works for as long as the person is on AMPM's team and opens weddings, looked up again each time a phone asks. It ends when they end it or make another, when their sign-in is reset, or after 90 days in which no phone asked. Making and ending one is in the history. No client has a calendar or a link.
26. **The reports over AMPM's weddings** (D-342). The right to run a report (§5.16) covers all that report says: whoever has it needs no right to the tasks, the bills or the vendors it counts, and a Project Manager's reports hold their own weddings alone. "Wedding progress, deadlines, approval tracker" is two reports, one of the weddings and one of what the families were asked. A demo's wedding is in none of them, and one on hold or over has nothing late. What families pay is told in the client's amounts alone; costs and margins are a report of their own, which a Project Manager reads and does not take away. The vendors' report says whether a bill is late and gives no amount. A file holds only the classes its row allows, whatever the page shows, and who took it, with which filters and how many rows, is in the history. AMPM's row lets Sales read the weddings' progress and the hotel requests, and take neither. The lead funnel may be exported by this table and has no file yet. No client runs a report. Two more stand behind the `wedding_day` switch (D-430): how functions are run, and what is still open on each wedding. In the second, what a wedding left is sent to Finance and the Super Admin alone, on the page as in the file, and each look at it is in the history.
27. **AMPM's books for its accountant** (D-343). The Excel file of every invoice, payment and cost in some days is for Finance and the Super Admin. It needs the right to export "Budget: internal cost, margin" and the right to read the payment ledger, both over every wedding, and a role AMPM makes itself does not get it by having them (P-10). It holds clients', hotels' and vendors' names and the banks' references for payments, and no account number, contact or internal note. Plans that clients bought are in it, and an archived client's payments stay in it; a demo's are not. Each look at the sums and each file is in the history, with its days and how many rows it had.
28. **The guests of a wedding** (D-354). They stand behind a switch of their own inside the weddings' (`guests` in `feature.flags`), and every route answers 404 while either is off. The team reads and changes them as §5.10 says, on its own weddings; a list over several weddings holds those weddings' guests alone, and a demo's never. What a guest is allergic to or needs, and the team's notes, are each read and written on their own, by the holders of their own rows of §5.10; no list, no household and no history has them. The functions a guest is asked to and what they answered follow "Function attendance": who may not read them gets the guest without them, and may not sort guests by them either. How a wedding asks its guests (until when, whom they ring, whether travel and rooms are asked) is read by whoever reads the guests, and set by whoever may add them: the RSVP team and the Project Manager on the wedding, and the Super Admin. Whoever may change replies asks guests to functions and takes them off (D-357), one by one or many at once; an answer already given is kept. They also write down what a household told them on a call or in a message (D-359); each reply, with who wrote it down, is read by the holders of "RSVP responses" alone. How many come to each function, and the list of those who come with what they need, follow "Function attendance" and the needs' own row. Hospitality corrects a guest who is there, and adds and takes off nobody. A household's last guest, and its main contact while others are in it, are not taken off alone. A family reads its own wedding's guests once whoever sets the guest settings shows them (D-377): how many come, and for each guest the name, the functions and the answer. It never reads a phone number, an address, food, an allergy, a need or a note, reads "maybe" as not answered yet, and changes nothing. A demo reads the numbers of the sample wedding and no household. The guests' report (§5.16) is numbers alone. To confirm.
29. **Menus** (D-378). They stand behind the `guests` switch, like the guests whose numbers they show. The Project Manager and the Vendor Coordinator on the wedding, and the Super Admin, write a menu in versions; the Project Manager and the Super Admin show one to the family, take it back, put a menu away and bring it back. The Super Admin alone deletes one, and only what the family never saw. The other teams on the wedding read. Beside the dishes stand three things with rights of their own: what a plate costs and the line of the budget it is paid from, for whoever has a part in the wedding's budget (§5.7), so not the RSVP team; which vendor cooks, for whoever reads the wedding's vendors (§5.8); and how many come and what they eat, for whoever reads headcounts (§5.12), so not the Creative team. The numbers the hotel is given for a function (D-381) are written by the Project Manager on the wedding and the Super Admin; whoever reads headcounts reads them, with who gave them, and may download them for the hotel, which is kept in the audit log. What a guest is allergic to stands on no menu. The family reads the versions it was shown, dish by dish, with how many come once AMPM shows it that (D-377), and never the price, the vendor, what guests eat, or that a next version is being written; its representatives answer (§6, D-380). A demo prospect reads those of the sample wedding. To confirm.
30. **Rooms held at hotels** (D-382). They stand behind the `guests` switch, on a wedding's page "Rooms". The Hotel team, the Project Manager on the wedding and the Super Admin have rooms held, change them and write down what went back; nobody deletes them. The RSVP team, Hospitality and Finance read them, and the Creative team, the Vendor Coordinator and Sales have no such page. What AMPM pays for a room has two routes of its own, for the holders of "Room blocks, internal rate": the list of rooms never carries it, so who may not read it is not told that there is one. The family reads neither.
31. **Who sleeps where** (D-383). The rooming board stands behind the `guests` switch. Its rooms are made by the RSVP team, Hospitality and the Super Admin; the Project Manager changes them, and the Hotel team reads them. A room is made `proposed`. Only Hospitality and the Super Admin confirm one, a room with nobody in it only when it is kept for somebody. A change by anybody who may not confirm it, or taking out the last person, takes it back to `proposed`; new notes do not. Hospitality and the Super Admin check a confirmed room in from the day it opens and out again, and take either back (D-423, behind the `wedding_day` switch); while its guests are there it is neither changed nor taken off the board. `requested` is not used yet. A room taken off the board is `cancelled`, and the RSVP team does not do that. Whether somebody in a room still comes, and the list of homes without one, need the rights to guests and their attendance as well: the Hotel team, which has none, reads the names in the rooms and not the answers.
32. **The list a hotel gets, and what the family reads of the rooms** (D-385). The list is the rooming list report (§5.16): Hospitality on the wedding and the Super Admin download it, which is kept in the audit log with how many rooms it had, and write down that the hotel has it. The RSVP team and the Project Manager read what each hotel was given and what has changed since, and download nothing; nobody else has it. The file has the guests' names, the dates and the kind of room. The family reads how many rooms are given out, and where each household sleeps: the kind of room, the hotel, the nights and its own people, once the team shows it who is coming (D-377) and only of rooms Hospitality has confirmed. It never reads a room's number, a price, a note, what a household asked for or who a room is kept for. A demo reads none of it. To confirm.
33. **How the guests come and go home** (D-386). The travel page stands behind the `guests` switch. Hospitality, the RSVP team and the Super Admin write a journey down, change it and call it off, which is a change and not a deletion: nobody deletes one. The Project Manager reads it. Who has not said how they come is worked out from what the guests answered, so it is shown only to those who read the guests and their answers. The guest's own part of the row is in note 34. The family reads, once its guests are shown to it, how many come and go home on each day and how many are here, and for a household the day, the time, the city and who of it is on the way (D-391): never a flight's number, a car, a driver, a note or that something is late, only the time it is expected now. On the day (D-390) the same people who write a journey down say that a household is here, take that back, and give a flight another time; the Project Manager reads it. The page of a day also names one person of each household to ring, for whoever reads the guests, and their rooms, for whoever reads the rooming; a reader without that right gets the journey without them.
34. **What a guest tells and reads of the journey and the room** (D-387). Through its own link a household says once how it comes, how it goes home and whether it needs a room, where the wedding asks for it, for those of it who come; after that the RSVP team and Hospitality change it. It reads its own journeys, also those the team wrote down, and of its rooms only the confirmed ones: the hotel, the nights and the first names of its own people. It never reads a room's number, who else sleeps in it, a room nobody has confirmed, the team's notes, or its own wishes again. Where the wedding asks for identity documents, each grown-up of it who comes sends theirs once, after the reply, and of what was sent it reads only that AMPM has it (D-393).
35. **The cars and who rides in them** (D-388). They stand behind the `guests` switch. Hospitality and the Super Admin add cars and rides, change them, call a ride off and take a car away; whoever runs the wedding changes them; the RSVP team reads them. A driver's number (RESTRICTED-CONTACT) is sent only to those who may change the cars, for they are who rings a driver; the RSVP team reads the driver's name without it. The Vendor Coordinator's part of the row is for the cars of a transport vendor. A car is not tied to a vendor yet, so there is none for them to read, and they get none. The sheet of a day for the drivers (D-389) is a manifest: Hospitality and the Super Admin take it, and every time is in the history with its day and how many guests are on it. It holds the names of those in each car, what they travel on, the car's notes and the number of the RSVP team; no guest's number, no room and nothing about their health.
36. **Who opens an identity document** (P-5, D-392). Nobody by their role alone but the Super Admin. One of the RSVP team opens and adds them on a wedding where the Super Admin let them, by name, on that wedding's team (`project_members.can_read_identity`; whoever holds `admin.roles.update` gives it, never whoever runs the wedding); it ends when it is taken back and when they leave the team. Hospitality opens those of a guest who is checking in: from the day before a room of theirs opens to the day after, by India's calendar, and of no other guest; once their room is checked in, that ends with the day of the check-in where it is sooner (D-423). The Super Admin opens any with a written reason ("break-glass"), and adds none. Everyone else is answered 404, as if there were none. A household's list says only that a document is there, of what kind and who sent it; the last four characters, the country, the day it runs out and the picture come with an opening. Each opening is one `restricted_read` event, written before anything is sent, with the way it was opened and the reason, and each is told to every Super Admin but the one who opened it. An opening's link works once, within five minutes. Whether a wedding asks at all is the Super Admin's to turn on; whoever sets the rest of its guest settings may turn it off. No custom role can hold any of it.
37. **What a guest may ask about their own details** (AC-27.2, D-394). The page "Guests' details" stands behind the `guests` switch and is the Super Admin's alone (`closure.guest_data_requests.*`), whatever wedding the guest is on and whether they are on its list or were taken off; everyone else is answered 404, and a custom role can't be given it. Finding somebody, taking the file of what is held and erasing them are three rights. The file is an export and in the history with how many lines it had, and no name. Being an export it only names what no export may hold: what they are allergic to, what helps them get about, the team's notes on them, and that an identity document is there. An erasure is in the history with whether the guest or their family asked, as a choice and not in words, so that the one place nothing is ever taken from does not name them.
38. **What was kept long enough** (AC-15.8, AC-27.3, D-395). The proposals of the daily retention job, for guests, their identity documents and old leads, are read, agreed to and kept longer with one right, `closure.approve_retention_deletion_proposed.approve`, which is the Super Admin's alone and can't be given to a custom role; the same one agrees to what goes of hotels' forms (D-201). They stand on the page "Clean-ups" in Settings with the hotel forms' own, and don't wait for the `guests` switch, because leads are kept whether it is on or not. Everybody else is answered 404. A yes to a wedding’s guests also takes what was written beside the guest list and may name one (data model §3, D-448); where only that is left, the wedding is proposed for it alone. Each answer is in the history with who gave it, for which wedding or lead (by its id, never by a lead's name), and how much it was or until when and why.
39. **The checks before a function goes live** (D-401). They stand behind a switch of their own inside the weddings' (`wedding_day` in `feature.flags`), and every route of the day answers 404 while either is off. The Project Manager and Hospitality on the wedding, and the Super Admin, give a function its checks, add one, change what one says, whose it is and by when, and take one away. All who work on them mark where one stands, the RSVP team among them, which AMPM's row let only read: the board has the headcount as theirs. A required check is never left out, and only the Super Admin takes one away or makes it optional, since that would let a function go live without it (AC-13.1). How ready a function is follows from its checks and is written by the System. AMPM's own list of them is one of its settings (§5.1). No family view carries a check. Whoever works on the checks may ask to go live without a required one, with why, what covers for it and until when; asking grants nothing, and only the Super Admin allows it, refuses it or takes it back, always with a reason (Q10, D-402). It holds until its time and no longer. That right can’t be given to a custom role (D-448).
40. **Who performs, and what a stage needs** (TW-64, D-405). They stand behind the `wedding_day` switch, with the rows of §5.8. The Super Admin, the Vendor Coordinator and whoever runs the wedding add an act, change it and move it; Hospitality adds, changes and moves things and reads the acts. Creative reads both. An act and a thing are taken away by whoever may delete them, the Super Admin; the others call an act off, or say that a thing was struck. What an act is paid is read and written by routes of its own with its own permission, and no other answer, notice or history line of the wedding carries it. A thing ticks the check it is linked to with the right its mover has to mark checks: somebody without that right on this wedding can’t link a thing to a check, or make a move that would tick one or open it again, and is told who can. The page shows the checks and the team to whoever reads them on their own pages (D-448). No family reads any of it: what a family sees of an act is what the programme says.
41. **The run of show** (TW-73, §5.6, D-407). It stands behind the `wedding_day` switch. The Super Admin and the Project Manager and Hospitality on the wedding write the sheet, take cues from the function's programme, move what is still to come, and send the sheet to the crew; the Super Admin and the Project Manager take a cue off, while Hospitality skips one. A Vendor Coordinator reads and changes the cues that stand for a vendor, and gives none of them away from its vendor. Creative and the RSVP team are given the version last sent until the function is live, and the live sheet from then on. Whoever calls a cue says where it is, whatever their role, and so does everyone who may change it. Whoever reads it prints it, and the paper holds what the page shows them. No answer, file or notice to a family or a guest carries a cue, or says that there is a run of show.
42. **Who is where, and when** (TW-72, §5.13, D-409). It stands behind the `wedding_day` switch. The Super Admin and the Project Manager and Hospitality on the wedding put somebody of its team on a shift, change it, take them off and send everyone their times. They read all of it, and of somebody's times at another wedding only when they are, never which one. Creative, the Vendor Coordinator and the RSVP team read their own shifts, once these have been sent; Sales, the Hotel team and Finance have none. Nobody deletes a shift: it is taken off by its status, and one nobody was told of is gone from the page. Whoever is on a shift says when they come and go, and so does whoever writes the roster. Two shifts at once and a day over the limit of configuration `wedding_day.roster` are warned of and stop nothing.
43. **What goes wrong, and who sees to it** (TW-75, §5.13, §7, D-411). It stands behind the `wedding_day` switch. Everybody on the wedding whose role reads incidents reads all of them, reports one, says at once who sees to it, and writes about any. Whoever runs it (the Project Manager, Hospitality, a Super Admin) changes what one says, gives it to somebody and shows it to the family. An incident is given to one of the wedding's people, to a Super Admin, or to a name with a number; for a name, whoever runs the wedding says how it goes. Whoever has one says that they are on it, when they look again, that it goes up, that it is fixed and that it is back; they change nothing else. Only the Project Manager and a Super Admin close one. A high or critical one that is nobody's for longer than configuration `wedding_day.incidents` goes up by itself. The family reads the title and whether it is fixed, for each one that somebody shows them, until it is closed. The phones of the wedding's people and of the Super Admins are sent with the page, to those who read it.
44. **What phones sent that wasn't taken** (AC-33.3, D-415). It stands behind the `wedding_day` switch. Whoever may change the wedding itself reads it (§5.5: the Super Admin, and the Project Manager on it), of the kinds of record their role reads (none of guests while guests are switched off), with the words that were sent. They let one go once they have looked at it, and what was sent goes with it (D-448). The list has at most a hundred, those somebody else was faster with first and then the last AMPM heard of, at most fifty of one person’s, and says so when it is full. A phone’s time is believed for a year back and never ahead of AMPM’s clock: any other becomes the one at which AMPM heard of the change. Whoever made the change reads why on their own phone. A phone doesn't keep the list.
45. **Photos of an incident** (TW-75, D-416). It stands behind the `wedding_day` switch. Whoever may write about an incident (`tasks.incidents.create`) adds photos to it, and everybody of the team who reads incidents sees them, through links of 15 minutes; the family never does. Whoever took one takes it off, and so does whoever runs the wedding (`tasks.incidents.update`).
46. **The moves of the wedding day** (TW-32, TW-74, AC-13.1, §7, D-419). They stand behind the `wedding_day` switch. The Project Manager and the Super Admin make all of them: a wedding ready and live, a function live and over, and one step back from each with a reason, which stays in the audit log. Hospitality sets a function live as well, on that function's day alone (from midnight in India, or six hours before it starts when that is earlier, until six the next morning), and takes that back. A function goes live only when it is confirmed, its wedding is getting ready, ready or live, and none of its required checks is open at that moment; the refusal names them. The System sets the wedding live with the first of its functions that is. The routes of a function are reached with `functions.readiness_checklist_items.update`, and §7 decides among those who hold it.
47. **Who is in the room** (TW-50, §5.10, D-422). It stands behind both switches, `wedding_day` and `guests`. The Super Admin, and the Project Manager, the RSVP team and Hospitality on the wedding, see whom each function expects and who is in, and put guests in or take that back, from the function's own day on. The right shows the wedding's guests by name, with their household, their kind of food and what they answered; never a number, an allergy or a note, which keep rows of their own. Nothing here changes a reply, and nobody else of the team or the family reads it.
48. **Who has left** (TW-55, §5.11, D-424). It stands behind both switches, `wedding_day` and `guests`. The Super Admin, Hospitality and the RSVP team on the wedding say that guests have left or never came, and take it back, from the wedding's first day on; the Project Manager reads it. On the list is whoever sleeps in one of the wedding's rooms or has a journey home, and still comes. Somebody whose last room was checked out has left too, unless AMPM knows a journey home that is still to come. The number to ring follows the right to read guests, and the room the right to read rooms.
49. **Lost property** (TW-45, §5.11, §7, D-425). It stands behind the `wedding_day` switch. The Super Admin and Hospitality on the wedding write down what was found; they and the Project Manager change it, photograph it, and say whose it is, who took it back or what became of it; the RSVP team reads it. Whose it is can only be chosen from the guests by a reader of guests; anybody else is a typed name. A photo is the team's alone, through links of 15 minutes, and nothing of it is shown to a family or a guest.
50. **The final account** (TW-84, §5.7, §7, D-426). It stands behind the `wedding_day` switch. Finance, the Super Admin and the Project Manager on the wedding read what was billed, paid, spent and left of it, all of it worked out from the invoices, the payments and the budget's costs, and prepare the account once the wedding is over. Finance or the Super Admin approves it, never whoever prepared it unless a setting allows it. Nobody else of the team reads it, and no figure of it but the family's own invoices and payments is in the closing statement, which its family can open once the account is approved.
51. **The closing list** (TW-45, §5.15, §7, D-427). It stands behind the `wedding_day` switch. The Project Manager on the wedding and the Super Admin read and tick all eight items; Hospitality on the wedding reads and ticks departures and lost and found, the Vendor Coordinator on it the vendors' work (the cell said nothing of whose weddings; theirs, as everywhere else), and Finance the vendors' bills, the last invoice and the final account. Whoever reads some of them also reads how many of the eight are done, and nothing else of the others. An item can be ticked only while the records agree, by whoever may tick it, who may also ask to close without it; the Super Admin alone answers, and the final account can't be left out. Leave is for what was open when somebody asked: once anything else is open it holds no more, a yes to a question that is older than that is refused, and somebody asks again. Opening the wedding again ends every leave (D-449). A Super Admin who asked may answer too, since AMPM may have a day with one of them, and the record names both; the final account still needs a second person (`finance.final_account`). The Project Manager or the Super Admin closes the wedding, which the server checks again at that moment. Custom roles can be given the rights to items; answering and closing stay with those two roles (§7).
52. **Putting a wedding away** (TW-45, AC-15.7, D-429). It stands behind the `wedding_day` switch, and only on a closed wedding. Whoever may close weddings, the Project Manager on it and the Super Admin, reads where it stands and asks for it once the family's last day is over (the "request only" of §5.15); the Super Admin alone archives it, says not yet with why, and lets the family read it again, with `closure.archive_project_after_window.approve`, which a custom role can't be given. Archiving takes the family off the wedding and changes nothing for the team. Letting them read again gives them what a closed wedding gives (§9), for as many days as configuration `wedding_day.closing` says, and nothing more. The family learns that they read it again and until when, never why.
53. **The Developer page** (§5.1, D-436, D-437, D-452). It shows what runs and what is new, puts a version live or back, sends updates to the phones, holds the keys of the providers, and lists the jobs and messages that failed in the last 30 days, without anybody's address (D-452). It is the Super Admin's alone, whatever a custom role is given: the right is locked (`isEscalationLocked`), and the server also asks for the system role itself. Everybody else is told there is no such page. Changing a key or starting an update asks for the code of the authenticator app as well, and no answer ever holds a key. Every Super Admin hears of changed keys, and the others of an update that was started, in the app and by email.
54. **Giving a role, and changing how a colleague signs in** (§5.1, D-447). The Super Admin alone does it, with the code of their own authenticator app: when they give a role, whichever it is, change a sign-in email, turn an account back on, or reset a sign-in. Each code works once, and it stays good when the change can't be made. Inviting somebody, correcting a name or a phone, taking a role away and turning an account off ask for none, so nobody waits for a code to stop somebody. Every Super Admin hears in the app and by email when somebody becomes one or comes back as one, and when the sign-in of one is reset or goes to another email.
55. **A chat about a wedding** (§3, §6, Q23, D-448). It follows that wedding. While the wedding is on hold, or closed and still read, its family reads the chat and writes in it as before. Once their time to read is over, and for somebody who is no longer on that wedding, the chat isn't there: not in the list, not by its address, not on the live connection, and no email tells of it. AMPM's side reads it still, and starts a new one to write to them. A family can always begin a new chat, for their papers too (AC-15.7); a chat about no wedding is the account's and stays.
