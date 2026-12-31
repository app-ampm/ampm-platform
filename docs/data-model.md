# AMPM Platform — Data Model and ER Diagrams

**Status:** DRAFT v0.2, 25 October 2026. AMPM's decisions of 25 October are applied where they change the model (§0a) and stamped on every assumption in §0. Not yet signed off.
**Companions:** [requirements-audit.md](requirements-audit.md) (findings and Q numbers), [permission-matrix.md](permission-matrix.md) (who may read and write what).
**Source of truth being extended:** AMPM Developer Technical Specification v1.0, §3 (module inventory) and §4 (suggested relational data model). Table names from §4 are kept where they existed; new tables cover the records §3 names but §4 does not model (audit §7.1).

How to read this document:

- Each module has a Mermaid `erDiagram`. They render natively on GitHub, GitLab, VS Code (Markdown Preview Mermaid Support extension) and Obsidian.
- Diagrams show key fields only. The standard columns in §1 apply to every table and are not repeated.
- Field comments carry visibility markers: **RESTRICTED** (internal only, server-side guarded), **SENSITIVE** (guest health or identity data), **CLIENT** (client-visible when the owning record is shared). Unmarked fields are internal by default and become client-visible only through the rules in the permission matrix.
- Every design choice that depends on an unanswered question is tagged with an assumption ID (A-n) from §0, which in turn cites the audit question (Q-n) it depends on.

---

## 0. Assumptions register

Each assumption states the default adopted in this draft and what changes if AMPM decides differently. BIZ rule 8 ("do not invent business policies") is respected by treating every one of these as a placeholder for AMPM's answer, not a recommendation on price or policy.

| ID | Audit ref | Assumption adopted in this draft | If AMPM decides otherwise |
|---|---|---|---|
| A-1 | Q1 | Responsive web application with one backend for team workspace, client portal and guest portal; no native apps in v1. Phase 4 adds installable (PWA) mode with read-only offline caching of run-of-show and checklists. **AMPM (2026-10-26): Changed. Native iOS and Android apps with offline use from launch; the client portals also run in the browser; both apps support phones and tablets; the web remains for the public website.** | Native apps change nothing in the schema except adding a `device_tokens` table for push notifications. |
| A-2 | Q2 | Phase 1 supports both an online payment gateway (webhook-driven activation) and offline payment recorded manually by Finance. Both paths create a `payments` row; subscription activation keys off `payments.status = succeeded`. **AMPM (2026-10-26): Changed. Online payment only, by card or UPI through Razorpay, after AMPM creates or invites the account and the client enters basic wedding details; no refund is offered; manual recording stays as a staff fallback.** | Offline-only: gateway fields (`provider`, `provider_ref`) stay unused. Online-only: `method = bank_transfer` path is disabled. |
| A-3 | Q3 | `plans` supports one-time fixed-term and recurring billing. v1 is configured as one-time fixed-term with manual renewal. Trial is a subscription status (`trial`) on a plan with `trial_days`. Demo is a plan flagged `is_demo` on an account flagged `is_demo`. Module entitlements come from `plan_modules`. **AMPM (2026-10-25): Confirmed. Rs 50,000, one-time, one month, configurable; renewal is a new purchase; no separate trial plan, the demo serves that purpose.** | Recurring billing needs an additional `subscription_invoices` cycle and dunning states; the tables here already carry `auto_renew` and `ends_at`. |
| A-4 | Q4 | AMPM may earn a margin on vendor and hotel pricing. Every commercial record therefore stores client-facing amounts and internal cost in separate columns (`vendor_proposals`, `hotel_proposals`, `budget_lines`, `room_blocks`, `project_final_accounts`). Clients see estimates, approved amounts, invoices issued to them, their own payments and outstanding milestones. Clients never see vendor quotes, internal cost, margin, vendor invoices or vendor contracts. **AMPM (2026-10-25): Partly decided. Internal cost and margin never shown: confirmed. Wedding management fee set outside the app. Online milestone payment is out of the first release. Which client-facing amounts the wedding portal shows is still to be confirmed.** | Transparent fee model: internal cost columns equal client amounts and an explicit AMPM fee budget line is added. No structural change. |
| A-5 | Q5 | Several client users per wedding through `project_members` with `project_role` in {client_owner, client_approver, client_viewer}. Finance visibility is a separate flag `can_view_finance`. Approvals need one decision by default; `approvals.required_decisions` allows more. **AMPM (2026-10-26): Changed. Two family representatives, one per side, with equal rights; no viewer role and no finance flag; working decision two individually authenticated accounts, each verified by email and mobile, to be countersigned.** | Single client login: only `client_owner` is used. Multiple mandatory approvers: set `required_decisions` per approval type in configuration. |
| A-6 | Q6 | The eleven roles in SPEC §6 are adopted as global staff roles plus external roles (client roles via project membership, guest via token, demo prospect). Internal cost and margin are readable by Super Admin and Finance everywhere, by the Wedding Project Manager on assigned projects, by the Vendor Coordinator for vendor-side cost and by the Hotel team for hotel-side cost. **AMPM (2026-10-25): Partly decided. Department-based access confirmed; the final role list and who may see hotel and vendor costs are to be confirmed by AMPM.** | Role changes alter `roles`/`role_permissions` seed data. **Superseded 28 Oct 2026 (D-036):** the nine system roles stay seed/code and golden-pinned; a Super Admin may add custom roles as runtime data (`grantable_capabilities`, `role_grants`, `permission_sets`). |
| A-7 | Q7 | The guest list is loaded first (client upload or AMPM entry). Each family group receives a unique tokenised RSVP link. Guests respond per person per function. A group may add accompanying members up to `family_groups.max_additional_guests` (default 0). There is no open registration. Dietary preference is collected for everyone; allergies and accessibility needs are optional and SENSITIVE. The client sees their own guest list except RESTRICTED and identity fields. **AMPM (2026-10-25): Changed. Links per side or one combined link (final structure open); guests identify themselves against the loaded list; no editing after submission; corrections through the RSVP team. Per-person counting, meal preference and allergies confirmed. Family representatives see summaries only and cannot edit the list.** | One shared wedding link would require a guest self-identification step and a de-duplication queue; `rsvp_tokens.family_group_id` would become nullable. |
| A-8 | Q8 | Identity documents are collected only when a project enables it for a defined purpose (hotel check-in). Aadhaar numbers are never stored. Accepted types: passport, voter ID, driving licence. Files live in a separate restricted bucket. `retention_until` defaults to checkout plus 30 days. Every read is audited. **AMPM (2026-10-25): Partly decided. Per wedding, no Aadhaar, restricted storage: confirmed. Automatic deletion removed; retention follows AMPM-approved policy, to be confirmed.** | If AMPM needs Aadhaar for a legal reason, add `document_type = aadhaar_masked` storing only the last four digits and the UIDAI-compliant masked image, after legal review. |
| A-9 | Q9 | Hotel commercials are modelled as indicative rate cards with line items (room rate by category, venue rental, per-plate minimums, taxes), client-visible once verified. Negotiated rates for a specific client live in `hotel_proposals` with client and internal amounts. Availability is checked manually per enquiry; there is no availability calendar. Media carry per-asset rights status. Hotels are bulk-imported from spreadsheets through `import_jobs`. **AMPM (2026-10-25): Confirmed. Confirmed and extended: prices are indicative ranges including wedding package ranges and per-plate pricing, menu grids, street view; Eva updates about three times a year; about 200 hotels at the start.** | A live availability calendar adds `hotel_availability_days`; different price structures change `hotel_rate_items.item_type` values only. |
| A-10 | Q10 | Phase 1 includes demo/trial, the full ten-status hotel enquiry flow, online payment and a minimal built-in CMS. Phase tags per table are in §19. **AMPM (2026-10-26): Changed. First release includes discovery, wedding management, vendors, client portal, department access, RSVP, requests, live chat and offline operations; excludes website editing, online milestone payments and GST invoicing. Single or staged launch to be agreed. Launched at once in one go-live (decided 26 October 2026).** | Removing an item from Phase 1 moves its tables to a later phase; nothing else changes. |
| A-11 | Q11 | Notification channels are in-app, email and WhatsApp (via a business service provider) with SMS fallback. `notifications.channel` enumerates them. **AMPM (2026-10-25): Partly decided. Email and WhatsApp required, SMS proposed, providers to be confirmed; live chat added.** | Unused channels are disabled in configuration. |
| A-12 | Q12 | A minimal built-in CMS (`cms_pages`, `cms_showcase_items`) lets AMPM edit destinations, showcase items and page copy. **AMPM (2026-10-25): Dropped. No website editing in the app; the website is maintained outside the platform.** | A headless CMS replaces these two tables with an integration. |
| A-13 | Q13 | Clients sign in with email and password, with phone OTP as an optional second factor. Staff must use email, password and an authenticator app (TOTP). Guests use token links only and never have accounts. **AMPM (2026-10-26): Changed. Clients are verified by email and mobile and sign in with mobile OTP; staff sign in with a password and an authenticator-app code; the identity service is AMPM's own API since 20 November 2026 (D-142), replacing Cognito.** | Phone-OTP-only for clients changes `users.password_hash` to nullable and adds an OTP flow on `auth_tokens`. |
| A-14 | Q14 | Hosted in an Indian region with private object storage. No schema impact; noted so retention and residency rules are consistent. **AMPM (2026-10-26): Changed. Hosted on AMPM's dedicated VPS, a Hostinger KVM 4 in Mumbai; backups and files in Mumbai S3 buckets; all personal data stays in India.** | None for the schema. |
| A-15 | Q15 | Sizing used for index and partition choices: up to 50 staff users, 40 concurrent projects, 1,500 guests per project, 500 hotels, 2 TB of media in year one. **AMPM (2026-10-25): Changed. About 200 hotels and 20 concurrent weddings; staff and guest capacity to be confirmed.** | Larger volumes change indexing and partitioning (notably `audit_events`, `notifications`, `guest_function_attendance`), not the model. |
| A-16 | Q16 | Single currency (INR) at launch; a `currency` column is kept wherever money appears. GST fields were drafted for invoices and are not built (D-325). English only. Time zone is stored per project, default Asia/Kolkata. **AMPM (2026-10-25): Confirmed. INR and English confirmed; the platform does not issue GST invoices, so GST fields are dormant.** | Multi-currency adds exchange-rate snapshots on `payments` and `budget_lines`. |
| A-17 | Q17 | Retention classes: closed leads 24 months; guest personal data 12 months after project close; identity documents checkout plus 30 days; demo data reset on a schedule. `retention_class` and `retention_until` sit on `documents`, `identity_documents` and `wedding_projects.client_access_until`. **AMPM (2026-10-25): Changed. No automatic deletion; retention and deletion require AMPM approval; periods to be confirmed. Jobs become proposed deletion lists awaiting approval.** | Different periods are configuration values. |
| A-18 | Q18 | A wedding may use several hotels (`project_hotels`) and venues outside the database (`external_venues`). `wedding_projects.primary_hotel_id` is a convenience pointer only. **AMPM (2026-10-25): Confirmed. Multiple hotels and venues per wedding.** | Single-hotel weddings simply have one `project_hotels` row. |
| A-19 | Q19 | Room blocks are held per project, hotel, room category and date range. Allocations reference a block. Occupants are individual guests, children included. Sharing rules are not enforced by the schema. **AMPM (2026-10-25): Confirmed. Room blocks by hotel, category and dates; team-managed allocation; room-wise and person-wise counts, children included.** | Rules such as "two adults per room maximum" become validations, not schema. |
| A-20 | Q20 | No free-form chat in v1. A client "question" is a `client_requests` row of type `question` with a threaded `comments` trail. All exchanges are logged and visible to the assigned team. **AMPM (2026-10-25): Changed. Live chat is required in addition to tracked requests.** | Real-time messaging adds `conversations` and `messages`. |
| A-21 | Q21 | Change requests are `client_requests` of type `change_request` with the statuses listed in §11. Whether one is a large change is worked out from what it costs and the limits (A-25, D-327). **AMPM (2026-10-25): Confirmed. Confirmed, with a closed status added.** | Separate change-request table if the workflow diverges from questions. |
| A-22 | Q22 | Vendors and hotels never log in. `users.user_type` has no vendor value. **AMPM (2026-10-25): Confirmed. No vendor or hotel logins.** | A vendor portal later adds a `vendor` user type scoped to `vendor_assignments`; the `vendors` table is unchanged. |
| A-23 | Q23 | Clients keep read-only portal access for 12 months after closure (`wedding_projects.client_access_until`), then the project is archived. **AMPM (2026-10-25): Changed. Three months of read-only access, then archiving on AMPM approval.** | The period is configuration. |
| A-24 | Q24 | Post-wedding feedback is a `client_feedback` row; archive is `wedding_projects.archived_at` plus retention jobs. **AMPM (2026-10-25): Confirmed. Feedback form and archived state.** | None structural. |
| A-25 | Q25 | A change is material when it exceeds configurable thresholds (for example a budget line delta of 10 percent or a date or venue change). Each is a row of `wedding_changes`, whose tasks are the §8 automation of the spec (D-327). **AMPM (2026-10-25): Partly decided. Configurable thresholds confirmed; values and approval rules to be defined by AMPM.** | Thresholds are configuration values. |
| A-26 | AM-3 | `functions.status` (planned, confirmed, cancelled) and `functions.readiness_status` are two fields; readiness is derived from the function's checklist. **AMPM (2026-10-25): Confirmed. Readiness rule confirmed; the two fields stand.** | Merge into one field if AMPM prefers a single status. |
| A-27 | AM-5 | `hotel_room_categories.room_count` is the inventory in that category; `max_occupancy` is per room. **AMPM (2026-10-25): Not addressed, stands. Not addressed; stands.** | None. |
| A-28 | AM-8 | Demo data lives in the same database, isolated by `client_accounts.is_demo`, `wedding_projects.is_demo` and `hotels.demo_visible`; demo accounts see a curated subset of real hotels with rate items masked and one sample project. **AMPM (2026-10-26): Changed. Demo after OTP with no time limit: three locations, one real hotel each with indicative prices and street view, managed by the admin.** | A separate demo database removes the flags and adds a copy job. |
| A-29 | AM-9 | A subscription belongs to an account and covers every project on that account. **AMPM (2026-10-25): Not addressed, stands. Not addressed; stands.** | Per-wedding subscriptions add `subscriptions.project_id`. |
| A-30 | AM-14 | Single tenant (AMPM only). No `organisation_id` column anywhere. **AMPM (2026-10-25): Confirmed. For AMPM's internal use, not for licensing.** | If AMPM intends to license the software, add `organisation_id` to every root table before build; it is expensive to retrofit. |

---

## 0a. Changes from AMPM's decisions (25 October 2026)

The decision log ([decision-log.md](decision-log.md)) records every answer. The ones that change this model:

| Decision | Change in the model |
|---|---|
| Q9 prices are indicative ranges, with wedding package ranges and per-plate pricing; street view | `hotel_rate_items` gains `amount_max` and `is_indicative`, and `wedding_package` as an item type; `hotels` gains `street_view_ref` |
| Q2 the client enters basic wedding details before paying | `client_accounts` gains `couple_names` and `preferred_locations`; the "Your wedding" step (D-218) adds `tentative_date_from`, `tentative_date_to`, `contact_preference` (CLIENT, filled from the lead until confirmed) and `wedding_details_at`, when the client last confirmed them; the portal sells a plan only once it is set (migration `20261222000000_wedding_details`) |
| Q5 two family representatives, one per side, equal rights | `project_members.project_role` gains `client_representative` with `client_side`; the owner, approver and viewer roles are retired; `can_view_finance` and `can_approve` stay as configuration, both true for representatives |
| Q7 RSVP links per side or one combined link; guests identify themselves; no editing after submission; corrections through the RSVP team | `rsvp_tokens` gains `link_scope` (household, side or wedding) and `side`, with `family_group_id` nullable; `guests` gains `identification_status`; `rsvp_responses` gains `locked`; `guest_support_requests` gains the `correction` type |
| Q20 live chat alongside tracked requests | New module Q: `conversations` and `messages` (§18a) |
| Q8 and Q17 no automatic deletion; retention on AMPM approval | `identity_documents.retention_until` nullable and `deletion_approved_by` added; retention jobs produce proposals for approval |
| Q23 three months of read-only access, archive on approval | `wedding_projects.client_access_until` defaults to closure plus three months; `archived_by` added |
| Q4 vendor contacts may be shared in an approved case | `vendor_assignments.share_contact` |
| Q21 change requests end in closed | `client_requests.status` gains `closed` |
| Q3 Zoom call before purchase | `lead_activities.activity_type` gains `call_request` |
| Q12 no website editing | Module P (`cms_pages`, `cms_showcase_items`) is retained as dormant and not built |
| Q16 no GST invoices from the platform | `invoices` holds the number, days, total and PDF of an invoice made elsewhere; no GST columns and no `invoice_lines` (D-325) |
| Q1 native apps with offline use | No table for reading: the phone keeps what AMPM answered, in an encrypted file of its own (D-412), a family's phone too (D-417). What is changed without a signal waits in the same file; `phone_changes` says what became of each once it is sent (D-413) |

## 1. Conventions

- **Keys.** Every table has `id` (UUID v7, time-ordered). Foreign keys are named `<table_singular>_id`. Human-readable codes (for example the wedding code `AMPM-2027-014`) are separate unique columns, never primary keys.
- **Standard columns on every table** (not repeated in diagrams): `created_at`, `created_by`, `updated_at`, `updated_by`, `deleted_at` (soft delete). Wedding, guest and finance records are never hard-deleted (WHY §4); physical deletion happens only through retention jobs (A-17).
- **Money.** `amount` is `numeric(14,2)` with a sibling `currency` (ISO 4217, default INR, A-16). Client-facing and internal amounts are always separate columns, never one column with a flag (SPEC §4 security note).
- **Statuses** are fixed enumerations in code because automation depends on them (SPEC §8). Display labels are configurable (`configurations`). The full status lists are in the permission matrix §7.
- **Reference tables** (`lead_sources`, `plans`, `service_types`, `function_types`, `budget_categories`, `vendor_categories`, `checklist_templates`) are editable by Super Admin so that SPEC §10 "configurable packages, categories, statuses and pricing" holds without code changes.
- **Versioned records** (`design_versions`, `menu_versions`, `invitation_versions`, `vendor_proposals`, `hotel_proposals`) are immutable once shared. A new version supersedes the old one; `approvals` point at the exact version (SPEC §12).
- **Visibility.** `documents.visibility` and `media_assets.visibility` are enumerations (`internal`, `client`, `guest`, `public`, `demo`). Everything else follows the owning record: a file attached to a vendor proposal is client-visible only if the proposal is shared and the user is a member of that project. The API enforces this on every request and on every export (SPEC §6.1, §9).
- **Polymorphic references** (`owner_type` + `owner_id`, `entity_type` + `entity_id`, `record_type` + `record_id`) are used only for documents, media, comments, approvals, audit events and notifications. They carry a check constraint on the allowed types.
- **Audit.** `audit_events` records every create, update, delete, approval, share, export and restricted-field read on the entities listed in the permission matrix §9. Rows are append-only and partitioned by month (A-15). Since migration `20270311000000_audit_append_only` the database itself refuses UPDATE, DELETE and TRUNCATE on it, for the owner of the table too. Since migration `20270312000000_app_database_role` the running API can sign in as a member of the group `ampm_app`, which reads and writes rows in every table, only reads and adds here, and changes no table; the two things it needs an owner for, a month's partition and a fresh hotel search, are functions that run as the owner (`add_month_partition`, `refresh_hotel_search`). The one change it lets through is the foreign key's own: when a `users` row is deleted, that id is taken off its events. A month made later has the same guard, as it takes its parent's triggers. A rollback past this migration needs no SQL, since no version of the application changes an event. Old rows may leave only by a partition that a person detaches (the partition notes in Module A), once a Super Admin has approved a retention period.
- **Demo isolation** (A-28). Queries for a demo user are scoped to `is_demo = true` accounts and projects and `demo_visible = true` hotels at the repository layer, not in the interface.
- **Time.** All timestamps are stored in UTC; `wedding_projects.timezone` drives display (A-16).

---

## 2. Overview: how the modules connect

Core entities only, no attributes. Each is detailed in its module section.

```mermaid
erDiagram
    leads ||--o| client_accounts : converts_to
    client_accounts ||--o{ subscriptions : holds
    plans ||--o{ subscriptions : defines
    client_accounts ||--o{ service_agreements : signs
    client_accounts ||--o{ saved_hotels : saves
    client_accounts ||--o{ hotel_enquiries : raises
    client_accounts ||--o{ wedding_projects : owns
    destinations ||--o{ hotels : contains
    hotels ||--o{ saved_hotels : saved_as
    hotels ||--o{ hotel_enquiries : about
    hotel_enquiries ||--o{ hotel_proposals : receives
    wedding_projects ||--o{ project_members : staffed_by
    users ||--o{ project_members : assigned
    wedding_projects ||--o{ functions : has
    wedding_projects ||--o{ budget_lines : budgets
    wedding_projects ||--o{ vendor_assignments : engages
    vendors ||--o{ vendor_assignments : provides
    vendor_assignments ||--o{ vendor_proposals : proposes
    wedding_projects ||--o{ design_items : designs
    design_items ||--o{ design_versions : versions
    wedding_projects ||--o{ approvals : decides
    wedding_projects ||--o{ client_requests : receives
    wedding_projects ||--o{ family_groups : invites
    family_groups ||--o{ guests : includes
    guests ||--o{ guest_function_attendance : attends
    functions ||--o{ guest_function_attendance : expects
    guests ||--o{ function_check_ins : comes_in
    functions ||--o{ function_check_ins : lets_in
    wedding_projects ||--o{ room_blocks : holds
    wedding_projects ||--o{ room_allocations : houses
    family_groups ||--o{ travel_segments : travels
    travel_segments ||--o{ travel_segment_guests : carries
    guests ||--o{ travel_segment_guests : "is on"
    functions ||--o{ menus : serves
    wedding_projects ||--o{ tasks : tracks
    wedding_projects ||--o{ incidents : logs
    wedding_projects ||--o{ invoices : bills
    invoices ||--o{ payments : settled_by
    wedding_projects ||--o{ documents : files
    users ||--o{ audit_events : acts
```

---

## 3. Module A — Identity, access and administration

Covers SPEC §3 "Administration" (user, role, permission, notification, audit event, configuration) and adds `auth_tokens`, `notification_preferences`, `import_jobs`, `sessions` and `job_runs`. The dynamic-RBAC catalog (`grantable_capabilities`, `permission_sets`, `role_grants`, `permission_set_grants`, `role_permission_sets`; D-036) is added for Super-Admin-defined custom roles.

```mermaid
erDiagram
    users ||--o{ user_roles : has
    roles ||--o{ user_roles : grants
    roles ||--o{ role_permissions : includes
    permissions ||--o{ role_permissions : in
    roles ||--o{ role_grants : grants
    grantable_capabilities ||--o{ role_grants : granted_as
    permission_sets ||--o{ permission_set_grants : bundles
    grantable_capabilities ||--o{ permission_set_grants : bundled_as
    roles ||--o{ role_permission_sets : attaches
    permission_sets ||--o{ role_permission_sets : attached_to
    users ||--o{ project_members : member_of
    wedding_projects ||--o{ project_members : has
    users ||--o{ auth_tokens : issued
    users ||--o{ notifications : receives
    users ||--o{ notification_preferences : sets
    users ||--o{ audit_events : performs
    users ||--o{ import_jobs : runs
    users ||--o{ sessions : has
    users ||--o{ user_recovery_codes : keeps
    users ||--o{ push_tokens : hears_on
    users |o--o{ retention_proposals : decides
    wedding_projects |o--o{ retention_proposals : proposed_to_go
    leads |o--o{ retention_proposals : proposed_to_go
    sessions ||--o{ push_tokens : registered_on
    push_tokens ||--o{ push_tickets : awaits

    users {
        uuid id PK
        string user_type "enum staff / client / demo (A-13, A-22)"
        string name
        string email UK
        string phone
        string status "enum invited / active / disabled / locked"
        string identity_subject UK "the token subject: ampm:<id> (D-142); null until activated"
        bool mfa_enabled "mandatory true for staff (A-13); set when the authenticator is confirmed"
        datetime last_login_at
        string password_hash "SECRET; Argon2id PHC string (D-142)"
        datetime password_changed_at
        string totp_secret_enc "SECRET; AES-256-GCM authenticator secret"
        string totp_pending_enc "SECRET; a secret shown for enrolment, not yet confirmed"
        datetime totp_confirmed_at
        int totp_last_step "the step of the last accepted code; never accepted twice"
        int failed_codes "consecutive wrong authenticator or recovery codes; twenty lock the account"
        datetime welcomed_at "when a colleague put their welcome away (D-476); null while it stands on their Home"
    }
    user_recovery_codes {
        uuid id PK
        uuid user_id FK
        string code_hash "SECRET; HMAC-SHA256 of a single-use recovery code (D-142)"
        int key_number "the encryption key it is hashed with (D-480); 1 until that key is changed"
        datetime used_at
    }
    roles {
        uuid id PK
        string role_key UK "super_admin, sales, hotel_team, project_manager, creative, vendor_coordinator, rsvp_team, hospitality, finance"
        string name
        bool is_system
    }
    permissions {
        uuid id PK
        string permission_key UK "module.resource.action, e.g. budget.internal_cost.read"
        string description
    }
    role_permissions {
        uuid role_id FK
        uuid permission_id FK
    }
    user_roles {
        uuid user_id FK
        uuid role_id FK
    }
    grantable_capabilities {
        uuid id PK
        string capability_key UK "module.resource.action:scope, with #<condition-signature> when conditioned (D-036)"
        string module
        string resource
        string action
        string scope "enum all / assigned / own"
        json conditions "packages/policy Condition[]; empty is a plain grant"
        json source_roles "the StaffRole codes that hold this grant, for the class ceiling"
        bool is_staff_only
        bool is_escalation_locked "role/account admin and identity: never assignable to a custom role"
        string label
    }
    permission_sets {
        uuid id PK
        string set_key UK
        string name
        string description
        bool is_system
    }
    role_grants {
        uuid role_id FK
        uuid grantable_capability_id FK
        uuid created_by "who granted it"
    }
    permission_set_grants {
        uuid permission_set_id FK
        uuid grantable_capability_id FK
        uuid created_by
    }
    role_permission_sets {
        uuid role_id FK
        uuid permission_set_id FK
        uuid created_by
    }
    project_members {
        uuid id PK
        uuid project_id FK
        uuid user_id FK
        string project_role "enum project_lead / staff / client_representative (A-5 changed by Q5: two per wedding, one per side)"
        string client_side "enum bride / groom, for client representatives (Q5)"
        bool can_view_finance "configuration, true for representatives pending Q4"
        bool can_approve "configuration, true for representatives"
        bool can_read_identity "default false; may open the guests' identity documents, as far as their role goes (P-5, D-392)"
        string status "enum invited / active / removed"
        datetime invited_at
        datetime accepted_at
        datetime archived_at "nullable; taken off as the wedding was archived, so it can be put back (D-429)"
    }
    auth_tokens {
        uuid id PK
        uuid user_id FK
        string purpose "enum invite / password_reset / otp / magic_link / sign_in_challenge / calendar_feed (D-341)"
        string token_hash "RESTRICTED"
        datetime expires_at
        datetime used_at
        int attempts "wrong answers against a sign-in challenge; five burn it"
    }
    notifications {
        uuid id PK
        string recipient_type "enum user / guest / external"
        uuid recipient_id "the user or guest token; for external, the record the message is about (D-188)"
        string channel "enum in_app / email / whatsapp / sms / push (A-11)"
        string template_key
        string entity_type
        uuid entity_id
        string status "enum queued / sent / delivered / failed / read"
        string provider_ref
        datetime sent_at
        datetime delivered_at
        json data "server-only render variables e.g. the activation link (5.2); cleared as the row leaves queued, except a WhatsApp message's, sealed until Meta reports on it or a day has passed (D-439); never in a view"
        string recipient_address "RESTRICTED-CONTACT, an external recipient's address (D-188); cleared with data"
        string reply_to "the email's Reply-To (D-188); cleared with data"
    }
    notification_preferences {
        uuid id PK
        uuid user_id FK
        string event_type
        string channel
        bool enabled
    }
    push_tokens {
        uuid id PK
        uuid user_id FK
        uuid session_id FK "the session it was registered on (D-245); null once that row is reaped"
        string token UK "Expo's token of the phone app; never logged, never in a view"
        string platform "enum ios / android"
        datetime created_at
        datetime registered_at
    }
    push_tickets {
        uuid id PK
        string ticket_ref UK "Expo's id of an accepted push, whose receipt is still to be read"
        uuid push_token_id FK
        datetime sent_at
    }
    audit_events {
        uuid id PK
        uuid actor_user_id FK
        string actor_type "enum user / guest_token / system"
        text actor_ref "a hotel-form contributor's request and person or challenge (guest_token only, D-189); null for staff and the System"
        string action "enum create / update / delete / approve / share / export / restricted_read"
        string entity_type
        uuid entity_id
        uuid project_id "nullable, denormalised for project-scoped queries"
        json before_json
        json after_json
        string ip_address
        datetime occurred_at
    }
    configurations {
        uuid id PK
        string config_key UK "e.g. hotel.verification_policy, weddings.large_changes"
        json value_json
        string scope "enum global / project"
        uuid scope_id
    }
    import_jobs {
        uuid id PK
        string import_type "enum hotels / guests / vendors / hotel_rooms / hotel_venues / hotel_rates (A-9, D-181)"
        uuid project_id "nullable, required for guests"
        uuid file_document_id FK "null for the staff hotel imports"
        string status "enum uploaded / validating / failed / applied, a hotel import preview stays validating until imported by its id (D-181)"
        int row_count
        json error_report_json "value-free: a hotel import's counts, refusals, each row's outcome and changed field names; a guest import's counts (D-360)"
        json plan_json "RESTRICTED, a hotel import preview's planned rows with their values and version tokens, or the rows of a family's file without its identity columns, cleared on import, supersede or expiry (D-181, D-360)"
    }
    sessions {
        uuid id PK
        uuid user_id FK
        string token_id UK "the access token's jti (AMPM's own sign-in or the local adapter); one session per token"
        int idle_timeout_minutes "staff 720 / client 43200 from configurations session.idle_timeouts"
        datetime last_seen_at
        datetime revoked_at "set on sign-out or a role or membership change; idle is enforced against last_seen_at, not written"
        string revoked_reason
    }
    job_runs {
        uuid id PK
        string job_name "e.g. demo.restore"
        string idempotency_key "the run's key; correlates retries"
        string status "enum running / succeeded / failed"
        json detail_json "per-table counts or other outcome detail"
        string error "nullable; the sanitised failure message"
        datetime started_at
        datetime finished_at "nullable until the run ends"
    }
    retention_proposals {
        uuid id PK
        string kind "enum identity_documents / guests / leads"
        uuid project_id FK "nullable; the wedding it is about, with every kind but leads"
        uuid lead_id FK "nullable; the lead it is about, with that kind alone"
        string status "enum open / kept / approved / lapsed"
        date goes_on "the day by which AMPM said it would be gone"
        int item_count "how many documents or guests it is about; 1 for a lead"
        datetime reminded_at "nullable; when the Super Admins last heard that its day has passed"
        uuid decided_by FK "nullable; whoever said yes, or kept it longer"
        datetime decided_at "nullable; set with decided_by"
        date kept_until "nullable; it is not proposed again before this day"
        string kept_reason "nullable; why it was kept, set with kept_until"
        datetime finished_at "nullable; when all that was agreed to was gone"
        int erased_count "nullable; how much went, set with finished_at"
    }
    provider_key_sets {
        uuid id PK
        string set_key UK "email / payments / sms / whatsapp / expo"
        string sealed "SECRET; every value of the set, sealed with AES-256-GCM"
        json shown_json "what the page may show: a secret's last four characters, anything else whole"
        uuid updated_by FK
    }
    update_jobs {
        uuid id PK
        string kind "enum release / roll_back / app_update / app_build"
        string status "enum waiting / running / done / failed"
        string step "nullable; where it is, or where it stopped"
        string commit "nullable; the version it is about, whole"
        string message "nullable; what the phones' update says changed"
        string platform "nullable; ios or android, for a new app"
        string problem "nullable; why it failed, in plain words"
        string log "nullable; the last lines the job wrote"
        uuid requested_by FK
        datetime started_at "nullable"
        datetime finished_at "nullable; set with done or failed"
    }
    server_reports {
        uuid id PK
        string server_key UK "production"
        json report_json "nullable; what runs, what is new, what keeps an update waiting"
        datetime reported_at "nullable"
        datetime seen_at "nullable; when the server's helper was last at work"
        datetime asked_at "nullable; when somebody pressed Check now"
    }
```

Notes:

- Staff get global roles through `user_roles`; their reach into a wedding is limited by `project_members` for the roles the spec marks "assigned" (Project Manager, Creative, Vendor Coordinator, RSVP, Hospitality). Client users are ordinary `users` rows with `user_type = client` and a `project_members` row per wedding (A-5).
- `permissions.permission_key` follows `module.resource.action` and optionally `.scope`; the permission matrix lists them.
- `audit_events.project_id` is denormalised so a project manager can read the history of their own project without scanning everything.
- **26 October 2026 (T-6, D-022):** credentials, OTP and authenticator codes live in Amazon Cognito; `users` keeps `identity_subject` instead of `password_hash` and `mfa_secret_ref`, and `auth_tokens` remains for the invitation and link tokens the API still mints. Implemented in `apps/api/prisma/schema.prisma` (bootstrap step 5).
- **20 November 2026 (D-142):** AMPM signs people in itself, superseding the Cognito arrangement above: staff credentials live on `users` (an Argon2id `password_hash`, the authenticator secret encrypted under `AUTH_ENCRYPTION_KEY`, the count of consecutive wrong codes that locks the account at twenty), single-use recovery codes in `user_recovery_codes` (HMAC-SHA256 under a key derived from `AUTH_ENCRYPTION_KEY`), and `auth_tokens` also carries the five-minute `sign_in_challenge` between password and code. Implemented in migration `20261120074702_in_app_sign_in`. Since 31 December 2026 (D-480) what `AUTH_ENCRYPTION_KEY` seals begins with that key's number (`v1.` for the first, `k2.` for the second), so the key can be changed: the older one stays at hand, and the nightly job `system.seal_again` seals the authenticators and `provider_key_sets` again with the new one, leaving `updated_at` as it is. A recovery code can't be hashed anew, so `user_recovery_codes.key_number` says which key it needs (migration `20270320000000_recovery_code_key`, expand only). A version from before can't open a value sealed with a second key.
- **20 November 2026 (D-147):** clients sign in, and invited clients activate, with a one-time code sent by SMS to `users.phone` (E.164). Each code is an `auth_tokens` row of purpose `otp`, whose `token_hash` is an HMAC-SHA256 of the account and the code under a key derived from `AUTH_ENCRYPTION_KEY`, never the code itself. It expires after 5 minutes, `attempts` burns it at 5, and a new code retires the old. No column or migration was added. Since D-442 the same code also goes to the email on file, the mobile gets it by WhatsApp once that can carry it, and either address may be typed.
- **24 December 2026 (6b, D-341):** a person's calendar link is an `auth_tokens` row of purpose `calendar_feed`, kept as the hash of its secret alone. Unlike the others it is used many times, so `used_at` means it was ended, and `expires_at` moves on, to 90 days after a phone last asked. A person has one at a time. The table gained an index on `token_hash`, by which the link is found. Implemented in migration `20270130000000_calendar_feed`.
- **28 October 2026 (D-036, dormant):** dynamic RBAC. `grantable_capabilities` is the code-defined capability catalog, seeded from `packages/policy/src/generated/capabilities.json` (every grant variant a system role holds; the matrix stays the source). A Super Admin builds custom roles from it: `role_grants` are a role's direct capabilities, `permission_sets` are reusable bundles attached through `role_permission_sets`, and a set's capabilities are `permission_set_grants`. The nine system roles stay matrix-authoritative and golden-pinned; these tables add custom roles *on top*. The engine does not read them yet — the API resolves a custom role's capabilities and injects them as `PolicyPrincipal.resolvedGrants`, validated against the catalog, once custom roles are wired (supersedes A-6/P-1). FKs are `ON DELETE RESTRICT`, so a capability, role or set in use cannot be removed.
- **24 December 2026 (D-345):** the rows of `grantable_capabilities` follow the code by themselves. The table is filled when a server is set up, while the catalog in `packages/policy` grows with each release, so a server set up earlier refused a custom role that held a newer capability. Giving a role or a set a capability now adds its row where the table has none (`apps/api/src/modules/admin/capability-rows.ts`); a key outside the catalog is still refused. The seed removes a row the catalog no longer has only when no role and no set points at it.
- **`sessions` (28 October 2026, D-033):** the server-side session security.md requires. The access token proves identity; a `sessions` row, keyed by the token's `jti`, is what the API can expire (staff 12 h / client 30 d idle, from `configurations`) and revoke (on sign-out or a role or membership change). Added here because the original model left it to the identity service, which cannot revoke on an AMPM role change.
- **Client-login cap (28 October 2026, feature 5.3):** the Q5 "two client logins per wedding, one per side" rule is enforced at the database by a partial unique index on `project_members (project_id, client_side)` where `deleted_at IS NULL AND status <> 'removed' AND client_side IS NOT NULL` (raw migration; partial indexes are not expressible in the Prisma schema). The service also pre-checks it for a friendly error, but the index is the race-safe backstop. Staff memberships (`client_side` NULL) are unconstrained.
- **The people on a wedding (22 December 2026, D-309, TW-33):** taking someone off sets `status` to `removed` and `deleted_at`; adding them again reuses the row, so a person has one row per wedding. Memberships are read on every request, so either change counts from the next one (AC-06.5). A representative is always one of the account's `account_contacts`, joined to it by `user_id`. One who signs in already joins as `active`; anyone else joins as `invited` and turns `active` when they first sign in. A sign-in made for the wedding ends when its person is taken off (the user is disabled, the contact keeps the person with no `user_id`), unless they are the client's main contact or on another wedding.
- **Messages left waiting (30 December 2026, D-452).** Migration `20270315000000_messages_left_waiting` (expand only) adds the partial index `notifications_waiting` on `notifications (created_at)` where `status = 'queued'`, for the sweep that looks every minute for messages the queue has lost. Prisma cannot express it, so it is raw SQL and has no line in `schema.prisma`.
- **The slowest queries (31 December 2026, D-455).** Migration `20270316000000_slow_queries` (expand only) adds the extension `pg_stat_statements`, where the database's owner may add one. PostgreSQL counts for it once it has started with `shared_preload_libraries` from `infra/postgres/postgresql.conf`; the query to read it is in `infra/runbooks/monitoring.md`. No table changes.
- **`job_runs` (29 October 2026, feature 5.5):** the recorded outcome api.md requires for a background job — the session reaper only logs. Append-only: one row per run with its `job_name`, `idempotency_key`, `status`, a `detail_json` of per-table counts and a sanitised `error`. The nightly demo-restore job writes one; other scheduled jobs reuse it. No soft-delete columns (operational, like `sessions`). Not partitioned: old rows are removed (next point).
- **Old rows (31 December 2026, D-472):** the worker's nightly job `system.old_rows` (02:45 UTC, `apps/api/src/modules/admin/old-rows/`) removes the rows of `job_runs`, `webhook_events` and `guest_sessions` that are older than 90 days and writes down how many of each. What came of them is on the payment, the message or the reply itself. An address that a removed report put on `email_suppressions` stays there (`ON DELETE SET NULL`). The metrics count the failures of the last 15 minutes only, from two partial indexes that hold nothing else (`job_runs_failed`, `webhook_events_failed`). `audit_events` and `notifications` are never touched by it ("Never dropped", below).
- **What was kept long enough, built as (phase 3 slice 7d, 26 December 2026, D-395).** Nothing is deleted by itself (Q8, Q17). A daily job, `retention.proposals`, looks for what AMPM kept as long as configuration `retention.periods` says and writes each down in `retention_proposals`, one that waits for each wedding's identity documents, each wedding's guests, and each lead: documents 30 days after the guest left their last room, or after the wedding where they had none; guests 12 months after the wedding's last day (closing a wedding comes with phase 4, and the guests' page says "after the wedding"); leads 24 months after they were closed. The first two can be set shorter and never longer than the guests' page says. It is proposed a week before its day, so that a yes can be in time, and never before the time began. A Super Admin says yes, and it goes for good; or keeps it 30, 90, 180 or 365 days more for a reason, and it is not asked about before then. A wedding that is moved, a guest who stays longer, or a time set longer make a proposal lapse by itself. The yes is written down before anything goes, and what could not be deleted then is finished by the next daily run on that same yes; the database refuses a row that goes, or is kept, without somebody who said so. **What a yes takes:** identity documents as in Module N, those that were replaced or never finished too; guests as one guest is erased (Module J, D-394), so that every count stays, with the guest lists among the wedding's files; a lead's name, contacts, wishes, why it was closed, what was written of each call, its emails in the sending log and its demo login, while its source, its days and its guest estimate stay for the reports. With the last guests of a wedding goes what stands beside the list and may name one (D-448): the names and numbers strangers typed on a shared link, the words, helpers and photos of what went wrong, the photos and typed owners of what was found, and what phones sent that wasn’t taken; what kind each was, how bad and when stays. A wedding whose guests are gone and that still holds some of it is proposed for that alone. One guest’s erasure takes their whole name out of the words about what went wrong, and what was found stops saying whose it was. A lead that became a client is never proposed, nor a demo wedding, which is put back as it was instead (AC-27.3). What stays, by design: who performs and how to reach them, and what a family said when it was over, which are not about guests; the history, which is append-only and holds a lead's name where somebody corrected it, and the server's backups, for up to three weeks.
- **The Developer page (27 December 2026, D-436, D-437).** Migration `20270309000000_developer_page` (expand only) brings three tables that only the Super Admin's Developer page and the server's helper use. **`provider_key_sets`** holds the keys pasted for a provider (Resend, Razorpay, the SMS provider, WhatsApp, Expo), one row per set and all its values as one sealed text (AES-256-GCM under a key of its own, derived from `AUTH_ENCRYPTION_KEY`). They are read by the API and the worker alone and never answered: the page gets `shown_json`, a secret by its last four characters. A set that is there takes the place of the server's own settings for that provider; taking it away brings those back. What was changed is audited by the names of the parts, never by a value. If `AUTH_ENCRYPTION_KEY` changes, the keys can no longer be opened and are pasted again; the page says so. **`update_jobs`** holds what the Super Admin asked for: put a version live, go back, send the phones an update, or have a new app made. The API only writes the wish; the helper on the server takes it, one at a time (a partial unique index over what waits or runs), and writes its steps, its problem and its last lines. **`server_reports`** is one row, written by the helper. Since D-440 its `report_json` also holds what each part runs, the versions that were put live, how many migrations come with the next update, and what GitHub says of main: its tests, its last hundred changes and the open pull requests. That needed no migration: a field the helper didn't write reads as not known, and an older API leaves out what it doesn't know. Rolling back past this migration loses nothing: an older version ignores the tables, and reads its keys from the server's settings again, so **a key that was only ever pasted on the page has to be put into `app.env` before going back that far**.
- **Partition maintenance (20 November 2026, D-150):** `audit_events` (on `occurred_at`) and `notifications` (on `created_at`) have one partition per UTC month, named `<table>_YYYY_MM`, plus a `<table>_default` partition for anything outside them. The partition migrations create October 2026 to December 2027 (`20261028050928_partition_audit_notifications`, then `20261120133309_partition_audit_notifications_2027`).
  - **The job.** From then on the worker job `admin.partitions.maintain` (`apps/api/src/modules/admin/partitions/`) keeps the current month and the six after it in place. It runs daily at 02:30 UTC and records each run on `job_runs`. It creates a missing month with the migrations' own statement, `CREATE TABLE … PARTITION OF … FOR VALUES FROM ('YYYY-MM-01 00:00:00+00') TO (…)`, so the partition inherits the parent's primary key, indexes and foreign key.
  - **Idempotent.** The catalog read takes no lock, so a run with nothing to create (every run until 1 July 2027, when January 2028 enters the window) changes nothing. A create takes the parent's lock first, gives up after 5 seconds rather than queue the table's traffic behind it, and checks again under the lock.
  - **Rows stranded in DEFAULT.** The job never creates a month whose rows already sit in DEFAULT: PostgreSQL would refuse, and the rows need a person to look at them. It still creates the other months. The run is recorded `failed` with the partition and its row count, an `admin.partition_blocked` error is logged, and the job throws, so BullMQ retries it and then dead-letters it.
  - **Moving the rows.** To clear it, move the month's rows in one transaction (shown for `notifications`, February 2027; `audit_events` is the same on `occurred_at`). The next run then finds the month in place:
    ```sql
    BEGIN;
    SET LOCAL lock_timeout = '5s';
    ALTER TABLE notifications DETACH PARTITION notifications_default;
    CREATE TABLE "notifications_2027_02" PARTITION OF "notifications" FOR VALUES FROM ('2027-02-01 00:00:00+00') TO ('2027-03-01 00:00:00+00');
    INSERT INTO notifications SELECT * FROM notifications_default WHERE created_at >= '2027-02-01 00:00:00+00' AND created_at < '2027-03-01 00:00:00+00';
    DELETE FROM notifications_default WHERE created_at >= '2027-02-01 00:00:00+00' AND created_at < '2027-03-01 00:00:00+00';
    ALTER TABLE notifications ATTACH PARTITION notifications_default DEFAULT;
    COMMIT;
    ```
  - **Never dropped.** Partitions are never dropped; deleting old log rows stays a retention proposal for a Super Admin to approve (§1).
- **Pushes to a phone (20 December 2026, D-245).** `push_tokens` holds the phones a person turned notifications on for: one row per phone app, by the token Expo gave it, moved to whoever registers it last. It is tied to the session it was registered on: signing out deletes that phone's row, and revoking a user's sessions (a role change, a password reset, a suspension) deletes them all. An in-app notice with a push wording also queues a `push` row in `notifications`, when Expo is configured, the person has a phone and left push on for the topic. `push_tickets` holds each push Expo accepted until its receipt is read about 15 minutes later, never longer than a day; a receipt that says the phone is gone deletes its `push_tokens` row. Neither table is a record: both can be emptied without losing anything but a re-registration at the app's next start.
- **External recipients (24 November 2026, D-188).** A notification can go to someone outside AMPM, such as the contact AMPM entered for a hotel information request (Module C): `recipient_type` `external`, `recipient_id` the request's id, and `recipient_address` the address it goes to, RESTRICTED-CONTACT. An email may carry a `reply_to` (hotel-form email uses `hotel_form.policy.replyTo`). Both are written only while the row is `queued` and cleared with `data` when it leaves it: on sending, on a failed render or a missing address, and when every send attempt has failed (`failPermanently`). No channel preference applies to an external recipient, an external email or SMS is refused without an address, and the notification feeds list only `user` rows, the Super Admin's whole log included. Implemented in migration `20261128000000_hotel_info_requests`. **Preferences and the WhatsApp opt-in (16 December 2026, D-211):** a user's `notification_preferences` rows are written per event type of a topic in the shared catalogue (`NOTIFICATION_TOPICS`, `packages/core`), and no row means on; a mandatory topic's events (account and security, a client's plan, system alerts) are sent whatever the rows say. A client's WhatsApp opt-in (U-10) is two nullable `users` columns, `whatsapp_opt_in_at` and `whatsapp_consent_version` (the version of the notice they agreed to), both cleared on opting out and every change audited; a WhatsApp notice to a user without it goes by email. Implemented in migration `20261218000000_whatsapp_opt_in`. **Consent to the privacy notice and the terms (18 December 2026, D-231):** `legal_acceptances` holds one row each time a person (staff, client or demo) accepts, with the two versions they were shown (`privacy_version`, `terms_version`) and `accepted_at`; append-only, the latest row is their consent. The versions in force are configuration `legal.versions` (Super Admin); a person whose latest row is behind either is asked to accept after signing in (`GET`/`POST /me/legal-consent`), so activation and a client's first sign-in are covered by the same check, and a version that moved on while the screen was open is refused (409). Each acceptance is audited (`legal_acceptance`, create). Implemented in migration `20261229000000_legal_acceptances`. **Devices and the new-device sign-in notice (18 December 2026, D-232):** `user_devices` holds one row per device an account has signed in on: the SHA-256 of the app's random device id (`device_hash`, unique per user), the browser or app it was seen as (`label`, "Chrome on macOS"), `first_seen_at` and `last_seen_at`. The app sends its id in the `x-ampm-device` header; a sign-in that sent none (or a malformed one) is given a new id by the API in the same response header, which the app keeps (browser storage, or the phone's secure store). An account's first device is recorded quietly; a sign-in from any device the account has not used queues the `auth.new_device` email (Account and security topic, mandatory; AC-17.8). The same slice moved the invitation and password-reset tokens from the link's query to its fragment (`/activate#token=…`, `/reset-password#token=…`), which browsers never send to a server; the app still reads `?token=` for links sent earlier. Implemented in migration `20261230000000_user_devices`. **The legal texts (18 December 2026, D-242):** `legal_documents` holds each version of the privacy notice, the terms and the refund page (`kind` privacy, terms or refunds) as the Super Admin wrote it in the admin console: `version` (unique per kind), `body` (plain text: `## ` a heading, `- ` a list item, a blank line between paragraphs), `status` draft or published, `created_by`, `published_by` and `published_at`. At most one draft per kind (a partial unique index on `kind` WHERE status = 'draft'); a published row never changes, and the newest published version of a kind is the one in force, which the public site reads (`GET /legal/public/:kind`, the text laid out as blocks). Publishing a privacy or terms version also sets configuration `legal.versions` in the same transaction, so everyone is asked to accept it; such a version must differ from the one already in force. Drafts, changes and publications are audited (`legal_document`: create, update, approve) under the configuration permission (Super Admin writes, Finance reads). Implemented in migration `20270101000000_legal_documents`. **The welcome of a new colleague (31 December 2026, D-476):** `users.welcomed_at` is when a member of the team put away the welcome on their Home (`POST /me/welcome`, about themselves alone); null while it stands there, which `/me` says as `needsWelcome`. It is kept on the account, so a welcome put away on one device is gone on the others, and it is never moved after the first time. Staff who had signed in before it came have it filled in. Implemented in migration `20270319000000_welcome`.
- **Hotel-form contributors in the audit (25 November 2026, D-180, D-189 §6).** A hotel form contributor is no `users` row, so their audit events are `actor_type` `guest_token` with no `actor_user_id`, and `actor_ref` says who acted: `hir:<requestId>/person:<personId>`, or `hir:<requestId>/challenge:<challengeId>` before a correct code made them a person (Module C, the identity step). The CHECK `audit_events_actor_ref_guest_only` keeps `actor_ref` null for staff and the System; it was added `NOT VALID`, reading no row while every audit partition was locked, then validated by a statement of its own, which read the rows (all null in the new column) while reads and writes went on. Their before and after images are allow-listed, not masked: ids, the names of the changed fields (`changedFields`) and masked values, and for a submit or a consent withdrawal (D-190 §3) the revision's number (`revision`, a whole number from 1), its SHA-256 (`answersHash` or `revisionHash`) and the consent kinds (`kind`, `kinds`, the enum's values only), every other key dropped, so the personal values stay in the tables the masking tool reaches and no answer or correction message reaches the audit; the event's `ip_address` is still the contributor's address, kept in this append-only table, which the masking tool does not reach (plan §9.3). The API sets the actor on the request context (`requestContext.setHotelFormActor`), never from a header. `audit_events` is partitioned by month: the column, added on the parent, is on every partition, DEFAULT included, and a partition created later by the maintenance job inherits it with the CHECK. Implemented in migration `20261129000000_hotel_form_identity`. The SMS code a form person receives in SMS mode goes as an `external` notification to their mobile about the request (template `hotel_form.code`), whose render data holds the code until the row leaves `queued`.
- **Staff hotel imports (24 November 2026, D-181).** The hotels, rooms, venues and rates imports (`import_type` `hotels`, `hotel_rooms`, `hotel_venues` and, from Slice 4, `hotel_rates`; see Module C's notes on Slice 3 and "Rates import and rate items") keep no file, so their `file_document_id` is null. Each upload is a preview, stored as a `validating` job, or as `failed` with no plan when no row is valid. `error_report_json` holds its value-free report: the counts, the refusals, and each row's outcome with the names of the fields it changes. `plan_json` holds the planned rows with their values and each target's version token. Those values can include a hotel's internal notes, so the column is RESTRICTED-NOTES: written by the System and read only by the import, never selected or returned anywhere else. Importing the preview by its id makes the job `applied`, with the import's report in `error_report_json`, and no second job is created. A newer preview of the same kind by the same person supersedes it. Importing and superseding both clear `plan_json`, and so does expiry: an import that finds its preview past the 24 hours clears it, and a daily job clears every plan older than that or left on a job that is no longer validating, so a file's values are kept no longer than they can be imported. The rules are in the Module C note "Rooms, venues, units and contacts".

---

## 4. Module B — CRM, subscriptions and commercial agreements

Covers SPEC §3 "CRM/subscriptions" and resolves audit GP-2 (trial), GP-3 (plans and module entitlements), GP-5 (hotel-assistance commercial flow), GP-6 (milestone payments), GP-17 (payment direction).

```mermaid
erDiagram
    lead_sources ||--o{ leads : classifies
    leads ||--o{ lead_activities : logs
    leads |o--o| leads : duplicate_of
    users ||--o{ leads : owns
    leads ||--o| client_accounts : converts_to
    client_accounts ||--o{ account_contacts : lists
    client_accounts ||--o{ subscriptions : holds
    plans ||--o{ subscriptions : defines
    plans ||--o{ plan_modules : entitles
    client_accounts ||--o{ service_agreements : signs
    service_types ||--o{ service_agreements : typed_as
    wedding_projects ||--o{ payment_milestones : is_paid_in
    client_accounts ||--o{ payments : pays
    subscriptions ||--o{ payments : paid_by
    payment_milestones ||--o{ payments : settled_by

    lead_sources {
        uuid id PK
        string source_key UK "website, instagram, advertisement, referral, call, other"
        string name
        bool is_active
    }
    leads {
        uuid id PK
        uuid source_id FK
        string status "enum new / contacted / introduction_shared / demo_offered / demo_accessed / follow_up / converted / closed"
        string name
        string email
        string phone
        string contact_preference "enum phone / whatsapp / email"
        date tentative_date_from
        date tentative_date_to
        uuid destination_id FK
        string destination_text "free text when not in the database"
        int guest_estimate
        text requirements
        bool consent_marketing
        datetime consent_at
        string consent_notice_version "privacy-notice version shown when consent was captured (AC-27.1)"
        bool requested_demo
        datetime contact_confirmed_at "nullable; when a code sent to them came back right (D-442)"
        string contact_confirmed_by "enum mobile / email / either, nullable; where that code had gone: with both given it proves one of them (D-442)"
        uuid owner_user_id FK
        uuid converted_account_id FK
        datetime converted_at
        string closed_reason
        uuid duplicate_of_lead_id FK "nullable, suspected original when flagged on capture (AC-01.6); never auto-merged"
        datetime closed_at "nullable; when it came to nothing, from which its keeping time is counted (D-395)"
        datetime erased_at "nullable; all that said who it was from is gone (D-395)"
    }
    demo_requests {
        uuid id PK
        uuid lead_id FK
        string phone "nullable; where the code went, kept apart from the lead's and emptied once the request has ended (D-442)"
        string email "nullable; the same"
        string code_hmac "SECRET; the code's HMAC-SHA256, bound to this row"
        datetime code_expires_at "5 minutes after the code was sent"
        int attempts "tries at the code that is out now, at most 5"
        int codes_sent "at most 3"
        datetime confirmed_at "nullable; when the right code was typed"
        datetime ended_at "nullable; replaced by a corrected one, or left for an hour"
        datetime sales_told_at "nullable; when Sales heard that this person isn't in the demo"
    }
    lead_activities {
        uuid id PK
        uuid lead_id FK
        string activity_type "enum call / email / whatsapp / meeting / consultation / demo / questionnaire / call_request / note (AM-15; call_request for the pre-purchase Zoom call, Q3)"
        datetime occurred_at
        uuid user_id FK
        text summary
        json questionnaire_json "structured answers when activity_type is questionnaire"
        datetime next_follow_up_at "the call planned next; stands until a later activity answers it (D-268)"
        datetime follow_up_reminded_at "nullable; when the owner was reminded of it (D-268)"
    }
    client_accounts {
        uuid id PK
        string name "couple or family name"
        string couple_names "entered at activation (Q2)"
        string bride_name "the couple; with groom_name names the account"
        string bride_father_name
        string groom_name "the couple; with bride_name names the account"
        string groom_father_name
        text preferred_locations "entered at activation (Q2)"
        bool is_demo "A-28"
        string status "enum prospect / active / suspended / closed"
        uuid primary_contact_user_id FK
        uuid lead_id FK
        string billing_name
        text billing_address
        string gstin "optional, for B2B invoicing"
        text internal_notes "RESTRICTED"
    }
    account_contacts {
        uuid id PK
        uuid account_id FK
        string name
        string relation "e.g. bride, groom, father of the bride"
        string phone
        string email
        bool is_decision_maker
        uuid user_id FK "nullable, set when the contact has a login"
    }
    plans {
        uuid id PK
        string plan_key UK
        string name
        string plan_type "enum hotel_discovery / trial / demo / package"
        string billing_type "enum one_time / recurring (A-3)"
        decimal price_amount "set by AMPM, never hard-coded (Q3)"
        string currency
        int term_days
        int trial_days
        bool is_demo
        string status "enum draft / active / retired"
        string terms_version
    }
    plan_modules {
        uuid id PK
        uuid plan_id FK
        string module_key "enum hotel_discovery / hotel_assistance / wedding_workspace / guest_rsvp / documents"
        string access_level "enum read / full"
    }
    subscriptions {
        uuid id PK
        uuid account_id FK
        uuid plan_id FK
        string status "enum trial / pending_payment / active / expiring / expired / suspended / cancelled (GP-2)"
        datetime starts_at
        datetime ends_at
        datetime trial_ends_at
        bool auto_renew
        string activation_source "enum gateway_webhook / manual (A-2)"
        uuid activated_by_user_id FK
        datetime cancelled_at
        string cancel_reason
    }
    service_types {
        uuid id PK
        string service_key UK "availability_check, negotiation, site_visit, contract_review, booking_assistance, design, vendor_coordination, full_management"
        string name
        string category "enum hotel_assistance / design / vendor_coordination / full_management / other"
        bool is_active
    }
    service_agreements {
        uuid id PK
        uuid account_id FK
        uuid project_id FK "nullable until a project exists"
        uuid service_type_id FK
        uuid hotel_enquiry_id FK "nullable, links hotel assistance to its enquiry (GP-5)"
        text scope_text
        decimal fee_amount "set by AMPM (Q4)"
        string fee_structure "enum fixed / percentage / milestones"
        string currency
        string terms_version
        string status "enum draft / sent / accepted / active / completed / cancelled"
        datetime accepted_at
        uuid accepted_by_user_id FK
        uuid document_id FK
    }
    payment_milestones {
        uuid id PK
        uuid project_id FK
        string name
        decimal amount "nullable while it is only the rest; its invoice settles it"
        date due_date "nullable; its invoice settles it"
        string status "enum pending / invoiced / paid / waived (late is worked out, D-325)"
        text waive_reason "INTERNAL; why AMPM let it go"
        datetime reminded_at "when the family was last reminded"
        datetime said_paid_at "when one of the family said it is paid; no payment (D-326)"
        uuid said_paid_by FK "which of them"
    }
    payments {
        uuid id PK
        uuid account_id FK
        uuid project_id FK "nullable"
        string direction "enum inbound / outbound (GP-17)"
        string counterparty_type "enum client / vendor / hotel / other"
        uuid counterparty_id
        string purpose "enum subscription / service_fee / milestone / vendor_payment / hotel_payment / refund"
        string related_type "subscription / invoice / payment_milestone"
        uuid related_id
        decimal amount
        string currency
        string method "enum gateway / bank_transfer / upi / cheque / cash"
        string provider
        string provider_ref
        string reference "nullable; the bank's reference on a payment recorded by hand (D-262)"
        string status "enum initiated / pending / succeeded / failed / refunded / cancelled; a plan has one open attempt, initiated or pending, and the rest are cancelled (D-305)"
        datetime paid_at
        uuid recorded_by FK
        uuid refund_of_payment_id FK
        bool client_visible "true for inbound client payments (A-4)"
    }
    webhook_events {
        uuid id PK
        string provider "e.g. razorpay"
        string event_id "the provider's event id; unique per provider"
        string event_type "e.g. payment.captured"
        string provider_ref "the order or the message the event is for; matches payments.provider_ref or notifications.provider_ref"
        json payload "the raw verified event"
        string status "enum received / processed / failed / ignored"
        string error "nullable; sanitised"
        datetime received_at
        datetime processed_at "nullable until processed"
    }
    gateway_settlement_lines {
        uuid id PK
        string provider "e.g. razorpay"
        string entity_id "the gateway's transaction id; unique per provider"
        string line_type "enum payment / refund / transfer / adjustment / other"
        string order_id "nullable; matches payments.provider_ref"
        string settlement_id "nullable"
        decimal amount
        decimal fee "nullable; the gateway's charge (RESTRICTED-FINANCE)"
        decimal tax "nullable; tax on the fee (RESTRICTED-FINANCE)"
        string currency
        datetime settled_at "nullable"
        date report_date "the settlement report's India day"
        uuid payment_id FK "nullable; the payment the line matched"
    }
    reconciliation_items {
        uuid id PK
        string kind "enum not_in_ampm / differs / not_settled"
        string status "enum open / resolved / cleared"
        uuid settlement_line_id FK "nullable"
        uuid payment_id FK "nullable"
        datetime detected_at
        text resolution_note "nullable; required to resolve"
        datetime resolved_at "nullable"
        uuid resolved_by FK "nullable"
    }
    payments ||--o{ gateway_settlement_lines : "settled by"
    gateway_settlement_lines ||--o{ reconciliation_items : "flagged as"
    payments ||--o{ reconciliation_items : "flagged as"
```

Notes:

- **Lead to account.** A lead converts into a `client_accounts` row; the lead keeps its history. A demo request is a lead with `requested_demo = true` and a `lead_activities` row of type `demo` once access is granted.
- **The demo that opens by itself (28 December 2026, D-442).** Somebody who asks for the demo on the website gets a `demo_requests` row beside their lead, and one code to the mobile and the email they gave. The right code confirms the lead's contact (`contact_confirmed_at`, `contact_confirmed_by`), opens a demo account and a demo login with no `created_by` staff, and mints an `auth_tokens` row of purpose `demo_entry`, with which the website hands the visitor to the portal once. A lead whose demo opened by itself is past `new` with no owner. A job looks every five minutes: it tells Sales of whoever has not got in after 15 minutes, and after an hour ends the request and empties its addresses. A demo login signs in by `users.phone` or by its account contact's email. The row's addresses are the ones the code went to, and only those are put on the login; of two, the first that is proved alone stays. Implemented in migration `20270310000000_demo_requests`.
- **Consent and privacy (Q17, AC-27.1).** The public enquiry form captures `consent_marketing`, `consent_at` and the `consent_notice_version` shown; changing the notice never alters a historical lead. The consent/privacy wording and the lead retention period are AMPM's to confirm and are held as configuration; leads are never hard-deleted — a retention job proposes deletions for a Super Admin to approve, and the row that is left says nothing of who asked (Module A, D-395).
- **Duplicates (AC-01.6).** A new enquiry whose email or phone matches an existing lead or client account is accepted and flagged (`duplicate_of_lead_id` names the suspected original), never refused to the visitor and never auto-merged; Sales merges, choosing the survivor, and the duplicate is closed with reason `merged`.
- **Entitlements** (audit GP-1) are resolved as: active or trial subscription gives the `plan_modules` of its plan; an active `service_agreements` row gives its service's module; an active `project_members` row gives `wedding_workspace` for that project regardless of subscription state. Expiry removes the subscription modules and nothing else. The permission matrix §3 has the full table. A subscription that SA or FA suspends (with `suspended_at` and `suspend_reason`, cleared on resume) or that is cancelled (`cancelled_at`, `cancel_reason`: by SA or SM, or by the System for a `pending_payment` order left unpaid past `subscription.policy.unpaidOrderDays`) gives the lapsed set; the reasons are INTERNAL and every move is audited with its reason (D-214). A client account that SA or FA suspends (`client_accounts.status = suspended`, with `suspended_at`, `suspend_reason` and `status_before_suspension`, all cleared when it is lifted) keeps every record but refuses its logins: their sessions end, sign-in is refused after a correct code, and a token issued earlier is refused on its next request (D-215). Those who may suspend it read only its name, its status and the reason (`accountStandingView`, D-267): Finance may not read the account. The Super Admin may extend a running subscription (active, expiring or suspended) by whole days with a reason; an expiring one carried past the notice period returns to active, and the extension is audited with its days and reason (D-216). A renewal paid while another term on the account still runs (active or expiring) starts when the latest of them ends, its `starts_at` set to that end and its `ends_at` a plan term later, so no paid day is lost; the ending term then expires without telling the client, and the client reads their own terms and receipts (inbound, client-visible, paid or refunded) through the portal (D-217).
- **Hotel assistance** (GP-5): the client's request creates a `hotel_enquiries` row (module D). If AMPM charges for it, Sales creates a `service_agreements` row that points back to the enquiry; work beyond availability checking waits for `status = active`.
- **Payments** carry a direction and a counterparty so one table serves subscription receipts, milestone receipts, vendor payouts and refunds. `client_visible` is true only for inbound client payments. A payment recorded by hand keeps the bank's own reference (a UTR, a UPI id, a cheque number) in `reference`, which Finance matches to the bank statement; it is not unique, since two banks can print the same cheque number, and it never reaches the client. Its `provider_ref` is AMPM's own key that stops the same payment being recorded twice, and `paid_at` is never a day still to come in India (D-262). Payments recorded before D-262 have no `reference`: what Finance typed was not stored.
- **Payment milestones (3d, D-325).** The parts a wedding's client pays AMPM in, on the wedding itself and not on a service agreement: the client signs one contract for the whole of it (D-324). One may have no amount yet (it is "the rest") and no day. Sending its invoice settles both, and they stay settled while that invoice stands. Its status moves only by its invoice and by money, in one place in the code; a person can only let it go, with a reason, or take that back. One is removed only while it never had an invoice or a payment.
- **What pays a milestone (3d, D-325).** Rows of this one ledger, never a table of their own: `related_type` is `payment_milestone` for what the client paid and `invoice` for what AMPM paid a hotel or a vendor, with the bank's reference each time. The same reference twice on one of them is refused. What AMPM gives back is a row going out with `refund_of_payment_id`, never more than is left of the payment. The key and the check on that column are NOT VALID, so adding them read none of phase 1's rows. A milestone's payments are left out of the client's subscription receipts.
- **Reminders to pay (3d, D-325).** `finance.payment_reminders` holds how many days before, how often after, and how many times at most. A daily job reminds a family only of an invoice AMPM has sent, never on a wedding that is on hold, closed or a demo. Finance can also send one by hand, once a day.
- **The family says it has paid (3e, D-326).** `said_paid_at` and `said_paid_by` stand only on a milestone whose invoice waits. It tells Finance to look in the bank, stops the reminders, and moves no money and no status: the payment is Finance's to write down (or the Super Admin's). It is cleared when a payment comes in and when AMPM reminds the family again. Said twice, it stays as it was first said.
- **AMPM's bank account (3e, D-326).** The setting `finance.bank_details`: name, bank, account number and IFSC, all four or none, written only by those who change settings and read by a family beside an invoice AMPM sent. Empty until AMPM fills it in; the family is then told to ask AMPM.
- **Reconciliation (TW-80, D-239).** A daily job (and Finance's Run now) asks the payment gateway for its settlement report for each of the last `finance.reconciliation.lookbackDays` India days and keeps every line in `gateway_settlement_lines`, once (unique `(provider, entity_id)`), matched to the gateway payment whose `provider_ref` is the line's `order_id`. What does not agree becomes a `reconciliation_items` row: `not_in_ampm` for a line AMPM has no payment for (refunds, transfers and adjustments included, since Q3 gives AMPM no refund flow), `differs` for a matched line whose amount, currency or status disagrees, and `not_settled` for a succeeded gateway payment with no line after `notSettledAfterDays`. The uniques `(kind, settlement_line_id)` and `(kind, payment_id)` keep a re-run from filing anything twice; a later line clears an open `not_settled` item (`cleared`). Finance resolves the rest with a note (`resolved`, audited); nothing here changes a payment. Finance and the Super Admin only; finance records, never hard-deleted.
- **`webhook_events` (feature 8.3):** the raw provider-webhook store api.md requires ("store the raw event"). Only signature-verified events are stored (a bad signature is a 401 that writes nothing); the unique `(provider, event_id)` makes a redelivery a no-op at ingest, and durable idempotency is also enforced by `payments.provider_ref` and the activation transaction. Append-only and operational, like `job_runs`: no soft-delete. Resend's signed delivery reports are stored here too, under `provider` `resend` and their `svix-id`, keeping only the type, time, ids, recipients and bounce type, never the subject (D-213). So are Meta's reports on WhatsApp messages, under `provider` `whatsapp`: one row per message and status (`event_id` is the message's reference and the status), whose payload holds only that reference, the status, its time and Meta's error code (D-439). The reference, on the event and in `notifications.provider_ref`, is `whatsapp:` and the SHA-256 of Meta's message id, since the id itself spells out the recipient's number. A message Meta reports as failed goes again by email: its words stay sealed in `notifications.data` (AES-256-GCM, HKDF `ampm/sent-words`) from the sending until the report, or for a day (`notification.forget_sent_words`, hourly). **`email_suppressions` (D-213):** the addresses AMPM no longer emails, one row per lowercased address (RESTRICTED-CONTACT) with the reason (`bounced` for a permanent bounce, `complained` for a spam complaint) and the `webhook_events` row that added it; the send job fails an email notification to a listed address instead of sending it. `notifications.provider_ref` is indexed so a report finds its email row by Message-ID. Operational, no soft delete; lifting an entry is a later Super Admin tool.

---

## 5. Module C — Hotel intelligence

Covers SPEC §3 "Hotel intelligence" and resolves audit GP-8 (prices), GP-9 (availability), GP-10 (saved hotels), GP-20 (media rights), AM-5 (room capacity). `media_assets` is defined in module N.

```mermaid
erDiagram
    destinations ||--o{ hotels : contains
    hotels ||--o{ hotel_contacts : reached_via
    hotels ||--o{ hotel_room_categories : offers
    hotels ||--o{ hotel_venues : offers
    hotels ||--o{ hotel_rate_cards : priced_by
    hotel_rate_cards ||--o{ hotel_rate_items : itemises
    hotel_room_categories |o--o{ hotel_rate_items : prices
    hotel_venues |o--o{ hotel_rate_items : prices
    hotels ||--o{ hotel_verifications : verified_by
    hotel_verifications |o--o{ hotel_rate_cards : verifies
    hotels ||--o{ hotel_wedding_references : references
    hotels ||--o{ saved_hotels : saved_as
    client_accounts ||--o{ saved_hotels : saves
    hotels ||--o{ media_assets : gallery
    hotels |o--o{ hotel_info_requests : asked_through
    destinations |o--o{ hotel_info_requests : proposes
    hotel_info_requests ||--o{ hotel_info_request_events : records
    hotel_info_requests ||--o{ hotel_info_request_people : takes_part
    hotel_info_requests ||--o{ hotel_info_request_challenges : issues_codes
    hotel_info_request_people |o--o{ hotel_info_request_challenges : verified_by
    hotel_info_request_people ||--o{ hotel_info_request_consents : consents
    hotel_info_request_people |o--o{ hotel_info_request_events : acts_in
    hotel_info_request_people |o--o{ hotel_info_requests : submits
    hotel_info_requests ||--o{ hotel_info_request_sections : drafts
    hotel_info_requests ||--o{ hotel_info_request_revisions : snapshots
    hotel_info_requests ||--o{ hotel_info_request_corrections : corrected_by
    hotel_info_request_people ||--o{ hotel_info_request_sections : last_edits
    hotel_info_request_people ||--o{ hotel_info_request_revisions : submits_revision
    hotel_info_request_people ||--o{ hotel_info_request_corrections : asks
    hotel_info_requests ||--o{ hotel_info_request_files : receives
    hotel_info_request_people ||--o{ hotel_info_request_files : uploads

    destinations {
        uuid id PK
        string name
        string slug UK
        string region
        string state
        string country
        text description
        text best_season "when to go, client About (W5 slice 5b)"
        text getting_there "how to get there, client About (W5 slice 5b)"
        string status "enum draft / active / inactive"
        bool public_visible "shown on the public website"
        uuid hero_media_id FK
    }
    hotels {
        uuid id PK
        uuid destination_id FK
        string name
        json name_aliases_json "INTERNAL, name variants, up to 20 (D-178)"
        string slug UK
        string brand
        string parent_group "the owning group, besides the brand (D-178)"
        string star_category
        text address
        string locality
        string city
        string state
        string postal_code "PIN when the destination is in India"
        decimal latitude "INTERNAL, staff-only coordinates"
        decimal longitude "INTERNAL, staff-only coordinates"
        string maps_url "Google Maps link, never fetched by the server (D-178)"
        string airport_name
        decimal airport_distance_km "km, one decimal place"
        int airport_drive_minutes
        string railway_station_name
        decimal railway_distance_km "km, one decimal place"
        int railway_drive_minutes
        decimal city_centre_distance_km "km, one decimal place"
        int city_centre_drive_minutes
        text access_notes "highways and landmarks"
        text description_client "CLIENT"
        string website
        string status "enum draft / active / inactive"
        bool demo_visible "A-28"
        bool public_showcase "approved for the public website"
        int internal_rating "RESTRICTED"
        text internal_notes "RESTRICTED"
        int total_rooms
        int total_event_space_sqm "canonical, derived from total_event_space_sqft when that is set (D-178)"
        int total_event_space_sqft "as the hotel published it"
        string wedding_buyout_policy "enum not_required / required / depends, INTERNAL booking term (D-178)"
        int min_rooms_without_buyout "INTERNAL booking term"
        int min_nights "INTERNAL booking term"
        string parallel_functions "enum allowed / not_allowed / depends, INTERNAL booking term"
        text booking_notes "INTERNAL booking terms"
        json cuisines_json "labels from configuration hotel.cuisine_options, or Other"
        bool is_pure_vegetarian "empty when the hotel has not said"
        bool has_separate_veg_kitchen "empty when the hotel has not said"
        bool serves_alcohol "empty when the hotel has not said"
        string street_view_ref "Google Street View link (Q9, D-248), checked like maps_url"
        json facilities_json
        datetime last_verified_at "denormalised from hotel_verifications"
    }
    hotel_contacts {
        uuid id PK
        uuid hotel_id FK
        string name "RESTRICTED table, clients contact hotels through AMPM"
        string role_title "an extension goes here, never in the phone (D-178)"
        string phone "E.164, stored normalised by the service (D-178)"
        string email
        bool is_primary "at most one live primary per hotel, partial unique index hotel_contacts_hotel_live_primary_key (D-178)"
    }
    hotel_room_categories {
        uuid id PK
        uuid hotel_id FK
        string name
        int room_count "inventory in this category (A-27)"
        string unit_type "enum room / suite / villa / cottage / tent / tent_suite / apartment / other, empty when not stated (D-178)"
        string view_label "e.g. lake view (D-178)"
        string bed_configuration "e.g. one king bed or two twin beds (D-178)"
        int max_occupancy "per room (A-27), 1 or more when stated, CHECK hotel_room_categories_max_occupancy_at_least_one"
        int size_sqm "canonical for filters, derived from size_sqft when that is set"
        int size_sqft "as the hotel published it (D-178)"
        json facilities_json
        text description
    }
    hotel_venues {
        uuid id PK
        uuid hotel_id FK
        string name
        string venue_type "enum ballroom / lawn / poolside / rooftop / courtyard / beach / other / terrace / garden / amphitheatre / meeting_room / lounge, the last five appended after other (D-178)"
        string setting "enum indoor / outdoor / semi_open, semi_open meaning covered or semi-open (D-178)"
        bool is_indoor "kept in step with setting by the service"
        int area_sqm "canonical for filters, derived from area_sqft when that is set"
        int area_sqft "as the hotel published it (D-178)"
        decimal length_m "metres (D-178)"
        decimal width_m "metres (D-178)"
        decimal ceiling_height_m "metres (D-178)"
        int capacity_banquet "seated, dinner at round tables (decision 11)"
        int capacity_theatre "rows of chairs (decision 11)"
        int capacity_reception "floating, a standing reception or cocktails (decision 11)"
        json other_layouts_json "up to 12 more layouts, each a name, a maximum and an optional minimum (D-178)"
        int prefunction_area_sqm "derived from prefunction_area_sqft when that is set (D-178)"
        int prefunction_area_sqft "as the hotel published it (D-178)"
        text capacity_notes "a stated range such as 600 to 700, whose maximum the capacity column keeps (D-178)"
        json facilities_json
        text description
    }
    hotel_rate_cards {
        uuid id PK
        uuid hotel_id FK
        string name "e.g. Wedding season 2027"
        date valid_from
        date valid_to
        string currency
        string status "enum draft / verified / stale / retired"
        uuid verification_id FK
        string source "RESTRICTED, e.g. hotel sales email"
        text internal_notes "RESTRICTED"
    }
    hotel_rate_items {
        uuid id PK
        uuid rate_card_id FK
        string item_type "enum room_rate / venue_rental / per_plate_veg / per_plate_non_veg / wedding_package / beverage_package / service_charge / tax / other (A-9, Q9)"
        uuid room_category_id FK "nullable; the card's hotel's own, never with venue_id (D-184)"
        uuid venue_id FK "nullable; the card's hotel's own (D-184)"
        decimal amount "lower bound of a range, or the single indicative value"
        decimal amount_max "upper bound of an indicative range, nullable (Q9)"
        bool is_indicative "true for ranges shown to clients; confirmed quotations live in hotel_proposals"
        string unit "enum per_night / per_plate / per_event / percent"
        int min_quantity "e.g. minimum plates"
        text inclusions_text
        bool client_visible "CLIENT when true and card is verified"
    }
    hotel_verifications {
        uuid id PK
        uuid hotel_id FK
        string field_group "enum profile / rooms / venues / rates / availability / media / contacts / policies"
        datetime verified_at
        uuid verified_by FK
        string source "enum phone / email / site_visit / website / contract"
        string status "enum verified / unverified / stale"
        datetime next_due_at "set by the server when recorded, verified_at plus the configured age"
        text notes
    }
    hotel_wedding_references {
        uuid id PK
        uuid hotel_id FK
        uuid project_id FK "nullable, the AMPM wedding it refers to"
        int event_year
        int guest_count
        text description_client "CLIENT"
        bool client_visible "only with consent_document_id set (GP-20; enforced by a DB CHECK)"
        uuid consent_document_id FK "consent from the referenced client (GP-20)"
    }
    saved_hotels {
        uuid id PK
        uuid account_id FK
        uuid hotel_id FK
        uuid project_id FK "nullable, set when linked to a wedding (GP-27)"
        uuid saved_by_user_id FK
        text note
    }
    hotel_info_requests {
        uuid id PK
        string reference UK "HIR-year-number, from the sequence hotel_info_request_ref_seq (D-188)"
        string kind "enum onboarding / refresh"
        string target "enum existing / new"
        uuid hotel_id FK "nullable for a new hotel until the merge"
        string proposed_name "a new hotel's name"
        uuid proposed_destination_id FK "a new hotel's destination, optional"
        string proposed_web_address "as staff typed it"
        string proposed_web_address_key "normalised by core normaliseWebAddress"
        string official_website "entered by staff"
        string switchboard_phone "entered by staff"
        string switchboard_source "where staff found the switchboard number"
        bool is_test "a Super Admin's test request"
        string status "enum open / submitted / in_review / changes_requested / merged / rejected / revoked"
        datetime expires_at "creation plus linkValidityDays"
        datetime status_only_until "set at the merge"
        string display_label "the staff label shown in emails and lists"
        text staff_note
        string token_hash UK "SHA-256 of the link's secret"
        int token_generation "starts at 1, plus 1 at each reissue"
        datetime link_issued_at
        datetime link_emailed_at
        string recipient_name "RESTRICTED-CONTACT, as AMPM entered it"
        string recipient_email "RESTRICTED-CONTACT, as AMPM entered it"
        string prefill_mode "enum none"
        int revision "submitted revisions, from 0"
        datetime submitted_at
        uuid submitted_by_person_id FK "the hotel person who submitted (hotel_info_request_people)"
        uuid reviewer_user_id FK "the reviewer holding the claim"
        datetime review_started_at
        datetime changes_requested_at
        datetime rejected_at
        text reject_reason "RESTRICTED, internal"
        datetime merged_at
        string merge_plan_hash
        datetime revoked_at
        text revoke_reason
        string retention_class "hotel_intake"
    }
    hotel_info_request_events {
        uuid id PK
        uuid request_id FK
        string event_type "enum created / link_reissued / link_emailed / share_recorded / updated / expiry_extended / revoked / code_requested / person_verified / person_updated / submitted / correction_requested / consent_withdrawn / removal_requested"
        string actor_kind "enum staff / hotel_person / system"
        uuid actor_user_id FK "the staff user, when staff acted"
        uuid actor_person_id FK "the hotel person (hotel_info_request_people), when one acted; null on code_requested"
        json detail_json "masked detail"
        datetime occurred_at
    }
    hotel_info_request_people {
        uuid id PK
        uuid request_id FK
        string full_name "RESTRICTED-CONTACT, as the person gave it"
        string designation "RESTRICTED-CONTACT, from the core list or Other"
        string phone "RESTRICTED-CONTACT, E.164; one live person per request and phone"
        datetime code_entered_at "the latest correct code; a row exists only after one"
        datetime phone_verified_at "set only by an SMS code"
        string code_delivery "enum sms / screen, how the latest correct code was delivered"
        datetime removed_at "AMPM removed the person: their sessions end and their place is freed"
        uuid removed_by "the staff user who removed them"
        datetime last_seen_at
        datetime masked_at "the Super Admin masked the person: name, designation and phone emptied"
        uuid masked_by "the Super Admin who masked them"
    }
    hotel_info_request_challenges {
        uuid id PK
        uuid request_id FK
        int link_generation "the link generation the code was issued on"
        string claimed_full_name "RESTRICTED-CONTACT, cleared once the code is entered or the challenge retired"
        string claimed_designation "RESTRICTED-CONTACT, cleared likewise"
        string claimed_phone "RESTRICTED-CONTACT, E.164, cleared likewise"
        string claimed_notice_version "the privacy notice version the claimant accepted, cleared likewise"
        string delivery "enum sms / screen"
        string destination_hash "HMAC of the E.164 mobile under the hotel form's address key"
        string code_hmac "HMAC of the code bound to this challenge under the hotel form's code key"
        datetime code_expires_at "5 minutes after issue"
        int attempts "tries reserved, at most 5"
        datetime used_at "the code was entered"
        datetime retired_at "set when the challenge is retired, as when a newer code for the same request and mobile is issued"
        uuid person_id FK "the person the code verified, set when it is entered"
        string session_token_hash UK "SHA-256 of the form session's token (hfs_)"
        datetime session_started_at
        datetime session_last_seen_at "written at most once a minute"
        datetime session_ended_at "sign-out, a fourth session, or a removal"
        string ip_address "RESTRICTED-CONTACT"
        string user_agent "RESTRICTED-CONTACT"
    }
    hotel_info_request_consents {
        uuid id PK
        uuid person_id FK
        string kind "enum privacy_notice / accuracy_attestation / display_authorisation"
        string text_version "the version of the text consented to"
        bool granted "7.5's Yes or No; always true for the notice and 7.4"
        string revision_hash "the answers_hash of the submitted revision a declaration binds to; null for the notice"
        datetime recorded_at
        string ip_address "RESTRICTED-CONTACT"
        datetime withdrawn_at
        string withdrawal_source "enum contributor / staff"
        uuid withdrawn_by_user_id "the staff user, for a staff withdrawal"
    }
    hotel_info_request_sections {
        uuid id PK
        uuid request_id FK
        string section_key "enum property / contact / rooms / venues / booking_terms / food_beverage / fact_sheet_media"
        int schema_version "the core draft schema the answers follow, from 1"
        json answers_json "the section's draft (RESTRICTED-CONTACT for contacts)"
        string content_hash "SHA-256 of the answers' canonical JSON"
        int version "1 at the first save, plus 1 at every change"
        bool is_complete "every question of AMPM's PDF in the section answered, or No changes"
        bool no_changes "a refresh's No changes since last time"
        uuid last_editor_person_id FK "the hotel person who saved it last"
        datetime last_edited_at
    }
    hotel_info_request_revisions {
        uuid id PK
        uuid request_id FK
        int revision "1, 2 and so on per request; unique with request_id"
        json answers_json "every section at the submit (RESTRICTED-CONTACT for contacts)"
        string answers_hash "SHA-256 of the answers' canonical JSON; the declarations bind to it"
        json files_json "each kept file: id, slot, row, kind, size, SHA-256, caption (D-197 §4)"
        uuid submitted_by_person_id FK "the hotel person who submitted"
        datetime submitted_at
    }
    hotel_info_request_corrections {
        uuid id PK
        uuid request_id FK
        uuid person_id FK "the hotel person who asked"
        string message "RESTRICTED-CONTACT, at most 2,000 characters"
        datetime handled_at "set by staff with handled_by (Slice 8b)"
        uuid handled_by "the staff user who handled it"
    }
    hotel_info_request_files {
        uuid id PK "made by the page, so a retried register answers the same file"
        uuid request_id FK
        string slot "enum fact_sheet / food_menu / beverage_menu / floor_plan / photo_property / photo_room / photo_venue / photo_dining"
        uuid row_id "the room or venue row, for a row's photos only"
        string original_name "RESTRICTED-CONTACT, as the browser gave it"
        int declared_size_bytes "what the register said; the bytes sent must match it"
        string declared_type "what the browser declared; kept, never trusted"
        string status "enum registered / stored / rejected / removed / expired"
        string rejection_reason "the content check's reason, infected or over_cap"
        string detected_type "the kind the bytes were found to be"
        int size_bytes "of the bytes kept"
        string sha256 "of the bytes kept"
        uuid replaces_file_id FK "the stored file this one retires once kept"
        uuid document_id "the document kept for it (a document slot)"
        uuid media_id "the photo kept for it (a photo slot)"
        string caption "RESTRICTED-CONTACT, typed by the hotel"
        uuid uploaded_by_person_id FK
        datetime registered_until "a registered file's place is held until then"
        datetime content_started_at "the claim of the send in flight"
        string storage_key "SECRET, the planned key; never answered"
        datetime stored_at
        datetime removed_at "a removal keeps the bytes"
        uuid removed_by_person_id FK
        string retention_class "hotel_intake"
    }
```

Notes:

- **Files** (`hotel_info_request_files`, D-197, migration `20261205000000_hotel_form_files`) are what the hotel form's people upload: fact sheets, menus, floor plans and photos, each in a slot of core `HOTEL_FORM_FILE_SLOT_RULES` with its kinds, caps and live count (per room or venue row for a row's photos). A file is registered first (`POST /hotel-form/files`, its id made by the page), holding its place and the request's budgets (photos, documents, bytes retained, removals a day, the bytes each person sent: configuration `hotel_form.upload_limits`) until `registered_until`; its bytes are then sent once (`POST /hotel-form/files/:fileId/content`, the declared size exactly, one send at a time by the `content_started_at` claim) and checked as every upload is (D-187): type by content, the slot's cap, the antivirus scan, an image re-encoded without metadata. A document is kept as a `documents` row and a photo as a `media_assets` row, both owned by the request (`owner_type = hotel_info_request`), internal, with no staff uploader and `intake_file_id` naming the file; a photo is kept at 2,560 px with its web and thumbnail renditions and `rights_status = consent_required`. A refused file is `rejected` with its reason; a file never sent is `expired` by the hourly sweep `hotel_form.files.expire` (its row kept, any bytes of a cut-off send removed). A removal (or a replacement, which retires the file it names once kept) sets the status `removed` with `removed_at` and keeps the bytes. A register repeated with the same id and declaration (a retry) answers the file it made; any other use of a taken id is refused. `storage_key` is never answered. A submit's revision lists the kept files in `files_json` and its hash covers them with the answers (core `hotelFormRevisionHashInput`, the answers alone when no file is kept, as before). Staff reach a kept file only through a 15-minute signed link (`POST /hotels-admin/info-requests/:id/files/:fileId/link`), audited as a share. The fact sheet section is complete with its month and at least one kept fact sheet.
- **Rooms, venues and photos in the merge** (D-200, migration `20261207000000_hotel_form_merge_rows`). A merge matches each room or venue the hotel sent to a live row of the hotel by its exact name (a similar name is only suggested), and adds a new row, updates the matched row with only the values the hotel gave that differ (a blank never clears one, a row keeps its stored name, seated is `capacity_banquet` and floating `capacity_reception`, the top of a range), or keeps it; an update is written only while the row's `updated_at` is the one the review saw (else 409). A row's description is written only from the reviewer's edit, and a new venue needs its type and setting. An adopted photo moves onto the hotel (`owner_type = hotel`) only while its request still holds it, with its `purpose` (from its slot unless the reviewer chose), the room or venue it shows (`subject_type`, `subject_id`: the row it was sent on, wherever that lands, or the reviewer's), and `visibility = client` with `rights_status = licensed` only when the reviewer showed it to clients and its SHA-256 is in a submitted revision with a Yes to 7.5, else internal and `consent_required`. A CHECK (`media_assets_subject_fit`) keeps a subject to its kind of purpose. The change log records rooms, venues and photos (`entity_type` room, venue, photo). Staff retire a row with `POST /hotels-admin/hotels/:id/rooms|venues/:rowId/retire` (a soft delete, refused with the count while live rate items on live, not retired, rate cards price it) and set a hotel photo's purpose and row with `PATCH /hotels-admin/hotels/:id/media/:mediaId/subject`.
- **Freshness.** `hotel_verifications` is the source of truth. Recording a verification (`POST /hotels-admin/hotels/:hotelId/verifications`) sets its `next_due_at` to `verified_at` plus `maxAgeDays` from configuration `hotel.verification_policy`, and recomputes `hotels.last_verified_at` as the newest `verified_at` among the hotel's verifications, in the same transaction. So the date moves as soon as the record is saved, a backdated record never lowers it, and a failed recompute stores no verification. The request cannot set `next_due_at`, and the value is set once: a later change to `maxAgeDays` does not move stored values. A scheduled job marks verifications older than the configured age `stale`, with the rate cards they verify (`hotel_rate_cards.status = stale`), and recomputes `last_verified_at` again (SPEC §8). A rate card whose verification is older than the configured age is shown with a stale label and its items are never presented as confirmed (SPEC §12).
- **Availability** (GP-9, A-9) is not stored as a calendar. "Availability" in `hotel_verifications.field_group` records when AMPM last confirmed general availability for a season; date-specific availability is answered inside a `hotel_enquiries` row.
- **Compare hotels** is a view over `saved_hotels`; no table is needed. `saved_hotels` is unique on (`account_id`, `hotel_id`).
- **Previous wedding media** (GP-20) are `media_assets` with `owner_type = hotel`, `rights_status = consent_obtained` and `consent_source_project_id` set; the publishing rule in the permission matrix refuses client or public visibility without it.
- **Catalogue fields (24 November 2026, D-178).** `hotels` gains a home for every recurring answer on the hotel information form and every recurring fact on the hotels' fact sheets: `locality`, `city`, `state` and `postal_code`; `maps_url`; the airport, railway-station and city-centre names, distances in km (numeric(4,1)) and drive minutes, with `access_notes`; `parent_group` and `name_aliases_json`; the total event space in m² and in sq ft; `cuisines_json` and three food facts; and five booking terms. Every one is nullable, and a null food fact means the hotel has not said. The booking terms (`wedding_buyout_policy`, `min_rooms_without_buyout`, `min_nights`, `parallel_functions`, `booking_notes`) and the name variants in `name_aliases_json` are INTERNAL: every staff reader of the hotel profile gets them and no client view does (AMPM keeps the booking terms internal for now; showing them later is an additive change). `latitude` and `longitude` are INTERNAL too: staff-only coordinates. The other new fields are CLIENT class, but they reach clients only when the client views add them, in Slice 12 of the hotel information form plan; until then the client selects leave them out and only staff read them. `maps_url` is stored as given and never fetched by the server: only its scheme, host and path are checked (`isGoogleMapsUrl` in `packages/core`), so a short link is never resolved. When the destination's country is India, `postal_code` must be a PIN: 6 digits, not starting with 0, spaces ignored (`postalCodeProblem`); a hotel has no country of its own, so the check reads the destination's. Cuisine labels come from configuration `hotel.cuisine_options`, or `Other`. The `policies` field group of `hotel_verifications` records a check of the booking terms. Implemented in migration `20261124000000_hotel_catalogue_fields`.
- **Rooms, venues, units and contacts (24 November 2026, D-178, D-181).** Slice 3 of the hotel information form plan, implemented in migration `20261125000000_hotel_rooms_venues_units`. Every new column is nullable (expand only).
  - **Rooms** gain `unit_type`, `view_label`, `bed_configuration` and `size_sqft`. `room_count` and `max_occupancy` stay optional at creation. `max_occupancy` is 1 or more when stated, held by the CHECK `hotel_room_categories_max_occupancy_at_least_one`; the migration first set any stored 0 or less to null, which meant "not stated".
  - **Units.** The square feet a hotel publishes are kept beside the square metres, which stay canonical because the filters read them. One converter in `packages/core` derives the m²: `sqmFromSqft`, round(sq ft × 0.09290304) in exact integer arithmetic. It serves a room's size, a venue's area and pre-function area, and the hotel's total event space. Staff screens and imports write by one rule (`areaWrite`):
    - a write that sets the sq ft stores the m² derived from it, and an m² sent with it is replaced;
    - a write that sets the m² without the sq ft, on a row that stores sq ft, makes that m² the published figure and clears the sq ft;
    - a write that clears the sq ft leaves the stored m².

    Lengths, widths and ceiling heights stay in metres, numeric(6,2). The migration filled `hotels.total_event_space_sqm` from the sq ft where only the sq ft was stored, and never overwrote a typed m².
  - **Setting and `is_indoor`.** A venue's `setting` is indoor, outdoor or semi_open (covered or semi-open), and the API requires it on create. No request carries `is_indoor`: the service sets it from the setting on every write, true only for indoor. The client views carry `is_indoor` alone until Slice 12, so a semi-open venue reads as outdoor to a client. `setting` stays nullable, with no CHECK against `is_indoor`, because the previous image and direct inserts write `is_indoor` alone. A null setting reads from `is_indoor`, indoor when true and outdoor otherwise (core `venueSettingOf`); the migration filled every stored venue's setting the same way. So does a stored setting that `is_indoor` contradicts, which only the previous image leaves, when it edits a venue after a rollback: the flag is what clients read, so the staff view, the import's compare and its version token follow it.
  - **Venue types: a client contract change.** `venue_type` gains terrace, garden, amphitheatre, meeting_room and lounge. PostgreSQL appends them after `other`, so pickers order the types themselves, with Other last. The client views carry `venue_type` and parse it strictly, so the API and the web bundle deploy back to back. The other new room and venue columns are CLIENT class but reach only the staff views until Slice 12.
  - **Capacities** mean (decision 11 of the plan, AMPM agreed): `capacity_banquet` seated, dinner at round tables; `capacity_reception` floating, a standing reception or cocktails; `capacity_theatre` rows of chairs. A capacity holds one number: a stated range keeps its maximum in the column and the range in `capacity_notes`. `other_layouts_json` holds up to 12 more layouts, each a name, a maximum and an optional minimum.
  - **One primary contact, phones in E.164.** A hotel has at most one live primary contact. Making a contact primary, on create or on update, demotes the current primary in the same transaction; the demotion is audited as an update of that contact and needs the contacts update key. The partial unique index `hotel_contacts_hotel_live_primary_key` (`hotel_id`, where `is_primary` and not deleted) is the race-safe backstop: a write that loses a race gets 409. The migration first demoted extra primaries, keeping each hotel's most recently updated one. The service stores phones in E.164 (core `normaliseHotelPhone`, India by default) and refuses an extension, which goes in `role_title`. A phone sent back equal to the stored one is accepted as it is, so a free-text phone saved before Slice 3 never blocks another edit.
  - **Imports by the preview's job id.** The staff imports now take Rooms and Venues files beside Hotels (`import_type` `hotel_rooms` and `hotel_venues`), and every upload is a preview: an `import_jobs` row in status `validating` that keeps the value-free report in `error_report_json` and the planned rows in `plan_json`. Import applies that preview by its job id: only its uploader may, within 24 hours and once, and a newer preview of the same kind by the same person supersedes it. Import plans each stored row again against the catalogue as it is then, and refuses a row with "Changed since preview; validate the file again" when a value the import compares changed on its target after the preview, when the row it was to create now exists, or when the row it was to update was deleted or renamed, or its hotel deleted (even when the row could not create a new one instead); the other rows load. The comparison is a version token, a hash of the target's compared values, never `updated_at`, so recording a verification does not count as a change. The runbook is [engineering/hotel-import.md](engineering/hotel-import.md); the Module A note on import jobs covers the columns.
  - **Rolling back past this migration.** The migration only adds, but the previous API image stays safe only until a venue uses one of the five new types. Its Prisma client refuses a `venue_type` it does not know, so the client and staff details of that venue's hotel answer 500. Fix forward when you can. Otherwise stop this release's api and worker first, so no one adds such a venue meanwhile, and run this in one transaction with psql in the postgres container, sent on stdin (the command and the order of the steps are in [deploy/app-ampmverse/production-setup.md](../deploy/app-ampmverse/production-setup.md), "Rolling back a release by hand"). It keeps those venues' types and remaps only them:

    ```sql
    BEGIN;
    CREATE TABLE venue_type_rollback AS
      SELECT id, venue_type::text AS venue_type FROM hotel_venues
      WHERE venue_type IN ('terrace', 'garden', 'amphitheatre', 'meeting_room', 'lounge');
    UPDATE hotel_venues SET venue_type = 'other'
      WHERE id IN (SELECT id FROM venue_type_rollback);
    COMMIT;
    ```

    Then start the previous image (and its portal bundle, plan §10.2 item 7). The kept type is text, so the helper table never holds up a later migration of the enum. On the previous image two more writes answer 500 rather than their own errors: a second primary contact for a hotel (the partial unique index; that image never demotes) and a room's maximum occupancy of 0 (the CHECK; its schema still takes 0).
  - **Rolling forward again.** The previous image writes a venue's `is_indoor` without its `setting`, and a room's or venue's m² without its sq ft. Once this release is back up and healthy, run this in one transaction. It is safe while staff work, since this release writes both columns of each pair together:

    ```sql
    BEGIN;
    -- The kept types come back, except where staff changed the type while the previous image ran.
    UPDATE hotel_venues v SET venue_type = r.venue_type::"HotelVenueType"
      FROM venue_type_rollback r WHERE v.id = r.id AND v.venue_type = 'other';
    DROP TABLE venue_type_rollback;
    -- A setting that is_indoor contradicts follows is_indoor, which clients read (core venueSettingOf reads it so already).
    UPDATE hotel_venues SET setting = (CASE WHEN is_indoor THEN 'indoor' ELSE 'outdoor' END)::"HotelVenueSetting"
      WHERE setting IS NOT NULL AND (setting = 'indoor') <> is_indoor;
    -- An m² the previous image changed is the published figure: the sq ft it no longer matches is cleared.
    -- numeric, as the migration computes it: in integer, sq ft × 145161 overflows from 14,794 sq ft.
    UPDATE hotel_room_categories SET size_sqft = NULL
      WHERE size_sqft IS NOT NULL AND size_sqm IS DISTINCT FROM round(size_sqft::numeric * 145161 / 1562500);
    UPDATE hotel_venues SET area_sqft = NULL
      WHERE area_sqft IS NOT NULL AND area_sqm IS DISTINCT FROM round(area_sqft::numeric * 145161 / 1562500);
    COMMIT;
    ```

    When the rollback SQL above was not run (there is no `venue_type_rollback` table), leave out the `UPDATE … FROM venue_type_rollback` and the `DROP TABLE`. The previous image never knew the pre-function area, so that pair needs nothing.

    A hotel's total event space is different: that image edits its m² and its sq ft apart, so a mismatch may hold a newer sq ft or a newer m². Decide per hotel rather than clear one figure for all. List the live hotels concerned:

    ```sql
    SELECT id, name, total_event_space_sqm, total_event_space_sqft FROM hotels
      WHERE deleted_at IS NULL AND total_event_space_sqft IS NOT NULL
        AND total_event_space_sqm IS DISTINCT FROM round(total_event_space_sqft::numeric * 145161 / 1562500);
    ```

    Then, for each one, keep the sq ft, working the m² out from it, or keep the m², clearing the sq ft as the units rule does:

    ```sql
    UPDATE hotels SET total_event_space_sqm = round(total_event_space_sqft::numeric * 145161 / 1562500) WHERE id = '<id>';
    UPDATE hotels SET total_event_space_sqft = NULL WHERE id = '<id>';
    ```

    The staff app can keep the m² (clear the sq ft box and save), but not the sq ft: its editor shows the m² worked out from the stored sq ft, so a save sends no change. A Hotels import row that carries the sq ft settles it too. Until then the stale m² is what a Hotels import compares. None of these statements writes an audit event or moves `updated_at`, so note what you changed in the incident record.

- **Rates import and rate items (24 November 2026, D-184).** Slice 4 of the hotel information form plan, implemented in migration `20261126000000_hotel_rates_import`, which only adds `hotel_rates` to `import_type`. Production held no hotels, rate cards or import jobs before its deploy.
  - **Rates into draft cards.** A Rates file names each row's hotel by web address, its rate card by name and its item by type and room or venue ([engineering/hotel-import.md](engineering/hotel-import.md)). A card it names that does not exist is created as a `draft` in INR, with its dates from the file; an existing `draft` card takes the rows, and a `verified` or `stale` card refuses them, so an import never changes a priced card a client may see. Items are matched within the card by (`item_type`, `room_category_id`, `venue_id`), created with `client_visible` false, and an import never changes `client_visible`, so nothing imported reaches a client before the card is verified against a current rates verification (D-170) and the item is shown in the staff app. Card and item versions for "changed since preview" are SHA-256 tokens of the card's status and dates and of the item's compared columns.
  - **A rate item prices its own hotel.** `room_category_id` must be a live room category, and `venue_id` a live venue, of the card's hotel, and an item holds one of the two at most. The staff API enforces it (400 naming the field) and so does the import (a row error); an edit that sends an item's stored link back unchanged is not checked again, since the room or venue may have been removed since. There is no database constraint, as no foreign key can say "the same hotel" here.
  - **Rolling back past this migration.** Nothing to remap. The previous image never lists import jobs and reads one only by id through a kind's apply route, so a `hotel_rates` job sent there answers 500 rather than 404. Its rate screens read every rate card and item as before. Its daily sweep clears only hotels, rooms and venues plans, so a Rates preview's stored plan, which holds amounts and inclusions, would outlive its 24 hours; after a rollback clear them by hand: `UPDATE import_jobs SET plan_json = NULL WHERE import_type = 'hotel_rates' AND plan_json IS NOT NULL;`. The previous staff bundle sends `?dryRun=true`, which this release refuses, so the portal goes back with the API (plan §10.2 item 7).

- **Hotel information requests (24 November 2026, D-188).** Slice 7a of the hotel information form plan, implemented in migration `20261128000000_hotel_info_requests` (expand only: new types, tables and a sequence, and two nullable `notifications` columns, Module A).
  - **A request** is one round of the hotel information form (§4.2 of the plan): a first onboarding or a seasonal refresh (`kind`), for a hotel the catalogue holds or a proposed new one (`target`). Retention class `hotel_intake`; its events follow it. Two CHECKs hold the target's fields: an existing-hotel request names its hotel (`hotel_info_requests_existing_has_hotel`), and a new-hotel request its proposed name (`hotel_info_requests_new_has_name`, migration `20270107000000_hotel_info_request_optional_destination`, D-281; it replaced `hotel_info_requests_new_has_name_and_destination`, which had replaced `hotel_info_requests_new_has_proposal` in migration `20261203000000_hotel_info_request_optional_website`, D-192). A new hotel's destination is optional (D-281): when staff choose none, the reviewer chooses or adds it at the merge, which refuses a new hotel without one. A new hotel's website is optional: `proposed_web_address` and its normalised `proposed_web_address_key` are set only when staff give one. A new hotel's request gets its `hotel_id` at the merge.
  - **The reference** is `HIR-<year>-<n>`: the year of `created_at` in UTC and the next number of the sequence `hotel_info_request_ref_seq`, written with four digits at least (`nextHotelInfoRequestReference` in the API, core `hotelInfoRequestReference`). The sequence never resets, so a number is never reused across years; a rolled-back create leaves a gap.
  - **Live** means `open`, `submitted`, `in_review` or `changes_requested`. Two partial unique indexes are the race-safe backstop of D-188's one-live-request rules, a soft-deleted request freeing both: one live request per hotel (`hotel_info_requests_hotel_live_key` on `hotel_id`), and one live new-hotel request per normalised web address (`hotel_info_requests_web_address_live_key` on `proposed_web_address_key`, for `target` `new`; a request with no website has a null key, which holds no address). Status with `expires_at` and status with `submitted_at` serve the queue and the expiry sweeps. Expiry is worked out from `expires_at`, never stored as a status; the statuses move per permission-matrix §7 "Hotel information request". A deleted hotel never keeps a live request: the hotel's `DELETE` locks the hotel's row and revokes it, whatever its live status, in the same transaction, as the System (§7 lines 505 and 506), with a `revoked` event and its audit.
  - **The link.** Only the SHA-256 of the link's secret is stored (`token_hash`, unique, SECRET); `token_generation` counts reissues, and the sessions of a later slice are bound to it. The recipient's name and email are RESTRICTED-CONTACT, as AMPM entered them.
  - **Web addresses** are compared as keys from core `normaliseWebAddress`: no scheme, so http and https are one address and an address typed both ways never holds two live requests; the host lower-case, in punycode, with no leading `www.`; and no trailing slash, query or fragment. The duplicate hints also compare hosts alone (`webAddressHost`).
  - **Events** (`hotel_info_request_events`) record each change, in the transaction that makes it: the type, the actor's kind and ids, a masked detail, and the time. They are the history the Hotel team reads; the audit log stays the Super Admin's. `actor_person_id` and `submitted_by_person_id` name `hotel_info_request_people` rows, with foreign keys since Slice 7b (D-189).
  - **Rolling back past this migration.** The previous image never reads the request tables. It never lists external notifications either, but its worker cannot read a queued `external` row, whose `recipient_type` it does not know: the send job fails until it dead-letters, and its handler cannot clear the row either, so the address and the link would stay on it. Before starting the previous image, fail and clear such rows:

    ```sql
    UPDATE notifications SET status = 'failed', data = NULL, recipient_address = NULL, reply_to = NULL
      WHERE recipient_type = 'external' AND status = 'queued';
    ```

    With the hotel form's mode `off`, its default, the API queues no external email, so there is normally nothing to clear.

- **The hotel form's identity step (25 November 2026, D-189).** Slice 7b of the hotel information form plan (§4.3, §6.1 and §9 of the plan), implemented in migration `20261129000000_hotel_form_identity` (expand only: new types and tables, a nullable `audit_events` column, Module A, and the foreign keys of the two person columns above). Anyone with a request's link may take part. Retention class `hotel_intake`, following their request (D-180: challenges, addresses and user agents 12 months; nothing is deleted automatically).
  - **A person** (`hotel_info_request_people`) exists only after a correct code, and is never a `users` row. Their name, designation and phone (E.164, the CHECK `hotel_info_request_people_phone_e164`) are RESTRICTED-CONTACT. `code_entered_at` and `code_delivery` describe the latest correct code; `phone_verified_at` is set only by an SMS code (while codes are shown on screen, a code proves nothing about the mobile). The partial unique index `hotel_info_request_people_request_phone_live_key` holds one person per request and phone while neither removed nor deleted, so a returning person is found by request and phone, not created twice. AMPM removing a person sets `removed_at` and `removed_by`, ends their sessions and frees their place among the request's `maxPeople`. The Super Admin's contributor tool (Slice 14c, D-201) corrects a person's name, designation or phone, or masks them: `masked_at` and `masked_by` are set, the name, designation and phone become empty text (the phone CHECK admits an empty phone only on a masked row, and `hotel_info_request_people_masked_cleared` holds a masked row empty, removed and attributed), the person is removed if they were not already, and in the same transaction their codes and every other code asked for the same mobile on the request (by `destination_hash`) lose the claim, the address and the user agent (an open one is retired), their sessions end, their consents lose the address, their corrections' messages become `[masked]`, and the request's change log (`hotel_info_request_changes`) loses their name and mobile wherever an image held them. Audit images hold no personal values, and `audit_events.ip_address` is append-only and out of reach. Retention (decision 20) reaches the same rows only on the Super Admin's approval of a proposed clean-up: traces cleared after 12 months, people masked 12 months after an unsubmitted request expired or a request was rejected or revoked and 24 months after a merge, and the request's own files (declined by a merge, or of a closed request) purged with their `documents` or `media_assets` rows soft-deleted and their bytes removed; a purged file's `hotel_info_request_files.deleted_at` is set.
  - **A code challenge** (`hotel_info_request_challenges`) is one code: issued on the request's link generation, to a mobile known only by its `destination_hash`, the HMAC of the E.164 number under the address key (HKDF `ampm/hotel-form-address`), which the per-mobile limits and the lockout key on. Until the code is entered or the challenge is retired it holds the claim: the name, designation, mobile and notice version typed (RESTRICTED-CONTACT); then they are cleared (the CHECK `hotel_info_request_challenges_claim_cleared`), so nothing a stranger types reaches anyone's record without a code. The code is stored only as `code_hmac`, bound to the challenge's id under the code key (HKDF `ampm/hotel-form-code`), with one exception: in SMS mode the queued SMS notification holds it in its render data (`notifications.data`) until the SMS is sent or fails, when that data is cleared, as a client sign-in code's is (D-044). It lives 5 minutes, and `attempts` counts the tries, at most 5 (`hotel_info_request_challenges_attempts_range`), each reserved by an update that increments while the challenge is unused, unretired, unexpired and under 5. A new code for the same request and mobile retires the open one. The index on (`request_id`, `destination_hash`, `created_at`) finds the open challenge and counts the burned ones of the last hour.
  - **The session** a correct code opens is carried by that challenge: `person_id` is set when the code is entered (`hotel_info_request_challenges_person_on_use`), and only the SHA-256 of the session's `hfs_` token is stored (`session_token_hash`, unique, SECRET), with its start, last sight and end; a session needs its person and start (`hotel_info_request_challenges_session_on_verified`). The address and the user agent are RESTRICTED-CONTACT.
  - **Consents** (`hotel_info_request_consents`) are the evidence, append-only by repository convention: created, then only withdrawn (time, source and, for staff, who). The privacy notice's consent is recorded when a person's code is entered, with the notice's version and no `revision_hash` (`hotel_info_request_consents_notice_has_no_revision`, since Slice 8a `hotel_info_request_consents_revision_hash_by_kind`); the two declarations of submit add their kinds and bind to a submitted revision's hash (D-190, below).
  - **Rolling back past this migration.** The previous image never reads the new tables or the new column, and the hotel form's public routes stay off with the mode. Its audit service writes no `actor_ref`, which the CHECK allows. Nothing to clear.
  - **Applying it while the previous API serves.** Prisma applies the file one statement at a time, each committing on its own, and no statement waits more than 5 seconds for a lock (`SET lock_timeout`), so none keeps the API's writes queued behind it. The `audit_events` statements come last: the column and the CHECK, added `NOT VALID`, lock every audit partition for an instant and read no row, and `VALIDATE CONSTRAINT` then reads the rows while reads and writes go on. A statement that times out stops the deploy with the ones before it in place: run the rest of the file by hand when the tables are quiet (usually just the `audit_events` statements), then `prisma migrate resolve --applied 20261129000000_hotel_form_identity`, and deploy again. Never `--rolled-back` here: the next deploy would run the file again from its first statement and fail on what is already in place. (Checked on 26 November 2026 with this repository's Prisma 7.10.1 and its schema engine against a scratch database: each statement of a migration ran in its own transaction, a lock timeout left the statements before it applied, `--applied` after the rest by hand let the deploy finish, and `--rolled-back` made it fail again on an enum value already added.)
  - **Abandoned claims.** A claim never outlives its challenge for long: a challenge whose five tries run out without the right code is retired at once, its claim cleared in the same update, and the worker's hourly job `hotel_form.challenges.retire_expired` retires every challenge whose code expired unused, clearing its claim (each run recorded on `job_runs`). So a claimant who never entered their code is kept at most an hour past its five minutes. A mobile whose person AMPM removed from a request gets no code on that request (403), so removing someone holds in SMS mode.
  - **A hotel person's request events** (migration `20261130000000_hotel_form_events`, expand only: three values of `HotelInfoRequestEventType`). What a hotel person does through the identity step joins the request's history, with actor kind `hotel_person`: `code_requested` (someone holding the link asked for a code, the first human step, so a link counts as opened only then; no person exists yet, so `actor_person_id` is null and the detail names the challenge and the delivery), `person_verified` (a correct code, from a new or a returning person: `actor_person_id` set, the detail naming the challenge, the delivery and whether the person was returning) and `person_updated` (a person changed their own name or designation: the detail names the fields, never their values). No detail holds a name, a mobile or a code. Rolling back past it: the previous image reads these events in a request's full view, whose response model does not know the three types and answers 500 for a request holding one; delete them first (`DELETE FROM hotel_info_request_events WHERE event_type IN ('code_requested', 'person_verified', 'person_updated');`), or leave the form's mode `off`, which writes none.

- **The hotel form's sections (26 November 2026, D-190).** Slice 8a of the hotel information form plan (§4.4 and §6.1 of the plan), implemented in migration `20261201000000_hotel_form_sections` (expand only: a new type, six enum values, three new tables and the consents' CHECK widened; no row changes). Retention class `hotel_intake`, following their request (D-180).
  - **Sections** (`hotel_info_request_sections`) are the shared draft a request's people fill in: one row per request and section (the unique key on `request_id` and `section_key`), made at the section's first save. `section_key` is one of the seven of core `HOTEL_FORM_SECTION_KEYS`; `answers_json` holds the section's answers as core's draft schema of `schema_version` reads them (one JSON object, `hotel_info_request_sections_answers_object`), and the contacts in them are RESTRICTED-CONTACT. `content_hash` is the SHA-256 of their canonical JSON (core `canonicalJson`: keys in order, blanks left out), in hex (`hotel_info_request_sections_content_hash_sha256`), and `answers_json` is stored as that canonical JSON read back, so a null-valued and a missing answer are one content (the API's `canonicalContentOf`). `version` is 1 at the first save and plus 1 at every change (`hotel_info_request_sections_version_from_one`, which holds `schema_version` from 1 too): a save names the version it was based on, and a colleague's newer save refuses it. A save that changes nothing (the same hash, the same `no_changes` and the same `schema_version`) writes nothing, so a request's last activity comes from its sections and a save writes no event. `is_complete` is core `isHotelFormSectionComplete` as of the save; the form's own answers count completeness again on every read (the draft and a save's answer) from the stored answers by the current schema, so a later schema never leaves a section shown complete by a stale flag. `no_changes` is a refresh's "No changes since last time". A section is capped in UTF-8 bytes of its canonical JSON (32 KB, 96 KB for rooms and venues) and its rows in number (60 rooms, 40 venues, 3 contacts, 12 other layouts a venue) by the API; text keeps the catalogue's bounds, and jsonb's: no null character and no lone surrogate.
  - **Revisions** (`hotel_info_request_revisions`) are the immutable snapshot each submit takes, created and read only (by repository convention): `revision` counts from 1 per request (`hotel_info_request_revisions_request_id_revision_key`, `hotel_info_request_revisions_revision_from_one`), `answers_json` holds every section, saved or not, with its schema version, its No changes and its answers (core `hotelFormRevisionAnswers`, built by `hotelFormRevisionAnswersOf`), and `answers_hash` the SHA-256 of its canonical JSON, which both declarations bind to (`hotel_info_request_revisions_answers_hash_sha256`); the revision is stored whole, an unsaved section's empty answers included, so core's schema reads it back as stored, and its canonical JSON (which leaves those out) hashes to `answers_hash` (the API's `wholeContentOf`), and `files_json` the files' ids and SHA-256, an empty list until Slice 9 (`hotel_info_request_revisions_answers_shape` holds the object and the list).
  - **Corrections** (`hotel_info_request_corrections`) are what a person asks AMPM to correct after submitting: the request, the person, and the message, at most 2,000 characters and never blank (`hotel_info_request_corrections_message_not_blank`), RESTRICTED-CONTACT, kept out of every event, notice and log. Staff mark one done, or put it back to do, with `handled_at` and `handled_by` together (`hotel_info_request_corrections_handled_together`; D-272). The index on (`request_id`, `created_at`) lists a request's corrections; their 5 a day per request are counted by the form's limiter (`hotel_form:corrections:request:<id>:day`, D-190 §3).
  - **The declarations** join the consent kinds: `accuracy_attestation` (7.4, always granted) and `display_authorisation` (7.5, `granted` holding the Yes or the No), each recorded against the submitted revision's `answers_hash` with the version of its words (core `HOTEL_FORM_ACCURACY_VERSION`, `HOTEL_FORM_DISPLAY_VERSION`, drafts for counsel, HF-G2). The CHECK `hotel_info_request_consents_revision_hash_by_kind` requires a SHA-256 on a declaration and forbids one on the privacy notice; it replaced `hotel_info_request_consents_notice_has_no_revision`, added before the old one was dropped so the table was never without one.
  - **The form's events** join the request's history, with actor kind `hotel_person`: `submitted` (the detail names the revision), `correction_requested` (the correction's id, never its message), `consent_withdrawn` (the kind withdrawn, `display_authorisation` or `all`) and `removal_requested` (a person asked to have their details removed, for a Super Admin to review; recorded once per person, and it is the removal request itself until Slice 14's tool).
  - **What the routes write (D-190 §3).** A section's save writes its row only (no event, no audit: an autosave of a staged draft), under the request's row lock, so saves, a submit and a staff move land one at a time on a request. A submit first compares the section versions its review page read with the rows under the lock (409 `sectionsChanged` when a colleague saved since), then writes the revision, the two declarations, the request's move to `submitted` as the System (`revision`, `submitted_at`, `submitted_by_person_id`, through the requests' conditional write), the `submitted` event and one `guest_token` audit of the request; a repeat of that submit writes nothing. A correction writes its row, its event and a `create` audit of `hotel_info_request_correction`; a withdrawal sets `withdrawn_at` and `withdrawal_source` = `contributor` on the person's live consents of the kind, with its events and an `update` audit of the person; withdrawing every consent also sets `session_ended_at` on every open session of the person (`hotel_info_request_challenges`), in the same transaction, the audit naming them (`endedSessionIds`). From then on the form names that person to no one (contributors, a section's last editor, a conflict's details, who submitted) until a new code records the notice's consent again; staff views are unchanged.
  - **Staff notices (D-190 §4)** are `notifications` rows to staff users (`recipient_type` `user`) about the request (`entity_type` `hotel_info_request`): `system.hotel_form_submitted` and `system.hotel_form_correction` in-app and by email to the active Super Admin and Hotel team, `system.hotel_form_withdrawal` in-app to the Super Admins. Their render data holds only the reference, the hotel's catalogue name or the staff label, and a link to the request's page (`/hotels-admin/requests/<id>`, D-279), cleared once sent; never text a hotel typed. The notice in the app opens that page too, and its words name no hotel (D-250). The keys sit outside the `hotel_form.` family, so the hotel send gate never sees them. Every staff alert (these, the disk check's, the SMS cap's) reads its recipients through one query (`StaffAlertRecipients`, Module A).
  - **The daily digest (Slice 14, D-201)** is a `notifications` row per active Super Admin and Hotel team member and channel (in-app and email), `system.hotel_form_digest`, with no entity: its render data holds only the day's figures and a link to `/hotels-admin/requests`. Its run is a `job_runs` row keyed by the day, so a retried run never sends twice.
  - **Rolling back past this migration.** The previous image never reads the new tables, writes no new consent kind and no new event type, and the form's public routes stay off with the mode. Its request full view does not know the four event types and answers 500 for a request holding one: delete them first (`DELETE FROM hotel_info_request_events WHERE event_type IN ('submitted', 'correction_requested', 'consent_withdrawn', 'removal_requested');`), or leave the form's mode `off`, which writes none. The widened CHECK allows every consent the previous image writes.
  - **Applying it while the previous API serves.** As for the identity step: one statement at a time, each committing on its own, none waiting more than 5 seconds for a lock. The new tables hold no row, so their keys and CHECKs read nothing; each foreign key holds its parent table for an instant; the consents' statements come last. A statement that times out (P3018) stops the deploy with the ones before it in place: run it and the rest of the file by hand when the tables are quiet, in one psql session that starts with `SET lock_timeout = '5s';`, then `prisma migrate resolve --applied 20261201000000_hotel_form_sections`, and deploy again; never `--rolled-back`, whose next deploy would fail on the type and enum values already added. The new CHECK names only `privacy_notice`, never a value the file adds, so the file also runs by hand as one transaction.

---

## 6. Module D — Hotel consultancy

Covers SPEC §3 "Hotel consultancy" (availability enquiry, response, negotiation, site visit, proposal, booking milestone), which §4 modelled only as `hotel_enquiries`. Resolves audit GP-5 (link to a paid agreement) and acceptance test "AMPM records negotiation and site visit without exposing internal notes".

```mermaid
erDiagram
    client_accounts ||--o{ hotel_enquiries : raises
    hotels ||--o{ hotel_enquiries : about
    wedding_projects |o--o{ hotel_enquiries : linked_to
    service_agreements |o--o{ hotel_enquiries : covers
    users |o--o{ hotel_enquiries : assigned_to
    hotel_enquiries ||--o{ hotel_enquiry_events : timeline
    hotel_enquiries ||--o{ site_visits : visits
    hotel_enquiries ||--o{ hotel_proposals : receives
    hotel_proposals ||--o{ hotel_proposal_lines : itemises
    hotel_enquiries ||--o{ booking_milestones : progresses
    approvals |o--o| hotel_proposals : locks

    hotel_enquiries {
        uuid id PK
        uuid account_id FK
        uuid project_id FK "nullable before a project exists"
        uuid hotel_id FK
        uuid requested_by_user_id FK
        uuid assigned_user_id FK
        uuid service_agreement_id FK "nullable (GP-5)"
        string status "enum draft / submitted / awaiting_hotel / response_received / negotiating / visit_scheduled / proposal_received / client_decision / confirmed / closed"
        date date_from
        date date_to
        bool dates_flexible
        int guest_estimate
        int rooms_required
        decimal budget_amount_min "CLIENT, nullable (the client's own estimate)"
        decimal budget_amount_max "CLIENT, nullable"
        string budget_currency "default INR (A-16)"
        text functions_summary "CLIENT"
        string contact_preference
        text notes_client "CLIENT"
        string_array requested_services "CLIENT, hotel_assistance service keys (CP-07 step 3)"
        text notes_internal "RESTRICTED"
        datetime submitted_at
        datetime closed_at
        string outcome "enum booked / declined / no_availability / withdrawn"
    }
    hotel_enquiry_events {
        uuid id PK
        uuid enquiry_id FK
        string event_type "enum submitted / sent_to_hotel / hotel_response / negotiation_note / client_update / status_change / visit / proposal"
        datetime occurred_at
        uuid user_id FK
        text summary
        bool internal_only "true hides the event from the client entirely"
        uuid document_id FK
    }
    site_visits {
        uuid id PK
        uuid enquiry_id FK
        uuid hotel_id FK
        datetime scheduled_at
        string status "enum proposed / confirmed / completed / cancelled"
        text attendees_text
        text outcome_internal "RESTRICTED"
        text client_feedback "CLIENT"
        datetime client_reminded_at "nullable; when the client was reminded of this day (D-265)"
    }
    hotel_proposals {
        uuid id PK
        uuid enquiry_id FK
        uuid hotel_id FK
        int version_number
        string status "enum draft / shared / revision_requested / accepted / declined / superseded"
        date valid_until
        decimal client_total_amount "CLIENT (A-4)"
        decimal internal_total_amount "RESTRICTED, hotel net or commission basis"
        string currency
        uuid document_id FK
        datetime shared_at
        datetime decided_at
        uuid decided_by_user_id FK
        uuid approval_id FK
        uuid supersedes_proposal_id FK
    }
    hotel_proposal_lines {
        uuid id PK
        uuid proposal_id FK
        string item_type "same enumeration as hotel_rate_items"
        text description
        decimal quantity
        decimal unit_amount
        decimal total_amount
        bool client_visible
    }
    booking_milestones {
        uuid id PK
        uuid enquiry_id FK
        uuid project_id FK "nullable"
        string milestone_type "enum hold_placed / contract_sent / contract_signed / advance_paid / rooming_list_due / balance_due / confirmed"
        datetime due_at
        datetime completed_at
        datetime client_reminded_at "nullable; when the client was reminded of this due date (D-265)"
        string status "enum pending / done / overdue / cancelled"
        decimal amount
        string currency
        uuid contract_id FK "the wedding's contract that made this step done (D-324)"
        uuid document_id FK "the signed copy, kept here while the enquiry is on no wedding (D-132)"
    }
```

Notes:

- An enquiry is never a booking (SPEC §7). `status = confirmed` is reached only when a `booking_milestones` row of type `confirmed` is completed and a contract exists.
- **What the client hears of visits and steps (D-265).** Every client login on the account is told when a visit still to come is planned, confirmed, moved to another day or cancelled, and when booking steps are added or done: steps recorded within `stepsTogetherMinutes` of each other make one notice, and the `confirmed` step is told by the booking's own confirmation. A daily job reminds them of a confirmed visit `visitReminderDays` ahead and of a pending step of theirs (contract signed, advance, rooming list, balance) `stepReminderDays` ahead, by India's calendar, once: `client_reminded_at` marks it, and moving the day clears it. The three figures are configuration `consultancy.client_notices`. A step is overdue only once its due day is over in India.
- When a project is created later, `hotel_enquiries.project_id`, `saved_hotels.project_id` and `service_agreements.project_id` are back-filled for the account (GP-27, WHY §3).
- The client sees the enquiry status, `notes_client`, non-internal events, site visit dates and their own feedback, and proposals in `shared` or later status with client amounts only.
- A client's request for several hotels is one enquiry per hotel (W5 slice 5c, D-227). Each can be saved as a `draft` first: a draft is the client's own until they send it (no event, no notice), it never appears in a staff read, and the client may discard it (soft delete). Sending a request again for a hotel with a draft sends that draft rather than opening a second. `requested_services` holds the hotel-assistance services asked for; whether each is included or chargeable is configuration (`consultancy.chargeable_services`), never a fee.
- `budget_amount_min`/`budget_amount_max` are the client's own estimate of what they expect to spend (CLIENT, INR). They are never an AMPM cost, margin or quote, so they are CLIENT (not RESTRICTED-FINANCE) and the separate client/internal columns of A-4 do not apply; both audiences read the one figure.

---

## 7. Module E — Wedding project

Covers SPEC §3 "Wedding project" (project, client contacts, scope, team assignment) and resolves audit GP-12 (several hotels and venues outside the database) and GP-1 (post-closure access window). `project_members` is defined in module A.

```mermaid
erDiagram
    client_accounts ||--o{ wedding_projects : owns
    destinations |o--o{ wedding_projects : located_in
    hotels |o--o{ wedding_projects : primary_hotel
    service_agreements |o--o{ wedding_projects : primary_scope
    users |o--o{ wedding_projects : led_by
    wedding_projects ||--o{ project_hotels : uses
    hotels ||--o{ project_hotels : used_by
    wedding_projects ||--o{ external_venues : uses
    wedding_projects ||--o{ wedding_changes : is_changed_by
    wedding_projects ||--o{ project_members : has

    wedding_projects {
        uuid id PK
        string code UK "AMPM-YYYY-NNN, generated"
        uuid account_id FK
        string name
        string status "enum setup / planning / approvals / pre_production / ready / live / closure / closed / on_hold"
        date date_from
        date date_to
        bool dates_tentative "SPEC section 5, tentative allowed early"
        uuid destination_id FK
        uuid primary_hotel_id FK "convenience pointer only (A-18)"
        int guest_estimate
        bool guest_estimate_confirmed
        string timezone "default Asia/Kolkata (A-16)"
        string currency
        uuid primary_service_agreement_id FK
        uuid project_lead_user_id FK
        bool is_demo "A-28"
        string on_hold_reason "internal: the team's reason"
        string on_hold_client_message "what the family reads, optional"
        string status_before_hold "enum: the status a resume goes back to"
        datetime closed_at
        datetime archived_at "A-24, set on AMPM approval (Q23)"
        uuid archived_by FK "nullable; the approving user (Q23)"
        datetime client_access_until "closed_at plus three months (Q23)"
        text internal_notes "RESTRICTED"
    }
    project_hotels {
        uuid id PK
        uuid project_id FK
        uuid hotel_id FK
        string hotel_role "enum primary / overflow / venue_only (A-18)"
        text notes
    }
    external_venues {
        uuid id PK
        uuid project_id FK
        string name
        text address
        string contact_name "RESTRICTED"
        string contact_phone "RESTRICTED"
        int capacity
        text notes
    }
    wedding_changes {
        uuid id PK
        uuid project_id FK
        string kind "enum wedding_dates / main_hotel / function_date / function_venue / budget_line / budget_total / client_request"
        uuid function_id FK "set exactly for a function's day or place; one of the same wedding's"
        uuid budget_line_id FK "set exactly for a line, and for a request that costs something"
        uuid client_request_id FK "set exactly for a change the family asked for"
        json facts_json "how it stood before and how it stands now"
        uuid changed_by_user_id FK "whoever made it: the one of the family who said yes, for an amount"
        datetime given_out_at "when its tasks were given out"
        datetime withdrawn_at "put back, or taken into a later one, before anybody looked"
        datetime agreed_at "when the family agreed to the amount that came of their request"
    }
```

Notes:

- The project is the parent of every wedding record (SPEC §15). Creating it requires only name, account, a tentative date range (SPEC §5) and the project lead (field matrix); everything else is captured when relevant. The account, the code and the currency are fixed from then on.
- `code` is `AMPM`, the year the wedding was created (UTC) and the next number of the sequence `wedding_project_code_seq`, three digits at least. The sequence never resets, so moving the wedding's date never changes its code (D-304).
- Creating a wedding links the account's saved hotels, hotel enquiries (with their booking milestones) and service agreements that belong to no wedding yet, or only those staff leave ticked (GP-27). A client's unsent enquiry draft and a cancelled agreement are left alone. What comes in later takes the client's one unfinished wedding by itself, or none when they have two; staff who may edit the wedding add the rest, all or none, from its page (D-347). The lead joins `project_members` as `project_lead`; a creator whose role reaches only their own weddings joins as `staff`. When the lead changes, the earlier lead stays on the team as `staff`.
- `project_id` is a real foreign key on `project_members`, `service_agreements`, `saved_hotels`, `hotel_enquiries`, `booking_milestones` and `payments` since D-304, added without checking the rows already there (`NOT VALID`); `20270131000000_validate_wedding_keys` checked them (D-347). The other tables that carry a `project_id` gain theirs in the slice that first writes it.
- `status` is the project-level status; it does not replace function, task or readiness statuses (SPEC §7). Moving to `closed` requires the closure checklist (module O) to be complete and the final account (module G) approved.
- **Where a wedding happens (22 December 2026, D-311, TW-33):** `project_hotels` holds one row for each hotel of a wedding, reused when a hotel is taken off (`deleted_at`) and put back. At most one live row is `primary`, kept by a partial unique index; another hotel made `primary` leaves the earlier one as `overflow`. `wedding_projects.primary_hotel_id` follows in the same transaction and is not edited by itself, and a wedding with no place takes its main hotel's. `external_venues` holds the venues that are in no catalogue hotel. The `notes` of both are INTERNAL. A client whose reach includes `project_hotels` opens the active hotels on their open weddings, whatever the hotel's role, with or without a plan.
- **Large changes (3f, D-327).** Other days or another main hotel for the wedding, another day or place for a function, an agreed amount that moved beyond the limits, and a yes to a family's own costly change each write a row here in the transaction that makes the change. A job then gives out the tasks: one for each person whose work it touches, with a step for each record, and always one for whoever runs the wedding unless they made it. The change is open while one of its tasks is. A first place or a first amount is a decision and not a change. A second change of the same thing before anybody began to look takes the first one's place, and one that is put back leaves nothing to do. An hourly run gives out what no job got to, and a closed wedding asks nobody. This replaces the `is_material` flag and `impact_flags_json` of A-25: which records a change reaches is worked out when its tasks are made. The limits are the setting `weddings.large_changes` (R18).
- `client_access_until` is set at closure to `closed_at` plus the configured window (A-23). After it passes, client members are set to `removed` by a retention job; the records remain.

---

## 8. Module F — Functions, programme and run-of-show

Covers SPEC §3 "Functions" (function, schedule, checklist, venue, run-of-show). The readiness checklist uses the generic checklist tables in module O. Resolves audit AM-2 (venue typing) and AM-3 (status versus readiness).

```mermaid
erDiagram
    wedding_projects ||--o{ functions : has
    function_types ||--o{ functions : typed_as
    hotel_venues |o--o{ functions : held_at
    external_venues |o--o{ functions : held_at
    functions ||--o{ function_programme_items : programme
    functions ||--o{ run_of_show_items : cue_sheet
    functions ||--o{ run_of_show_versions : sent_to_the_crew
    function_programme_items |o--o{ run_of_show_items : taken_from
    vendor_assignments |o--o{ run_of_show_items : executed_by
    functions ||--o| checklists : readiness

    function_types {
        uuid id PK
        string type_key UK "mehendi, haldi, sangeet, ceremony, reception, brunch, other"
        string name
        int sort_order
        bool is_active
    }
    functions {
        uuid id PK
        uuid project_id FK
        uuid function_type_id FK
        string name "CLIENT"
        date function_date
        time start_time
        time end_time
        string venue_kind "enum hotel_venue / external_venue / tbd (AM-2)"
        uuid hotel_venue_id FK "nullable"
        uuid external_venue_id FK "nullable"
        int guest_estimate
        string theme "CLIENT"
        string dress_code "CLIENT"
        string status "enum planned / confirmed / cancelled (A-26)"
        datetime cancelled_at "nullable; set with cancelled and with no other status (D-313)"
        string readiness_status "enum not_started / in_progress / blocked / ready / live / completed, derived from checklist (A-26)"
        datetime went_live_at "nullable; exactly while live or completed (D-419)"
        datetime ended_at "nullable; exactly while completed (D-419)"
        text readiness_exception_note "documented authorised exception (SPEC section 7)"
        uuid readiness_exception_by FK
        text logistics_notes "INTERNAL, how the function is run (D-313)"
        text internal_notes "RESTRICTED"
    }
    function_programme_items {
        uuid id PK
        uuid function_id FK
        time start_time
        time end_time
        string title "CLIENT"
        text description "CLIENT"
        bool client_visible "default true, the guest-facing programme"
    }
    run_of_show_items {
        uuid id PK
        uuid project_id FK
        uuid function_id FK
        int sequence "two at the same minute"
        datetime planned_start
        datetime planned_end
        string cue "what happens"
        text notes
        uuid owner_user_id FK "nullable, who calls it"
        string owner_name "or somebody who is not AMPM's"
        uuid vendor_assignment_id FK "nullable"
        uuid programme_item_id FK "nullable, the line it was taken from"
        string status "enum pending / in_progress / done / skipped"
        datetime actual_start
        datetime actual_end
        text skip_reason
        int version
    }
    run_of_show_versions {
        uuid id PK
        uuid project_id FK
        uuid function_id FK
        int version "unique within the function"
        json cues "as they were sent, never changed"
        uuid sent_by FK
        datetime sent_at
    }
```

Notes:

- **Times (22 December 2026, D-313).** `start_time` and `end_time` are times on the clock where the wedding is, with no zone. A function belongs to one day, `function_date`, and may run past midnight: an end earlier than the start is the next morning's, up to 16 hours after it. A programme is read in the order it happens, so a line at 00:15 comes after one at 23:30 (`intoFunction` in `packages/core`).
- **Its day.** While the wedding's dates are tentative a function may be on any day. Once they are settled it must be on one of the wedding's days, and the wedding's dates cannot be changed or settled in a way that leaves out a function that is not cancelled.
- **Its place.** A hotel venue must be in one of the wedding's hotels (`project_hotels`), an external venue on the wedding's own list, and neither is required (`tbd`). A hotel or a venue is not taken off the wedding while a function that is not cancelled is held there.
- **Cancelling (AC-07.4)** is final. The row, its programme and `cancelled_at` stay, the family still sees it as cancelled, and nothing about it changes again. A function added by mistake is taken off (`deleted_at`) only while it is `planned`.
- **The family** reads every function without `logistics_notes`, `internal_notes` and the readiness, and only the programme lines with `client_visible`. Sharing a line is a right of its own (permission-matrix §5.6 "S"), so a line written by a Hospitality Lead starts as the team's own.
- `function_types` come with their migration, not the seed, so every database has the seven. A retired type stays on the functions that have it.
- The two `readiness_exception_*` columns come with the readiness checklist.
- Two schedules exist on purpose: `function_programme_items` is the shared programme the client and guests may see; `run_of_show_items` is the internal cue sheet with owners, vendors and actual times (SPEC §2.3 "shared schedules" versus §2.4 "run-of-show"). A cue may be taken from a line of the programme, once; after that each has its own words and times.
- **The run of show (D-407).** The order is the clock's; `sequence` only settles two at the same minute. Whoever calls a cue is one of AMPM's who reads the sheet (`owner_user_id`) or a name (`owner_name`), never both. Sending the sheet writes the next `run_of_show_versions` row, which is never changed: Creative and the RSVP team read that until the function begins, and what is new since is worked out from it (`cueChanges` in `packages/core`). No cue moves by itself when a function's day or time changes: a large change lists them (D-327).
- `readiness_status` is recalculated whenever a `checklist_items` row changes: `ready` when every required item is `done` or `exception`; `blocked` when any item is flagged blocked by its owner; `live` and `completed` are set on the day by whoever runs the wedding, `live` by Hospitality as well. **Built in phase 4 slice 5a (D-419):** migration `20270228000000_function_moves` (expand only) keeps when a function really began (`went_live_at`) and when it ended (`ended_at`), each there exactly while the status says so; only a confirmed function goes live, and one that is live or over is taken back before it is cancelled (checks in the migration). Its checks change nothing about it from then on.
- Budget lines, vendor assignments, menus, design items, tasks, incidents and production items all reference `functions.id` optionally, so a function's workspace is a filtered view of those tables.

---

## 9. Module G — Budget and finance

Covers SPEC §3 "Budget/finance" (budget category, line, quote, contract, invoice, payment, cost entry) and "Closure" final account. Resolves audit GP-17 (client versus internal invoices), GP-18 (GST), GP-19 (reference tables) and implements A-4. `payments` is defined in module B; `vendor_quotes` in module H.

```mermaid
erDiagram
    wedding_projects ||--o{ budget_lines : budgets
    budget_categories ||--o{ budget_lines : classifies
    functions |o--o{ budget_lines : for_function
    vendor_assignments |o--o{ budget_lines : commits
    hotel_proposals |o--o| budget_lines : makes
    approvals |o--o{ budget_lines : locks
    budget_lines ||--o{ budget_line_versions : asked_about_as
    approvals |o--o| budget_line_versions : decides
    budget_lines ||--o{ cost_entries : actuals
    wedding_projects ||--o{ contracts : contracts
    contracts |o--o{ budget_lines : pays_for
    hotel_enquiries |o--o{ contracts : is_about
    contracts |o--o{ booking_milestones : completes
    wedding_projects ||--o{ invoices : bills
    hotels |o--o{ invoices : asks_for
    invoices ||--o{ payments : settled_by
    payment_milestones |o--o{ invoices : invoiced_as
    invoices |o--o| cost_entries : costs
    wedding_projects ||--o| project_final_accounts : closes_with

    budget_categories {
        uuid id PK
        string category_key UK
        string name
        int sort_order
        bool is_active
    }
    budget_lines {
        uuid id PK
        uuid project_id FK
        uuid function_id FK "nullable"
        uuid category_id FK
        string title "CLIENT"
        text description "CLIENT"
        decimal estimate_amount "CLIENT, planning estimate"
        decimal approved_amount "CLIENT, locked by the family's approval; only Finance corrects it"
        decimal actual_amount "CLIENT, amount billed to the client"
        decimal reviewed_amount "INTERNAL; the agreed amount the team last planned around (D-327)"
        decimal internal_cost_estimate "RESTRICTED (A-4)"
        string status "enum draft / proposed / approved / committed / invoiced / paid / closed"
        uuid vendor_assignment_id FK "nullable; the vendor whose price the family agreed to for it (D-332)"
        uuid hotel_proposal_id FK "nullable, unique; the accepted proposal the line was made from (D-323)"
        uuid contract_id FK "nullable; the contract with a hotel or a vendor that pays for it (D-324)"
        string side "enum hotel / vendor, nullable: who AMPM buys it from (D-322)"
        uuid approval_id FK "nullable, unique; the approval whose yes set approved_amount"
        bool client_visible
        text internal_notes "RESTRICTED"
    }
    budget_line_versions {
        uuid id PK
        uuid budget_line_id FK
        int version_number "from 1, one for each time the family was asked"
        string title "CLIENT, as it was asked"
        text description "CLIENT, as it was asked"
        decimal amount "CLIENT, the amount they were asked to approve"
        uuid approval_id FK "nullable, unique; set as the version is written"
    }
    cost_entries {
        uuid id PK
        uuid project_id FK
        uuid budget_line_id FK
        uuid vendor_assignment_id FK "nullable"
        text description "RESTRICTED table"
        decimal amount "above zero, in the wedding's currency"
        date incurred_at
        uuid invoice_id FK "nullable, unique while it stands; the hotel's or vendor's invoice it follows (D-325)"
    }
    contracts {
        uuid id PK
        uuid project_id FK
        string party_type "enum client / vendor / hotel"
        uuid hotel_id FK "a hotel contract's hotel, null on any other (D-324)"
        string vendor_name "a vendor contract's vendor as the paper names it, null on any other (D-324)"
        uuid vendor_assignment_id FK "the vendor of this wedding it is with; null for a hotel, and for one named by hand (D-335)"
        uuid hotel_enquiry_id FK "nullable; the enquiry with that hotel, whose contract_signed step it completes"
        string title
        decimal amount "what the client pays AMPM, or what AMPM pays a hotel or a vendor (A-4)"
        date start_date "nullable"
        date end_date "nullable"
        string status "enum draft / sent / signed / active / completed / terminated"
        date signed_at "the day the last of the two sides signed"
        uuid document_id FK "the paper; needed before it is signed"
        text end_reason "RESTRICTED; why it was ended"
        bool client_visible "true for client contracts, false for vendor and hotel contracts (A-4)"
        text internal_notes "RESTRICTED"
    }
    invoices {
        uuid id PK
        uuid project_id FK
        string direction "enum issued_to_client / received_from_vendor / received_from_hotel (GP-17)"
        uuid payment_milestone_id FK "what AMPM asks the client for, null on any other (D-325)"
        uuid hotel_id FK "a hotel's invoice, null on any other (D-325)"
        string vendor_name "a vendor's invoice, null on any other (D-325)"
        uuid vendor_assignment_id FK "the vendor of this wedding it is from; null for a hotel, and for one named by hand (D-335)"
        string invoice_number "from AMPM's accounts software, or the supplier's own"
        date issue_date
        date due_date
        decimal total_amount "above zero, tax included, in the wedding's currency"
        string status "enum draft / issued / partially_paid / paid / cancelled (late is worked out, D-325)"
        datetime sent_at "when it went to the family; null on a received one"
        uuid document_id FK "its PDF; needed before it goes to the family"
        text cancel_reason "RESTRICTED"
        text internal_notes "RESTRICTED"
    }
    project_final_accounts {
        uuid id PK
        uuid project_id FK "one per wedding"
        string status "enum draft / reconciled / approved"
        decimal total_client_billed "as it was prepared; null while it is a draft, as the next four"
        decimal total_client_paid
        decimal total_hotel_cost "RESTRICTED"
        decimal total_vendor_cost "RESTRICTED"
        decimal total_other_cost "RESTRICTED; the lines on neither side"
        uuid reconciled_by FK "who prepared it"
        datetime reconciled_at
        uuid approved_by FK
        datetime approved_at
        uuid returned_by FK "who sent it back; gone once it is prepared again"
        datetime returned_at
        text return_reason "RESTRICTED"
        int version
    }
```

Notes:

- **Three client-facing amounts, two internal.** The client sees `estimate_amount`, `approved_amount` and `actual_amount` of lines flagged `client_visible`. Internal cost columns are never serialised to a client session; the API uses separate response models per audience rather than filtering one model (SPEC §4 security note).
- **Invoices are split by direction**, not by dual amount columns. An invoice issued to the client is a client document; invoices received from vendors and hotels are internal cost evidence. This closes the leak path noted in audit GP-17.
- **GST.** AMPM makes its invoices in its accounts software (Q16), and the platform keeps the number, the days, the total and the PDF. So there are no tax, GSTIN or HSN/SAC columns and no `invoice_lines` table (D-325): they come only if AMPM ever issues invoices from here.
- **Variance** (SPEC §9) is computed as `actual_amount - approved_amount` for the client view, and what the line's `cost_entries` come to less `internal_cost_estimate` for the internal view; it is a report, not a column.
- **What a wedding came to (6b, D-426).** `project_final_accounts` is one row per wedding, made the first time somebody prepares its account, which is while the wedding is in `closure`. Nothing in it is typed: what was billed and paid comes from the client's invoices and payments, what was spent from the `cost_entries` of the budget's lines, by the line's `side`. The row keeps those five totals as they stood when it was prepared; what is left, and its percentage, is worked out and never stored. A later invoice, payment or cost makes the figures of today differ from the kept ones, and the account has to be prepared and approved again before the wedding can be closed. It cannot be prepared or approved while a milestone has no invoice and was not let go, or while a supplier's bill stands on no budget line, because a figure would be wrong; and a budget line that carries a cost is not taken off (D-434). CHECKs hold the totals and the preparer to every status but `draft`, the approver to `approved`, and a returner with a reason to `draft`.
- **The closing statement (6b, D-426).** A PDF of the client's invoices and payments and nothing else, owned by the wedding, of type `closing_statement`. The family can open it once the account is approved, for as long as they were asked for what was approved (D-434): another invoice takes it away until the account is approved again, a later cost of AMPM's does not; the team can look at it as soon as the account is prepared.
- **Built as (3a, D-322).** `budget_categories`, `budget_lines` and `budget_line_versions`. Categories are one flat list, planted by the migration with the names on the budget boards, and kept by Finance and the Super Admin; one in use is retired, never deleted. A line's amounts are in the wedding's one currency (`wedding_projects.currency`), so it carries none of its own, and a wedding holds 500 lines at most, because its budget is read whole. `side` says who AMPM buys a line from, which is what makes it a "hotel line" or a "vendor line" for permission-matrix §5.7; a line on neither is worked on only by those who reach every line. The other columns come with what fills them: `contract_id` with contracts (3c), `vendor_assignment_id` with module H.
- **What a family reads of its budget (3e, D-326).** The lines the team shared, with their planned and approved amounts. What was spent is never among them, so `budget_lines` has no `actual_amount` for a client to read: an actual figure would be AMPM's cost. The setting `budget.family_view` can keep the planned amounts back too; the server then sends none, on the page, on a line, and in the statement (R7).
- **What a change is measured against (3f, D-327).** `reviewed_amount` is the agreed amount the team last planned around. A new agreed amount that moves it by the line's limit, or all the lines together by the budget's, is a large change; several small ones count once they add up. When one is noted, `reviewed_amount` follows. No family route reads it.
- **The budget statement (3e, D-326).** A PDF the API makes from that same view, with the milestones and what was paid. It is a document of type `budget_statement` owned by the wedding, a new version whenever it reads differently from the last, opened through a signed link like any other file. Nobody can upload one.
- **What the family approves of a budget (3a, D-322).** Asking about a line writes its title, description and planned amount as a version, shares the line, and opens an approval whose record is that version. Their yes copies the amount to `approved_amount` in the same transaction, and `approval_id` names that approval. While they decide, what they were asked about cannot be changed; what AMPM pays, who it buys from and its notes can. An amount they agreed to stands, with its approval, until they agree to another: a no, or a question taken back, leaves it as it was. Only Finance changes it without asking (AC-36.2), with a reason, in an audit event marked `override`. CHECKs hold an approved amount to its approval, a line that is asked about to an amount, and both to being shared. When the planned and the approved amount were the same, Finance's correction moves both, so the line does not read as waiting to be asked about again (D-323).
- **A line from an accepted hotel proposal (3b, D-323).** `hotel_proposal_id` takes the place of the `hotel_enquiry_id` first drafted here: a line is made from one proposal, whose enquiry it leads to, and each proposal makes one line at most. The family agreed to the price when they accepted, so the line starts shared and `approved` at `client_total_amount`, with AMPM's cost from `internal_total_amount`, and rests on that proposal in place of an approval; `approval_id` joins it once the family is asked about another amount. The CHECK allows either. A line's history is its versions with their approvals, and Finance's corrections, which are read from the audit log and are never sent to the family.
- **Contracts (3c, D-324).** One table and two response models, because the audiences differ: what the client pays AMPM is a client's figure, and what AMPM pays a hotel or a vendor never is. A contract is always a wedding's and names its other side by its kind: the client is the wedding's own, a hotel is one of the wedding's hotels, and a vendor is one of the wedding's (D-335) or a name. CHECKs hold that naming, the days in order, a signed contract to its paper and its day, and an ended one to its reason. The amount is in the wedding's currency. `client_visible` comes with the family's papers (5d).
- **What signing one does (3c, D-324).** A contract with a hotel or a vendor pays for lines of the budget bought from that kind of side, each line on one contract at a time. It can be signed only with its paper attached, on a day that has come, and once the family has approved every line it pays for; those lines become `committed` in the same transaction, and their planned amounts stand from then on. Its terms are settled too: only its lines, its notes and a newer version of its paper still change. Ending it says why, and gives the lines back as `approved`. A finished or ended contract takes no change at all.
- **A hotel's contract and its enquiry (3c, D-324).** Signing one completes the `contract_signed` step of the wedding's open enquiry with that hotel, adding the step where there was none, and writes `booking_milestones.contract_id`; nothing else writes that column. Ending it takes the step back, unless another signed contract or the enquiry's own signed copy stands behind it. An enquiry on no wedding keeps the signed copy itself, in `document_id`, as before (D-132). The key on `contract_id` is NOT VALID, so adding it reads none of the rows phase 1 already has; a later migration validates it.
- **Cost entries (3c, D-324).** Each cost as it came in, on the line it was for: what for, how much, above zero, and on which day, which cannot be ahead. What was spent on a line is their sum, worked out as it is read, so `internal_cost_actual` is not a column. At most 200 on a line. One that came with an invoice is written by that invoice, through `invoice_id`, and is changed and removed with it, never alone (D-325).
- **Invoices (3d, D-325).** One table and two response models again. AMPM's own invoice is for one payment milestone and is a draft until it goes to the family, which needs its PDF; a hotel's or a vendor's is there to be paid from the day it is written down. CHECKs hold who each one names, its days in order, its paper once sent and its reason once cancelled. Partial unique indexes let a milestone have one standing invoice, let AMPM use a number once, and let a wedding take a supplier's invoice once; a cancelled one leaves its place and its number. Late is worked out from the due day in India, so no job writes it and no `overdue` is stored.
- **A supplier's invoice and the budget (3d, D-325).** One written down for a budget line puts its cost there, as a cost entry that follows it: the amount and the day change with it, and cancelling it takes the cost off. Paying it moves no budget line: `budget_lines.status` stays `committed`, and whether its `invoiced` and `paid` steps are wanted at all is still open.

---

## 10. Module H — Vendors, artists and production

Covers SPEC §3 "Vendors" and the artist, technical rider and production item records of "Food/entertainment/production". Resolves audit GP-21 (vendor availability) and the vendor decision field of SPEC §5. Vendor portfolios are `media_assets` with `owner_type = vendor` (module N).

```mermaid
erDiagram
    vendor_categories ||--o{ vendors : primary_category
    vendors ||--o{ vendor_category_links : also_offers
    vendor_categories ||--o{ vendor_category_links : listed_under
    vendors ||--o{ vendor_availability : availability
    vendors ||--o{ vendor_assignments : assigned_as
    wedding_projects ||--o{ vendor_assignments : engages
    functions |o--o{ vendor_assignments : for_function
    vendor_assignments ||--o{ vendor_proposals : proposes
    vendor_assignments ||--o{ vendor_quotes : priced_by
    vendor_assignments ||--o{ vendor_deliverables : delivers
    vendor_assignments ||--o{ artist_bookings : performs
    functions ||--o{ artist_bookings : at
    functions ||--o{ production_items : requires
    vendor_assignments |o--o{ production_items : supplies
    contracts |o--o| vendor_assignments : contracted_by
    approvals |o--o| vendor_proposals : locks
    vendors ||--o{ media_assets : portfolio

    vendor_categories {
        uuid id PK
        string category_key UK "decor, photography, videography, sound_light, artists, catering, tents_props, sfx, transport, other"
        string name
        int sort_order "where it stands in the lists"
        bool is_active
    }
    vendors {
        uuid id PK
        string name "CLIENT when presented"
        uuid primary_category_id FK
        text description_client "CLIENT"
        string contact_name "RESTRICTED"
        string phone "RESTRICTED"
        string email "RESTRICTED"
        string website
        string instagram_handle
        string base_city
        string service_area
        string status "enum prospective / active / preferred / inactive / blacklisted"
        int internal_rating "RESTRICTED"
        text internal_notes "RESTRICTED"
        string gstin
        uuid bank_details_document_id FK "RESTRICTED"
        datetime onboarded_at
        bool is_demo "INTERNAL; an invented one of the demo's sample wedding (D-333)"
    }
    vendor_category_links {
        uuid id PK
        uuid vendor_id FK
        uuid category_id FK
    }
    vendor_availability {
        uuid id PK
        uuid vendor_id FK
        date date_from
        date date_to
        string status "enum available / tentative / booked / unavailable (GP-21)"
        datetime verified_at
        uuid verified_by FK
        string source
        text note
    }
    vendor_assignments {
        uuid id PK
        uuid project_id FK
        uuid function_id FK "nullable"
        uuid vendor_id FK
        uuid category_id FK
        text scope_text "CLIENT"
        string status "enum option / shortlisted / selected / contracted / delivering / completed / cancelled / declined"
        string client_decision "enum none / interested / shortlisted / selected / declined (SPEC section 5)"
        datetime client_decision_at
        uuid client_decision_by FK "whose answer it is"
        text client_decision_comment "CLIENT: their words, or how the answer came"
        uuid client_decision_recorded_by FK "who at AMPM wrote it down; null when they answered themselves (P-9)"
        uuid client_decision_evidence_document_id FK "INTERNAL"
        datetime presented_at "CLIENT sees the option from here"
        uuid presented_by FK
        text cancel_reason "INTERNAL"
        bool is_pick "CLIENT once presented; the one AMPM would choose, one at most for the same work"
        datetime reminded_at "INTERNAL; when AMPM last brought it up with the family (D-333)"
        datetime completion_confirmed_at "INTERNAL; when somebody said the vendor is done, for closure"
        uuid completion_confirmed_by FK "INTERNAL"
        bool share_contact "true only where AMPM shows this family whom to ring (Q4, D-335)"
        text internal_notes "RESTRICTED"
    }
    vendor_quotes {
        uuid id PK
        uuid project_id FK
        uuid vendor_assignment_id FK "of the same wedding; the vendor is that option's"
        int version_number "from 1 for each option"
        decimal amount "RESTRICTED table, raw quote to AMPM"
        date received_on
        date valid_until
        uuid document_id FK "what the vendor sent"
        text internal_notes "RESTRICTED"
    }
    vendor_proposals {
        uuid id PK
        uuid project_id FK
        uuid vendor_assignment_id FK
        int version_number "from 1 for each option"
        string title "CLIENT"
        text description "CLIENT"
        text inclusions "CLIENT, one entry for each thing in the price"
        decimal client_amount "CLIENT (A-4)"
        decimal internal_cost "RESTRICTED (A-4)"
        uuid quote_id FK "RESTRICTED; the quote it was built on, of the same option"
        date valid_until "CLIENT"
        string status "enum draft / shared / revision_requested / accepted / declined / superseded / withdrawn"
        uuid document_id FK "CLIENT, optional"
        uuid budget_line_id FK "the line its price is for, set when it is shared"
        datetime shared_at
        uuid shared_by FK
        uuid approval_id FK "unique; the question it is to the family"
        datetime decided_at
        uuid decided_by FK "whose answer it was"
    }
    vendor_deliverables {
        uuid id PK
        uuid project_id FK
        uuid vendor_assignment_id FK "of the same wedding"
        uuid function_id FK "nullable, of the same wedding"
        string title
        date due_date "nullable; may be a day that has gone"
        time due_time "nullable, and only with a day"
        string status "enum pending / in_progress / delivered / accepted / rejected"
        text notes
        datetime delivered_at
        uuid delivered_by FK "who saw it come"
        datetime accepted_at
        uuid accepted_by FK
        text to_put_right "only while it is sent back"
    }
    artist_bookings {
        uuid id PK
        uuid project_id FK
        uuid function_id FK "of the same wedding"
        uuid vendor_assignment_id FK "nullable; the vendor of the wedding that brings it"
        string performance
        string artist_name "nullable, while nobody is found"
        datetime starts_at "nullable"
        datetime ends_at "nullable, after starts_at"
        string status "enum enquiry / held / confirmed / performed / cancelled"
        text hospitality "nullable"
        text travel "nullable"
        decimal fee_internal "RESTRICTED; nullable"
        int version
    }
    production_items {
        uuid id PK
        uuid project_id FK
        uuid function_id FK "of the same wedding"
        uuid vendor_assignment_id FK "nullable"
        string category "enum sound / lighting / stage / led / tent / props / sfx / power / other"
        string description
        int quantity
        string status "enum planned / ordered / delivered / installed / tested / struck"
        uuid owner_user_id FK "nullable"
        uuid checklist_item_id FK "nullable, the check of its function it stands behind"
        datetime ready_by "nullable"
        text notes "nullable"
        int version
    }
```

Notes:

- **Options to the client.** Presenting a vendor creates a `vendor_assignments` row with `status = option` and `presented_at` set. Five to ten options per category is a guideline, not a constraint (SPEC §12): nothing in the schema limits the count.
- **Quotes versus proposals.** `vendor_quotes` are what vendors send AMPM and are internal. `vendor_proposals` are what AMPM shows the client, versioned, with a client amount and an internal cost (A-4). A proposal's `approval_id` points at the approval that locked that exact version.
- **Quotes and proposals as built (4d, D-332).** Both belong to an option of the wedding, and are numbered for it. A quote has no status: the latest counts, and one is past its last day when the calendar says so. Once a price built on it was shared, a quote stays as it is. An option has at most one proposal of each kind at a time: one being written, one the family is deciding on, one they agreed to; the database holds that. A proposal that is no draft was shared by somebody, for a line of the budget, with an approval of its own. Proposals of several vendors may wait on the same line. The yes makes the version `accepted`, the option `selected` and the line `approved` at the client amount, in one transaction, and ends the question about the others (`superseded`). There is no `supersedes_proposal_id`: the numbers say it, and `currency` is the wedding's.
- **The family's own pages (4e, D-333).** A family has one conversation about each vendor it was sent: `comments` with `entity_type = vendor_assignment` and `is_internal = false`, whatever the versions of its price. One that asks waits for a reply until somebody at AMPM writes after it; that is read from the last comment, and kept nowhere. `reminded_at` is set on every option the family has still to choose, all at once, never on the day one was presented and once a day at most; the database refuses it on one that was not presented. "None of these" turns down every option it names, or none. The vendors of the demo's sample wedding are rows of their own with `is_demo`, written with it every night: no list, search or report of AMPM's vendors has them, and their names may repeat a real one.
- **Completion (4f, D-335).** `vendor_assignments.completion_confirmed_at` is set, with who, when the Project Manager says a vendor is done: everything it was to bring is `accepted`, and a contract with it is signed. The status becomes `completed` in the same change, and there is no way back. The closure checklist item "vendor completion" reads it (module O).
- **What a vendor brings (4f, D-335).** `vendor_deliverables`, for a vendor the family chose, at most 100 on one. Its day and time are kept as a task's are, in India's time, and a late one is worked out and never stored. Going back a step takes away the day and the name that step wrote. CHECKs hold a time to its day, what came and what was accepted to its when and who, and what was sent back to its reason. The first one under way moves the vendor to `delivering` once its contract is signed.
- **Papers with a vendor (4f, D-335).** `contracts` and `invoices` say which vendor of the wedding they are with, in `vendor_assignment_id`, a key on the pair with `project_id`; so one vendor can have several contracts, and `vendor_assignments` has no `contract_id`. `vendor_name` keeps the name as it was when the paper was written. Signing one moves the vendor to `contracted`, and ending the last signed one moves it back to `selected`. A vendor with a signed contract can't be taken off the wedding; its contracts not signed yet are ended with it.
- **Built as (4a, D-328).** `vendor_categories`, `vendors`, `vendor_category_links` and `vendor_availability`. The ten categories are planted by the migration, in one flat list with an order and no parent; one in use is retired, never deleted, and keeps its vendors. A vendor is one of its name in its city, whatever the capitals. `onboarded_at` is the system's: the first time a vendor turns active or preferred. No column holds an account number: where a vendor is paid is a document (`bank_details`, owned by the vendor), each new paper the next version of it, and each opening of it is audited as a restricted read. A change to a contact, a rating or a note leaves the audit the names of the fields and none of the words.
- **Pictures of a vendor's work (4b, D-329).** `media_assets` with `owner_type = vendor`, under the rule for every picture (GP-20): a family sees one that is scanned, set to clients and cleared for use. `visibility = public` is refused for a vendor. The first one added stands for the vendor on the list.
- **Options (4c, D-330).** `vendor_assignments` as built, to which 4f added `completion_confirmed_*` and `share_contact`. An option is for one function of its own wedding, or for all of it, and a vendor is offered once at a time for the same work. The database holds the rules a screen could forget: what is sent says what the vendor would do, an answer has its day and its person, one written down by AMPM shows how it came, a vendor goes ahead only on the family's yes, and one taken off has its reason. The warnings about a vendor's days are worked out at each read and never stored.
- **Who performs, and what a stage needs (phase 4, D-405).** `artist_bookings` and `production_items`, each for one function. An act may be the family's own or still without anybody; held, booked or done, it says who. Its currency is the wedding's, and `fee_internal` has routes of its own. Its rider, songs and tracks are `documents` it owns (`owner_type = artist_booking`, `document_type = rider` or `other`), always the team's own. A thing linked to a check of its function ticks it once everything linked there is tested (`checklist_items.done_with_item_id`), and opens it again once one of them no longer is; a check marked by hand is never opened from here.
- **Availability (4a, D-328, GP-21).** What a vendor said of a run of days, with who heard it and when, which the system keeps. New days or a new answer count as heard now, and so does "still so"; a note alone does not. It is old after `configurations.vendors.availability.maxAgeDays` (30). Asked about some days, a vendor answers with the worst it said of any of them, and is free only if it said so of every one; otherwise it has still to be asked.
- **Whom a family may ring (4f, D-335).** Vendor contact details are restricted because clients deal with vendors through AMPM (BIZ §2.C "vendor negotiations ... must not be visible to clients"). `vendor_assignments.share_contact` shows one to the family of one wedding, once it chose that vendor and there is a phone or an email to show. The family reads the contact as it is now, on that vendor's page alone. It ends when AMPM takes it back, or the vendor comes off the wedding.

---

## 11. Module I — Creative, approvals and client requests

Covers SPEC §3 "Creative/approvals" (design brief, version, comment, approval, change request). Resolves audit GP-14 (change requests), GP-15 (questions), AM-7 (multiple approvers) and implements A-20, A-21, A-25.

```mermaid
erDiagram
    wedding_projects ||--o{ design_items : designs
    functions |o--o{ design_items : for_function
    design_items ||--o{ design_versions : versions
    design_versions ||--o{ media_assets : files
    design_versions ||--o{ comments : discussed_in
    wedding_projects ||--o{ client_requests : receives
    client_requests ||--o{ comments : discussed_in
    wedding_projects ||--o{ approvals : decides
    approvals ||--o{ approval_decisions : decided_by
    users ||--o{ approval_decisions : decides
    approvals |o--o| design_versions : locks

    design_items {
        uuid id PK
        uuid project_id FK
        uuid function_id FK "nullable"
        string category "enum concept / moodboard / render / invitation / save_the_date / stationery / signage / other"
        string title "CLIENT"
        text brief_text "design brief"
        string status "enum briefing / in_progress / review / approved / archived"
        uuid owner_user_id FK
        bool client_visible
    }
    design_versions {
        uuid id PK
        uuid design_item_id FK
        int version_number
        text summary "CLIENT"
        string status "enum draft / shared / revision_requested / approved / rejected / superseded / withdrawn (withdrawn added by D-336)"
        datetime shared_at
        uuid shared_by FK "set exactly with shared_at"
        uuid approval_id FK "one approval for each version"
        datetime decided_at
        uuid decided_by FK "whose answer settled it, whoever wrote it down"
    }
    comments {
        uuid id PK
        string entity_type "enum design_version / vendor_proposal / menu_version / client_request / task / incident / hotel_enquiry / hotel_proposal / vendor_assignment"
        uuid entity_id
        uuid author_user_id FK
        text body
        bool is_internal "true is never client-visible"
        uuid parent_comment_id FK
        json annotation_json "a pin on a design: pictureId, x and y (D-337)"
    }
    client_requests {
        uuid id PK
        uuid project_id FK
        int number "its place among the wedding's requests, from 1 (D-320)"
        string request_type "enum question / change_request / support (A-20, A-21)"
        string topic "nullable enum hotel / guests / money; never with a function"
        uuid function_id FK "nullable; one of the same wedding's, by a key on both columns"
        string title "made from the words they wrote"
        text description
        uuid requested_by_user_id FK
        uuid written_by FK "nullable; who at AMPM wrote it down for the family (D-321)"
        uuid assigned_user_id FK "nullable until someone takes it"
        string status "enum submitted / under_review / clarification_requested / answered / accepted / rejected / implemented / closed / withdrawn (closed added by Q21)"
        datetime status_since "when it came to stand where it does"
        string outcome "nullable enum answered / accepted / rejected; kept once it is done or closed"
        uuid responded_by FK "set exactly with outcome"
        datetime responded_at "set exactly with outcome"
        uuid budget_line_id FK "INTERNAL; the line its cost falls on, only on a change request (D-327)"
        decimal cost_amount "INTERNAL; how much more, or less below zero; set exactly with budget_line_id"
    }
    approvals {
        uuid id PK
        uuid project_id FK
        string record_type "enum vendor_proposal / hotel_proposal / design_version / menu_version / invitation_version / budget_line / contract / client_request"
        uuid record_id
        int version_number "the exact version locked (SPEC section 12)"
        uuid requested_by_user_id FK
        datetime requested_at
        date answer_by "the last day the family is asked to answer by; nothing closes when it passes (D-317)"
        datetime reminded_at "nullable; when they were last reminded, by the daily job or by the team (D-318); cleared when answer_by moves"
        int required_decisions "default 1 (AM-7, A-5)"
        string status "enum draft / submitted / revision_requested / approved / rejected / superseded"
        datetime decided_at
        uuid superseded_by_approval_id FK
    }
    approval_decisions {
        uuid id PK
        uuid approval_id FK
        uuid approver_user_id FK
        string decision "enum approved / revision_requested / rejected"
        text comment
        datetime decided_at
        uuid recorded_on_behalf_by FK "staff user when the decision was given offline"
        uuid evidence_document_id FK "nullable; an answer recorded on behalf has a comment or this (Q5, D-317)"
    }
```

Notes:

- **Approvals lock versions.** An approval references `record_type`, `record_id` and `version_number`. Creating a new version of the record marks the earlier approval `superseded` and requires a new one. Revisions never overwrite an approved version (SPEC §12).
- **Multiple approvers** (AM-7): `required_decisions` on the approval and one `approval_decisions` row per approver. The approval becomes `approved` when the count of `approved` decisions reaches `required_decisions`; a single `rejected` or `revision_requested` decision moves it to that status.
- **Offline decisions.** When the family approves on a call, staff record the decision for the person who gave it, with `recorded_on_behalf_by` and a note of how it came or the message itself (Q5: a note or a document); the audit log names both people and shows it was not the client's own click. The family reads that AMPM wrote it down, never who, and never the file.
- **Built as (2a, D-317).** Hotel proposals are the first `record_type`: sharing one whose enquiry is on a wedding opens its approval in the same transaction, and `hotel_proposals.approval_id` names it. A proposal on no wedding needs none, and is answered as before. The count per type, the days to answer and the days before a reminder are the configuration `approvals.policy`. The partial unique index `approvals_one_waiting_per_record` holds one waiting approval per record, `(approval_id, approver_user_id)` one answer per person, and CHECKs hold a settled approval to its date. Answers are counted while the approval's row is locked, so two given at once are counted in turn. An approval also ends as `superseded`, with no successor, when the enquiry it is about closes or is withdrawn. `approvals.policy.keyRecordTypes` names the kinds that must be settled before a wedding moves from approvals to pre-production (2b, D-318): none of that kind may wait, and where the family was asked at least one must have its yes; a kind it was never asked about holds nothing back.
- **Designs, built as (5a, D-336).** `design_items.status` and `client_visible` are worked out from the versions and written in the transaction that changes one; only `archived` is chosen by a person. A design has at most one draft, one version with the family and one they agreed to, each held by a partial unique index, and CHECKs hold a shared version to its day, its sender and its approval, and an answered one to its day and its person. The pictures are `media_assets` with `owner_type` design_version: `client` only while the family may see that version, `internal` otherwise, and one that has arrived is never replaced. A version the family agreed to is `superseded` when they agree to a newer one, not when the newer one is shared. The team's notes are lines of `comments` with `is_internal`; the family's own, with their pins, come with 5b.
- **What a family says of a design (5b, D-337).** Lines of `comments` with `entity_type = design_version` and `is_internal = false`, so each version keeps its own. `annotation_json` holds a pin: `pictureId`, one of that version's pictures, with `x` and `y` between 0 and 1 of it. A comment with a pin answers no other; one with `parent_comment_id` answers a comment that answers none. A pin's number is its place among the version's pins, and is worked out, not kept. Whether a comment waits for AMPM is read from the last word under it. No table changed. The designs of the demo's sample wedding are written with it every night.
- **Client requests** replace both the messaging feature in the client-portal flowchart and the change-request record in the spec (A-20, A-21). A material request (A-25) raises flags on budgets, contracts, tasks and run-of-show items as SPEC §8 requires.
- **Client requests, built as (2d, D-320).** A request belongs to a wedding, never to an account, and the family reads it by its number ("Request 31"). What anybody says about it, AMPM's answer included, is a line of `comments` the family can read; there is no answer kept beside the thread. A client with no wedding, and a demo, write to AMPM in the chat (module Q). CHECKs hold the outcome to its status, and somebody to every request AMPM has started on.
- **The team's side, built as (2e, D-321).** `written_by` names the staff member who wrote a request down after a call or from the chat; `requested_by_user_id` is still the family member whose request it is, and the family reads that AMPM wrote it down, never who. The team's notes on a request are lines of `comments` with `is_internal`, which no family route reads. Handing one on changes `assigned_user_id` and is audited; it keeps no history of its own.
- **What a change would cost, built as (3f, D-327).** The team says it before a yes: one line of the budget, and so much more or less on it. Whether that is large is worked out from the line, the whole budget and the limits each time it is read, so there is no `is_material`; and what it touches is the change's tasks, so there is no `impact_flags_json`. No family route reads any of it.
- **Left out of `client_requests`** and to be added by the slice that needs them: `entity_type` with `entity_id` (an ask about a budget line, a vendor or an invoice, with those pages) and files on the ask itself (a family sends its files on its own page since 5d, CP-38).

---

## 12. Module J — Invitations, guests and RSVP

Covers SPEC §3 "Invitations/RSVP" (invitation, recipient, guest, family group, response, attendance) and the guest request record of "Rooms/logistics/hospitality". Resolves audit GP-13 (guest is the atomic unit), GP-16 (family groups, invitations, recipients), GP-24 (dietary data), AM-1 (tokens per family group) and implements A-7. Identity documents are in module N.

```mermaid
erDiagram
    wedding_projects ||--o{ invitations : sends
    design_items |o--o{ invitations : designed_as
    invitations ||--o{ invitation_versions : versions
    invitations ||--o{ invitation_batches : sent_in
    invitation_versions ||--o{ invitation_batches : sent_as
    invitation_batches ||--o{ invitation_recipients : one_for_each_household
    wedding_projects ||--o{ family_groups : invites
    wedding_projects ||--o| wedding_guest_settings : asks_by
    account_contacts |o--o{ family_groups : asked_for
    family_groups ||--o{ invitation_recipients : receives
    invitations |o--o{ wedding_guest_settings : reminds_with
    family_groups ||--o{ guest_calls : called
    rsvp_responses |o--o| guest_calls : said_in
    family_groups ||--o{ guests : includes
    family_groups |o--o{ rsvp_tokens : accessed_via
    rsvp_tokens ||--o{ guest_sessions : opens
    family_groups ||--o{ guest_sessions : answered_in
    rsvp_tokens ||--o{ guest_support_requests : asked_on
    family_groups |o--o{ guest_support_requests : settled_as
    rsvp_tokens ||--o{ rsvp_responses : submitted_with
    family_groups ||--o{ rsvp_responses : responds
    guests ||--o{ guest_function_attendance : attends
    functions ||--o{ guest_function_attendance : expects
    guests ||--o{ function_check_ins : comes_in
    functions ||--o{ function_check_ins : lets_in
    guests ||--o{ identity_documents : verified_by

    invitations {
        uuid id PK
        uuid project_id FK
        string invitation_type "enum save_the_date / invitation / reminder / update"
        string title "CLIENT"
        uuid design_item_id FK "nullable; one of the same wedding's designs"
        array channels "whatsapp, email, sms, print; at least one"
        string status "enum draft / review / approved / closed (review added by D-338); scheduled / sending / sent with the sending, Phase 3"
        bool client_visible "written with the status, never by hand"
        datetime scheduled_at "Phase 3"
        datetime sent_at "Phase 3"
    }
    invitation_versions {
        uuid id PK
        uuid invitation_id FK
        int version_number
        text summary "a line about it, which the guests don't read"
        text message_text "CLIENT; the words for everyone, or empty"
        text message_text_bride "CLIENT; the words for the bride's side"
        text message_text_groom "CLIENT; the words for the groom's side"
        string status "enum draft / shared / revision_requested / approved / rejected / superseded / withdrawn (as design_versions, D-338)"
        datetime shared_at
        uuid shared_by FK "set exactly with shared_at"
        uuid approval_id FK "one approval for each version"
        datetime decided_at
        uuid decided_by FK "whose answer settled it, whoever wrote it down"
    }
    invitation_batches {
        uuid id PK
        uuid project_id FK
        uuid invitation_id FK
        uuid invitation_version_id FK "the version the family agreed to"
        string channel "enum email / whatsapp, how it is meant to go"
        string side "nullable, one side's households alone"
        string language "nullable, those AMPM writes to in it"
        boolean unanswered_only "those with something left to answer"
        string others_read "nullable, enum bride / groom, whose words a household of both sides reads"
        datetime send_at "never between 21:00 and 09:00 in India"
        uuid asked_by FK "nullable, AMPM's own schedule has nobody"
        datetime cancelled_at
        uuid cancelled_by
    }
    invitation_recipients {
        uuid id PK
        uuid project_id FK
        uuid batch_id FK
        uuid family_group_id FK
        uuid guest_id FK "nullable, the addressee within the group, once its time came"
        string channel "enum email / whatsapp, how it went"
        string status "enum waiting / sending / by_hand / sent / delivered / failed / cancelled"
        string reason "nullable, why it failed or was not sent"
        uuid rsvp_token_id FK "nullable, the household's link that went with it"
        datetime handed_at "to the mail server's queue, or to the team"
        datetime sent_at
        uuid sent_by FK "nullable, who sent it by hand"
        datetime delivered_at
    }
    family_groups {
        uuid id PK
        uuid project_id FK
        string name "e.g. Mehta family, Mumbai"
        string side "enum bride / groom / both / other"
        string tier "one of configuration guests.tiers, by its name on the day it was chosen"
        string language "enum en / hi"
        uuid invited_by_contact_id FK "who of the family asked for them"
        int max_additional_guests "default 0 (A-7)"
        datetime whatsapp_opt_in_at "nullable, when it said yes to WhatsApp (U-10)"
        string source "enum client_list / ampm_entry / self_added / import"
        text internal_notes "RESTRICTED"
        datetime erased_at "nullable; its last guest was erased, and it says nothing of anybody (D-394)"
    }
    guests {
        uuid id PK
        uuid project_id FK
        uuid family_group_id FK
        string salutation
        string first_name
        string last_name
        string relation_to_couple
        string age_band "enum adult / child / infant"
        int age "a child's alone, 1 to 17"
        string email
        string phone
        string whatsapp_number
        string city
        string country
        bool is_group_primary
        string dietary_preference "enum veg / non_veg / jain / vegan / eggetarian / other (GP-24)"
        text allergies_text "SENSITIVE"
        text accessibility_needs "SENSITIVE"
        text special_requests
        string status "enum draft / invited / confirmed / removed"
        string source "enum client_list / ampm_entry / self_added / import"
        text internal_notes "RESTRICTED"
        datetime erased_at "nullable; all that said who they were is gone, and only what they answered stays (D-394)"
    }
    guest_function_attendance {
        uuid id PK
        uuid project_id FK "with both ids, so a guest is asked only to their own wedding's functions"
        uuid guest_id FK
        uuid function_id FK
        bool is_invited
        string status "enum no_response / attending / not_attending / tentative"
        datetime responded_at
        string response_source "enum self_service / ampm_call / client / import"
        uuid updated_by FK
    }
    function_check_ins {
        uuid id PK
        uuid project_id FK "with both ids, as attendance has them"
        uuid guest_id FK
        uuid function_id FK
        datetime came_at "when they came, though it was sent later"
        uuid checked_in_by FK
        datetime deleted_at "taken back: a press by mistake"
        uuid updated_by FK
    }
    wedding_guest_settings {
        uuid id PK
        uuid project_id FK "unique"
        date reply_by "the last day to answer"
        string rsvp_phone "whom a guest rings"
        string rsvp_hours "when somebody answers"
        bool asks_travel "default false"
        bool asks_rooms "default false"
        bool asks_identity "default false; asks the guests for an identity document (A-8, D-392)"
        datetime shown_to_family_at "nullable, since when the family reads who comes; nothing before"
        uuid reminder_invitation_id FK "nullable, the reminder that goes by itself; none goes while it is empty"
        uuid reminder_hindi_invitation_id FK "nullable, the one for homes that read Hindi"
        string reminder_others_read "nullable, enum bride / groom, whose words a household of both sides reads"
    }
    guest_calls {
        uuid id PK
        uuid project_id FK "with the household's, so a call is only of their own wedding"
        uuid family_group_id FK
        string outcome "enum answered / no_answer / call_back / wrong_number"
        text note "RESTRICTED, what they told whoever called"
        date call_again_on "nullable, the day they asked for"
        datetime called_at
        uuid called_by FK
        uuid rsvp_response_id FK "nullable, unique, the answers they gave in it"
    }
    rsvp_tokens {
        uuid id PK
        uuid project_id FK
        string link_scope "enum household / side / wedding (Q7: per side or one combined link)"
        string side "enum bride / groom; exactly on a side's link"
        uuid family_group_id FK "exactly on a household's link, with project_id"
        string token_hash UK "RESTRICTED"
        date last_day "the last day it opens; null for the wedding's last day"
        int access_count
        datetime last_accessed_at
        datetime revoked_at "stopped by the team; where a link stands is worked out"
        uuid revoked_by FK
    }
    guest_sessions {
        uuid id PK
        uuid project_id FK "with both ids, so a session is only of its own wedding"
        uuid rsvp_token_id FK
        uuid family_group_id FK "the one household it reads and answers for"
        string session_token_hash UK "RESTRICTED"
        datetime started_at "over twelve hours after"
        datetime last_seen_at "over two hours after"
        datetime confirmed_at "when they said the household is theirs; nothing is read before"
        datetime ended_at
    }
    rsvp_responses {
        uuid id PK
        uuid project_id FK "with the household's, so a reply is only of their own wedding"
        uuid family_group_id FK
        string channel "enum web / phone / whatsapp / email / in_person"
        uuid captured_by_user_id FK "who of the team wrote it down; null exactly when the channel is web"
        datetime submitted_at
        json payload_json "the answers given that time, as ids alone; never changed"
        uuid rsvp_token_id FK "the link; this and the next two exactly when the channel is web"
        uuid send_id "the page's own mark of the sending, so the same one twice is one reply"
        string notice_version "the privacy notice the page showed"
    }
    guest_support_requests {
        uuid id PK
        uuid project_id FK
        string request_type "enum match / new_link / correction / question; travel, room and the others with their pages"
        string status "enum open / resolved / closed"
        uuid rsvp_token_id FK "the link it was asked on"
        string claimed_name "as the person gave it; this and the number exactly on match and new_link"
        string claimed_phone
        text message "what the household wants; this and the next exactly on correction and question"
        string answer_by "enum whatsapp / call / email"
        int times_asked "the same name and number again is one request"
        uuid assigned_user_id FK "who on the team looks after it; empty until somebody takes it"
        uuid family_group_id FK "whose household it is; on match and new_link exactly once resolved"
        datetime resolved_at
        uuid resolved_by FK
        text resolution_text "why it was closed, or what was done"
    }
```

Notes:

- **Invitations, built as (5c, D-338).** An invitation is kept as a design is (§11, D-336): `status` and `client_visible` are worked out from its versions and written in the transaction that changes one, and only `closed` is chosen by a person; at most one draft, one version with the family and one they agreed to, each held by a partial unique index; CHECKs hold a shared version to its day, its sender and its approval, and an answered one to its day and its person. The words are one text for everyone or one for each side, never both, and whole once the family is shown them, held by CHECKs. The pictures are `media_assets` with `owner_type` invitation_version, in place of `content_media_id`: up to 12, and none is needed. A new version may begin with the pictures of the version before it, or of the version of its design the family agreed to: the same stored files, with rows of their own. Nothing here names a guest. How it reaches the guests is below (D-372).
- **Guests, built as (phase 3 slice 1a, D-354).** Four tables: `family_groups`, `guests`, `guest_function_attendance` and `wedding_guest_settings`. A household always has at least one guest and exactly one main contact, `guests.is_group_primary`, held by a partial unique index; there is no `primary_guest_id` beside it to disagree with. Sides are `bride` and `groom`, as everywhere else in the code. A guest names their household, and an answer its guest and its function, by both `id` and `project_id`, so no row ever joins two weddings. CHECKs hold an age to a child, `removed` to `deleted_at`, and an answer to its day and where it came from. One taken off keeps their row and is in no list and no count. A household keeps the name of its group when AMPM drops that group from `guests.tiers`. `wedding_guest_settings` has a row once somebody has set anything; what the identity documents and the links need joins it in slices 7a and 2a. A guest taken off a function keeps the row of `guest_function_attendance` with `is_invited` false and what they answered, and is counted nowhere (D-357).
- **Who is in the room, built as (phase 4 slice 5d, D-422).** `function_check_ins` has one row for a guest who came into a function, with when they came and who let them in. It stands apart from `guest_function_attendance`: nobody's answer changes at the door, and no number that a hotel was given moves with it. Everybody on the wedding's list may be let in, whatever they answered and whether or not they were asked. A partial unique index lets a guest be in at a function once while the row stands; taking it back empties nothing and sets `deleted_at`. "181 of 236 are in" is counted when it is asked for: those who said yes, and of them those with a row; whoever else is in is counted beside them. Somebody erased keeps their rows, as they keep their answers (D-394).
- **The guest is the atomic record** (GP-13). Headcounts are counted from `guest_function_attendance` rows, so children and accompanying members are real rows, not a `party_count`. `guest_function_attendance` is unique on (`guest_id`, `function_id`).
- **A reply from the group's own link** (A-7). The RSVP portal shows the group's members and the functions each is invited to. A self-service submission and an AMPM-assisted phone response both write `guest_function_attendance` and append an `rsvp_responses` snapshot, which is how "the same guest database without duplicates" (SPEC §12) is achieved. Built as (phase 3 slice 1c, D-359): what the team writes down has `response_source` `ampm_call` and a channel of its own (phone, WhatsApp, email, in person); only the answers given are in the snapshot and in the change. How many come is counted from the attendance rows each time it is asked for, and no total is stored, so every page has the same number and there is nothing to recalculate. "Maybe" is the team's own answer and is never counted as coming.
- **Guests from a family's own file, built as (phase 3 slice 1d, D-360).** An `import_jobs` row of type `guests` in status `validating` keeps the rows of the file for 24 hours, for the one who read it and nobody else. Columns of identity numbers are dropped as the file is read, by their header or by their numbers, and are never in the row, an answer or the history; the file itself is not kept. What the columns are, the side, what was put right and who is added although they look alike are sent with each check and with the adding, and are not stored. Adding reads the list again under the wedding's lock, writes the households, guests, invitations and needs in one transaction with `source` `import`, clears the rows and marks the job `applied`. The history has the job with its counts and the fields used, and each household with its guests by their ids alone.
- **The guests' links, built as (phase 3 slice 2a, D-364).** A link is for a household, for a side or for the whole wedding (Q7), one at a time that is not stopped for each, held by partial unique indexes. Its secret is worked out from its id with a key of AMPM's own, so the team can copy it again and the table holds only its hash; it stands after the `#` of `/rsvp#k=…`, which no browser sends and no server log holds. Whether a link is open, expired, stopped or over is worked out when it is asked for, from `last_day`, the wedding's own last day and status, and `revoked_at`. A household's link leads to that household. On a side's or the wedding's, a guest gives a name and a phone number: when exactly one household of that side has both, or the team has already said whose they are, it opens; anything else has one and the same answer and waits in `guest_support_requests`. No household and no guest is made from what a stranger types, so nothing of it is ever counted. A `guest_sessions` row is of one household and one link: it reads nothing until the guest says that the household is theirs, and ends two hours after the last press, twelve hours after it began, when it is left, or at the next request after its link stops, expires or its household is taken off. The history has the guest as `guest_token` with `actor_ref` `rsvp:<link>/session:<session>`, and never the name or number that was typed. A link says that the wedding is over before it says anything else, and takes no name after that (D-448).
- **The guest's own reply, built as (phase 3 slice 2b, D-365).** A household replies once from its link: everybody who is asked to something answers for each function they are asked to, yes or no, and whoever comes has their food. A reply that leaves something out, or names what the household is not asked to any more, is refused whole. It is written in one transaction that holds the wedding: the same `guest_function_attendance` rows the team writes, with `response_source` `self_service` and no user; the food; allergies and needs beside what AMPM knew already; whoever the household brings, with an answer for each function it is asked to; and one `rsvp_responses` row of channel `web`. That row has ids alone (`answers`, `food`, `added`, `needs`), the link, the page's mark of the sending and the version of the privacy notice. A partial unique index lets a household have one of them, which is what locks its page: there is no `locked` column. What the team writes down after or before it is a row of its own and locks nothing. The network address is in the history and not in the row. What a household asks afterwards, or before, is a `guest_support_requests` row of type `correction` or `question` with the household known, a message and how to answer it, which the team marks as sorted.
- **Who looks after a guest who needs help, built as (phase 3 slice 2e, D-370).** `guest_support_requests.assigned_user_id` names one person who may write guest help on that wedding, or nobody. It changes only while the request is open, and stays afterwards, so the settled ones say who had them. The history has the change by the person's id alone.
- **Messages to guests, built as (phase 3 slice 3a, D-372).** `invitation_batches` is one sending of an approved version: whom it is for, how it is meant to go and when. `invitation_recipients` has one row for each household in it, unique on the two; `project_id` is part of its foreign keys, so a message, its household, its guest and its link are always of one wedding. The rows are written when the team sends, and each household is looked at again when its time comes: only then is it settled whom it is written to, how it really goes, and with which link, which is made there and then. A row has no words and no address. The words are the version's, and the address stands on the `notifications` row, which names this one (`entity_type` `invitation_recipient`) and tells it what the mail server or the provider said, in the same transaction. That a guest opened it is not stored: it is the link's `last_accessed_at` after `sent_at`. CHECKs hold a reason to a message that failed or was called off, and a time to one that was sent or arrived. The history has a batch with its counts, and a message with its status, by ids alone.
- **Reminders and calls, built as (phase 3 slice 3c, D-375).** The reminders of a wedding are three columns of `wedding_guest_settings`: a reminder the family agreed to, another one for homes that read Hindi, and whose words a household of both sides reads. No row stands for a reminder still to come: each morning the job works out, from when a household was last asked and how often it was reminded, whose day it is (configuration `guests.reminders`), and writes an ordinary batch that nobody asked for (`asked_by` is empty). Who is to be called is not kept either. It is worked out each time from the answers, the messages and the last row of `guest_calls`, so a household leaves the list the moment it answers. A call is written once and never changed; the answers given in it are a phone reply (`rsvp_responses`) written in the same transaction, and the call names it. CHECKs hold a day to a household that asked for one, none to a wrong number, and a reply to a call that was answered. The history has a call's outcome and its day, never the note.
- **What the family reads, built as (phase 3 slice 3d, D-377).** One column, `wedding_guest_settings.shown_to_family_at`: empty until the team shows the family who is coming, then the moment it did, kept while it stays shown. No number is stored for them. What they read is counted from the same answers as the team's headcount, so the two agree; a "maybe" counts among those still to answer. Of a guest they read the name, the functions and the answer, and no other column. The report "How guests answered" counts the same rows over many weddings.
- **Accompanying members.** A group may add up to `max_additional_guests` rows with `source = self_added`; AMPM or the client sets that number per group. Unknown guests cannot create themselves otherwise.
- **Dietary data** (GP-24). `dietary_preference` feeds the headcount of each function, which a menu shows (module L). `allergies_text` and `accessibility_needs` are SENSITIVE: visible to the RSVP, hospitality and project-management staff on that project and to the Super Admin, on a route of their own and never beside the guest, in a list, in a file or in the history (D-354). No client reads them.
- **Attendance changes** recalculate function totals and raise flags on menus, room allocations and transfers (SPEC §8) through the automation listed in the permission matrix §8.

---

## 13. Module K — Rooms, travel and transport

Covers SPEC §3 "Rooms/logistics/hospitality" (room allocation, travel segment, transfer, vehicle) and the departure and lost-and-found records of "Closure". Resolves audit GP-11 (room blocks) and implements A-19.

```mermaid
erDiagram
    wedding_projects ||--o{ room_blocks : holds
    hotels ||--o{ room_blocks : at
    hotel_room_categories ||--o{ room_blocks : of_category
    hotel_room_categories ||--o{ room_allocations : of_category
    family_groups ||--o| household_stays : says
    room_allocations ||--o{ room_allocation_occupants : houses
    hotels ||--o{ rooming_lists : gets
    guests ||--o{ room_allocation_occupants : stays_in
    family_groups ||--o{ travel_segments : travels
    travel_segments ||--o{ travel_segment_guests : carries
    guests ||--o{ travel_segment_guests : "is on"
    wedding_projects ||--o{ vehicles : fleet
    vehicles ||--o{ transfers : runs
    transfers ||--o{ transfer_passengers : carries
    guests ||--o{ transfer_passengers : rides
    guests ||--o{ guest_departures : departs
    wedding_projects ||--o{ lost_and_found_items : logs

    room_blocks {
        uuid id PK
        uuid project_id FK
        uuid hotel_id FK
        uuid room_category_id FK
        date date_from "the first night"
        date date_to "the morning they leave"
        int rooms_blocked
        int rooms_released
        date release_deadline "nullable"
        datetime release_reminded_at "nullable"
        decimal internal_rate_amount "RESTRICTED (A-4), nullable"
        decimal client_rate_amount "CLIENT, nullable"
        string status "enum requested / held / contracted"
        text internal_notes "RESTRICTED"
    }
    room_allocations {
        uuid id PK
        uuid project_id FK
        uuid hotel_id FK "with project_id, one of the wedding's hotels"
        uuid room_category_id FK
        string wing "nullable"
        string floor "nullable"
        string room_number "nullable, the hotel gives it late"
        date check_in_date "the first night"
        date check_out_date "the morning they leave"
        int extra_beds "0 to 4"
        bool is_step_free
        bool is_apart "not one of those the hotel holds"
        string kept_for "nullable, whom it is kept back for"
        text notes "nullable"
        string status "enum requested / proposed / confirmed / checked_in / checked_out / cancelled"
        datetime checked_in_at "nullable, since when its guests are there"
        datetime checked_out_at "nullable, when they left"
        uuid allocated_by FK
    }
    room_allocation_occupants {
        uuid id PK
        uuid project_id FK "with the room's and the guest's, so both are of one wedding"
        uuid room_allocation_id FK
        uuid guest_id FK
        bool is_primary_occupant "whom it is booked under"
        datetime dropped_told_at "nullable"
    }
    rooming_lists {
        uuid id PK
        uuid project_id FK
        uuid hotel_id FK "with project_id, one of the wedding's hotels"
        jsonb rooms_json "each room's kind, nights and guests, by their ids"
        int room_count
        int guest_count
        datetime taken_at
        uuid taken_by FK
        string given_to "nullable, who has it"
        datetime given_at "nullable"
        uuid given_by FK "nullable"
    }
    household_stays {
        uuid id PK
        uuid project_id FK
        uuid family_group_id FK "one row a household"
        string needs_room "enum unknown / yes / no"
        string wishes "nullable"
    }
    travel_segments {
        uuid id PK
        uuid project_id FK
        uuid family_group_id FK "with project_id, a household of the same wedding"
        string direction "enum arrival / departure"
        string mode "enum flight / train / road"
        string number "nullable, of the flight or train, in capitals"
        string from_place "nullable"
        string to_place "nullable"
        date travel_date
        time travel_time "nullable, on the wedding's clock"
        smallint late_minutes "nullable, later than travel_time, or earlier below nothing"
        timestamptz arrived_at "nullable, when the team saw them here"
        uuid arrived_by "nullable"
        bool needs_pickup
        text notes "nullable"
        string status "enum planned / cancelled"
    }
    travel_segment_guests {
        uuid id PK
        uuid project_id FK "with the journey's and the guest's, so both are of one wedding"
        uuid travel_segment_id FK
        uuid guest_id FK
    }
    vehicles {
        uuid id PK
        uuid project_id FK
        string name "Van 3"
        int seat_capacity "for guests, at least 1"
        string registration_number "nullable"
        string driver_name "nullable"
        string driver_phone "nullable"
    }
    transfers {
        uuid id PK
        uuid project_id FK
        uuid vehicle_id FK
        string direction "enum arrival / departure"
        date transfer_date
        time transfer_time "on the clock where the wedding is"
        int duration_minutes "at least 1"
        string notes "nullable"
    }
    transfer_passengers {
        uuid id PK
        uuid project_id FK "with the ride's and the guest's, so both are of one wedding"
        uuid transfer_id FK
        uuid guest_id FK
        date planned_date "nullable; of their journey when the car was planned"
        time planned_time "nullable"
        datetime change_told_at "nullable"
    }
    guest_departures {
        uuid id PK
        uuid project_id FK "with the guest's, so both are of one wedding"
        uuid guest_id FK
        string outcome "enum left / never_came"
        datetime noted_at
        uuid noted_by FK
    }
    lost_and_found_items {
        uuid id PK
        uuid project_id FK
        uuid function_id FK "nullable; with project_id"
        string description
        string found_location
        date found_on
        string kept_at "nullable"
        uuid found_by_user_id FK
        string status "enum logged / claimed / returned / disposed"
        uuid claimed_by_guest_id FK "nullable; with project_id"
        string claimed_by_name "nullable; only without a guest"
        string outcome "nullable; what became of one that went elsewhere"
        datetime settled_at "nullable"
        int version
    }
```

Notes:

- **Rooms held, built as (phase 3 slice 5a, D-382).** `room_blocks`, migration `20270211000000_room_blocks` (expand only). A row is so many rooms of one kind at one hotel of the wedding, which the database checks with a key on `project_hotels`; the hotel is always the one its category is of. `status` says how far the hotel has gone. That some or all of them went back is read from `rooms_blocked` and `rooms_released`, and that they are over from the dates, so neither is a status of its own. Changed from the draft: no currency (AMPM works in rupees), and no contract, which the wedding's own contracts have. `release_reminded_at` is when the team was told that the deadline is near, and is emptied when the deadline changes. The database refuses no nights at all, more given back than held, a deadline after the first night and a rate below zero. A row is never deleted: giving all of them back leaves the record. Rooms are counted by night (`fullestNight` in core), since two rows for other nights are not twice as many rooms.
- **A room at the hotel's desk, built as (phase 4 slice 5e, D-423).** `room_allocations.checked_in_at` and `checked_out_at`, migration `20270302000000_room_check_in` (expand only). A room has the first exactly while its guests are there or have left, and the second exactly once they have; the database holds both to its status. A press taken back empties the time it wrote. The number the desk gives is the room's own `room_number`. That somebody has come to the wedding stays `travel_segments.arrived_at`, a fact of its own.
- **Rooms people sleep in, built as (phase 3 slice 5b, D-383).** `room_allocations`, `room_allocation_occupants` and `household_stays`, migration `20270212000000_rooming` (expand only). Changed from the draft: a room names no block. Rooms of one kind are held for overlapping nights in several rows, and which of them a room is taken from says nothing; what holds is the count (next point). Wing and floor are the hotel's words, a number is optional, and `kept_for` keeps a room back, with nobody in it. The requests of a household are its own (`household_stays.wishes`), not those of a room, so that they are known before there is one. A room taken off the board is `cancelled` and keeps its row; somebody who leaves a room leaves no row, and `audit_events` says who was in it.
- **No more rooms than are held** (GP-11, D-383). On every night the rooms of one kind on the board are at most `rooms_blocked - rooms_released` of the rows held for that night. It is checked in the wedding's lock on both sides: when a room comes, changes its nights or kind, and when rooms held are changed or given back. A room with `is_apart` was booked beside those and is not counted; the page the hotel's list is taken from says how many of them there are, for the file has names, dates and the kind of room only.
- **The list a hotel gets, built as (phase 3 slice 5d, D-385).** `rooming_lists`, migration `20270213000000_rooming_lists` (expand only). A row is one list of one hotel's confirmed rooms as somebody downloaded it. `rooms_json` keeps, for each room, its id, kind and nights and the ids of its guests, never a name, so that nothing of a guest who is erased stays in it. What changed since the hotel got its last one is that beside the rooms of today, and is stored nowhere. `given_to`, `given_at` and `given_by` are written together, once, when the hotel has it; the database refuses one without the others. The numbers the family reads are counted at each read.
- **Beds.** Everybody but an infant needs one. A room has as many as its category sleeps (`max_occupancy`), and its extra beds; more people than that are refused. Nobody has two rooms on one night.
- **Whether somebody in a room still comes** is worked out from their answers at each read and stored nowhere. `dropped_told_at` is when the hospitality team was told that they do not, and is emptied when they come after all.
- **Change history** for room allocations (SPEC §7) comes from `audit_events`; no separate history table. It keeps ids, nights and statuses, and that there are notes, a wish or somebody a room is kept for, never the words.
- **How they come and go home, built as (phase 3 slice 6a, D-386).** `travel_segments` and `travel_segment_guests`, migration `20270214000000_travel` (expand only). A row is one journey of one household, with those of it who are on it, for a family travels together more often than apart; the draft had a row for each guest. A guest has one arrival and one departure that stand: put on another one, they leave the first, and a journey nobody is on any more is `cancelled` and keeps its row. Several households on one flight are several rows; which of them share a flight is read from its number, day and time (`tripsOf` in core), and stored nowhere. The day is always known, the time and the number often not. The time is the clock on the wall at the wedding, kept without a zone. Changed from the draft: a car, a bus and a drive of their own are all `road`; no airline beside the number; no booking and no ticket, which nobody asked for; no journeys between two places of the wedding, which are the transfers.
- **The day itself, built as (phase 3 slice 6e, D-390).** Three columns of `travel_segments`, migration `20270216000000_arrivals` (expand only). `arrived_at` and `arrived_by` say when the team saw those on it here and who said so; only an arrival that stands has them. `late_minutes` is how much later than `travel_time` it comes, or earlier, below nothing: at most two hours early and less than a day late, and never without a time. One new time is written to every row of the same flight or train whose people are not here yet. It is emptied when the journey gets another day or time. When somebody is expected is the two together (`expectedAt` in core), stored nowhere. While `arrived_at` is there, the journey is not changed or called off and nobody of it is put on another.
- **What the family reads of it (phase 3 slice 6f, D-391)** is counted at each read and stored nowhere, like the rooms: only people who still come, an infant among them, and only once `shown_to_family_at` is set. The day and time are those they are expected at now.
- **What the guests tell of it themselves (phase 3 slice 6b, D-387)** goes into the same rows: a journey for each way with everybody of the household who comes on it, and `needs_room` and their wishes in `household_stays`, with no person as its author. The reply's snapshot (`payload_json`) does not repeat them, as they can also come later through the same link: the journeys and the stay are the only place they are kept.
- **Whether somebody on a journey still comes** is worked out from their answers at each read, as in a room, and stored nowhere. A change of the wedding's days leaves every journey as it is and has them looked at again (D-347).
- **The cars and who rides in them, built as (phase 3 slice 6c, D-388).** `vehicles`, `transfers` and `transfer_passengers`, migration `20270215000000_cars` (expand only). A car has a name the team calls it by, its seats and its driver; a ride is one time that it goes out: when it is there for its guests, how long it is away, and who is in it. The two directions are those of a journey, for a car meets people who arrive or takes those who leave; a shuttle between two places of the wedding is not planned here. Changed from the draft: no vendor behind a car and no type, which nobody asked for; no place to meet and to go, which the journey and the wedding say; no status of a ride, since one that is called off is marked deleted, and whether it has left or is back belongs to the day itself (Phase 4); no link to the journey, for the car follows the guest and a guest has one journey each way.
- **Seats** (D-388). Everybody but an infant takes one. A car takes no more than it has, cannot be made smaller than the fullest of its rides, and is out on one ride at a time, which may end after midnight. A guest is in one car each way: put in another, they leave the first, and a ride nobody is in any more is called off. All of it is checked in the wedding's lock.
- **A journey that changes after its car was planned** (AC-11.3, D-388). `planned_date` and `planned_time` are the guest's journey as it was when they were put in the car. At each read they are held against the journey as it is expected now, with its delay: on another day or at another time it is `moved`, on none it is `off`, and that is stored nowhere; for somebody who is here it is nothing. Saving the ride plans it for the journeys as they are, which settles it. `change_told_at` is when the hospitality team was told, of that or of somebody who no longer comes; it is emptied when all is as it should be again.
- **Manifests** (SPEC §9 "arrival/departure manifests") are reports over `travel_segments`, `transfer_passengers` and `room_allocation_occupants`.
- **Who has gone home, built as (phase 4 slice 6a, D-424).** `guest_departures`, migration `20270303000000_departures_and_lost_property` (expand only). A row says of one guest that they left or that they never came, and who said it when; there is one of each guest that stands, and taking it back marks it deleted. Changed from the draft: no room, no car and no time of checking out, which the room and the ride say themselves. **Who is still here is worked out at each read**: everybody in a room or on a journey home who comes, or who was checked in whatever they answered, and has no such row. Somebody whose room is checked out counts as gone without one, unless a journey takes them home today or later, so that nobody at the desk presses twice. A row is refused before the wedding's first day, or that of a room given before it. The closing list's "departures" reads the same (module O).
- **What was found, built as (phase 4 slice 6a, D-425).** `lost_and_found_items`, in the same migration. `claimed_by_guest_id` or `claimed_by_name`, never both, stands exactly while something is claimed or returned, `outcome` exactly while it went elsewhere, and `settled_at` exactly once it is settled; the database holds all three to the status. The way back from returned is claimed, with its owner, and from disposed logged. Changed from the draft: the day it was found and no hour; `kept_at`, which is what whoever is asked for it wants to know; and up to three photos, which are the media module's like those of an incident (`media_assets`, owner `lost_item`). A guest who is erased leaves the item as it is, and only whose it was is emptied, a name that was typed and is theirs too. With a wedding’s last guests its photos go as well (D-448). Neither the family nor a guest reads any of it.

---

## 14. Module L — Menus and food service

Covers the menu version record of SPEC §3 "Food/entertainment/production" and resolves audit GP-24 (headcounts by dietary category). `menus`, `menu_versions` and `menu_items` are as built (D-378), and `menu_headcounts` (D-381).

```mermaid
erDiagram
    functions ||--o{ menus : serves
    functions ||--o{ menu_headcounts : counts
    vendor_assignments |o--o{ menus : catered_by
    budget_lines |o--o{ menus : paid_from
    menus ||--o{ menu_versions : versions
    menu_versions ||--o{ menu_items : lists
    approvals |o--o| menu_versions : locks

    menus {
        uuid id PK
        uuid project_id FK
        uuid function_id FK
        string title "CLIENT"
        string service_style "enum buffet / plated / live_counters / mixed"
        uuid caterer_assignment_id FK "nullable: the hotel cooks"
        decimal plate_price "INTERNAL, nullable"
        uuid budget_line_id FK "INTERNAL, nullable"
        string status "enum draft / review / approved / closed"
        bool client_visible
    }
    menu_versions {
        uuid id PK
        uuid menu_id FK
        int version_number
        text summary "CLIENT when shared"
        string status "enum draft / shared / revision_requested / approved / rejected / superseded / withdrawn"
        datetime shared_at
        uuid shared_by FK
        uuid approval_id FK
        datetime decided_at
        uuid decided_by FK
    }
    menu_items {
        uuid id PK
        uuid menu_version_id FK
        int sort_order
        string course "CLIENT"
        string name "CLIENT"
        string description "CLIENT"
        string food "enum veg / non_veg"
        string marks "list of jain / vegan / gluten_free / contains_nuts"
        bool is_live_counter
    }
    menu_headcounts {
        uuid id PK
        uuid project_id FK
        uuid function_id FK
        int guaranteed_count "INTERNAL: the sum of what they eat"
        int veg
        int non_veg
        int jain
        int vegan
        int eggetarian
        int other_food
        int food_unknown
        int children "among the guests"
        int infants "among the guests"
        string given_to "INTERNAL"
        datetime given_at
        uuid given_by FK
    }
```

Notes:

- **Menus, built as (phase 3 slice 4a, D-378).** Three tables, migration `20270209000000_menus` (expand only). A menu is for one function of its wedding; its function, its caterer and its line of the budget are of the same wedding by their foreign keys, which carry `project_id`. Its versions are those of a design: a partial unique index each for one draft, one with the family and one agreed to, and CHECKs that hold a shared version to who shared it, when, and the approval that asked. `menus.status` is worked out from them and is never written by a request. A dish is a row of its version, numbered through the courses; a draft's rows are written anew when it changes, and a version the family was shown is never written to. A CHECK keeps Jain and vegan off a dish that is not vegetarian.
- **How many come is stored nowhere here.** The expected numbers, with what the guests eat, are counted from their answers whenever a menu is read, by the same count as TW-52, and belong to the function: a function without a menu has them too. `menu_headcounts` keeps only what the hotel or the caterer was told, as it was told: the commercial commitment. The expected count keeps moving beside it.
- **Numbers given, built as (phase 3 slice 4d, D-381).** One table, migration `20270210000000_hotel_numbers` (expand only). A row is what somebody was told for one function on one day, and is never changed: new numbers are a new row, and the last one counts. What they eat is a column for each kind of food, not a row for each as first drawn, so that a CHECK can hold the guests to the sum of it, and the children and infants to be among them. Nothing in it names a guest or an allergy.
- **What a plate costs** stands on the menu, not on a version, since the family's yes is to the dishes. It is INTERNAL: no client view has it, and of the team only whoever has a part in the wedding's budget reads it (permission-matrix §5.7).
- Allergies are never listed per guest to a caterer, and stand on no menu; the hospitality team handles them through `guest_support_requests` of type `dietary`.

---

## 15. Module M — Tasks, staffing and incidents

Covers SPEC §3 "Tasks/risk" (task, dependency, staff assignment, incident, resolution). Resolves audit GP-30 (staffing). What is said and done about an incident is its own table, `incident_updates` (D-411).

```mermaid
erDiagram
    wedding_projects |o--o{ tasks : tracks
    functions |o--o{ tasks : for_function
    users ||--o{ tasks : owns
    tasks ||--o{ task_steps : in_steps
    tasks ||--o{ task_dependencies : depends
    tasks ||--o{ task_dependencies : blocks
    tasks ||--o{ comments : team_talk
    wedding_projects ||--o{ staff_assignments : rosters
    functions |o--o{ staff_assignments : on_site_at
    users ||--o{ staff_assignments : works
    wedding_projects ||--o{ incidents : logs
    functions |o--o{ incidents : during
    users |o--o{ incidents : assigned_to
    incidents ||--o{ incident_updates : tells
    incidents ||--o{ incident_photos : shows
    media_assets ||--o| incident_photos : is_the_picture_of
    wedding_projects ||--o{ phone_changes : hears_later
    users ||--o{ phone_changes : made_on_their_phone

    tasks {
        uuid id PK
        uuid project_id FK "nullable: AMPM's own work is on no wedding"
        uuid function_id FK "nullable; one of the same wedding's, by a key on both columns"
        string title
        text description
        uuid owner_user_id FK "who does it"
        date due_date "nullable; the day in India (D-319)"
        time due_time "nullable; only with a day"
        string priority "enum low / normal / high / urgent"
        string status "enum not_started / in_progress / blocked / completed / cancelled"
        string blocked_reason "set exactly while the task is blocked"
        datetime closed_at "set exactly while the task is completed or cancelled"
        uuid change_id FK "nullable; the large change of the same wedding it looks at again (D-327)"
    }
    task_steps {
        uuid id PK
        uuid task_id FK
        string title
        date due_date "nullable"
        datetime done_at "nullable; set when the step is ticked"
        int sort_order
    }
    task_dependencies {
        uuid id PK
        uuid task_id FK
        uuid depends_on_task_id FK "finish to start, the one kind there is"
    }
    staff_assignments {
        uuid id PK
        uuid project_id FK
        uuid function_id FK "nullable"
        uuid user_id FK
        string on_site_role "function_lead, hospitality_desk, vendor_liaison, transport, floater"
        datetime shift_start
        datetime shift_end
        string status "enum planned / confirmed / on_duty / off_duty / cancelled"
        text notes
        datetime told_at "when they were last told of it"
        datetime on_duty_at "nullable"
        datetime off_duty_at "nullable"
        int version
    }
    incidents {
        uuid id PK
        uuid project_id FK
        uuid function_id FK "nullable"
        uuid reported_by FK
        datetime reported_at
        string title
        text description
        string severity "enum low / medium / high / critical"
        string category "guest, vendor, venue, safety, transport, other"
        string status "enum open / assigned / in_progress / escalated / resolved / closed"
        datetime open_since "since when it is nobody's, by the server's clock"
        uuid assigned_user_id FK "one of AMPM's, or"
        string assigned_name "a name for somebody who is not"
        string assigned_phone "nullable; beside a name only"
        datetime next_check_at "nullable; when whoever has it looks again"
        datetime escalated_at
        datetime resolved_at
        uuid resolved_by FK
        text resolution_notes "required before resolved when severity is critical (SPEC section 7)"
        datetime closed_at
        bool client_visible "default false"
        int version
    }
    incident_updates {
        uuid id PK
        uuid incident_id FK
        string kind "enum reported / given / started / went_up / note / fixed / closed / reopened"
        datetime happened_at
        uuid author_user_id FK "null for the system"
        string to_name "whom it was given to"
        text body "what was written, or what fixed it"
    }
    incident_photos {
        uuid id PK "made where it was taken; the media asset's id too"
        uuid incident_id FK
        datetime taken_at
        uuid taken_by FK
        datetime deleted_at "taken off again"
    }
    phone_changes {
        uuid id PK "the phone's own"
        uuid project_id FK
        uuid user_id FK
        string kind "check_mark / cue_move / cues_shift / shift_move / incident_report / incident_note / incident_move / incident_give / task_move / arrival_mark / guests_in"
        uuid record_id "the check, cue, shift, incident, task, journey or function"
        datetime happened_at
        string outcome "enum applied / clashed / refused"
        string stands "where the record stood when it clashed"
        text message "what whoever made it was told"
        json request "what was sent; null once applied"
        datetime looked_at
        uuid looked_by FK
    }
```

Notes:

- **Tasks, built as (2c, D-319).** A task is AMPM's own: no client reads one, and what a family must decide is an approval (module I). It carries a day, and a time only with a day, because most work is due on a day rather than at an instant; late is counted by India's day. `closed_at` stands for finished or cancelled, and the status says which. A step is a line to tick, never a task of its own. Its files are `documents` (`entity_type` `task`) and its talk is `comments` (internal).
- **Left out of `tasks`** and to be added by the slice that needs them: `is_milestone` and `client_visible` (a client's milestones are functions and approvals), `entity_type` with `entity_id` (budgets, module 3, is the first to raise tasks about its own records) and `checklist_item_id` (closure, module 6).
- One live link joins two tasks (the partial unique index `task_dependencies_one_live_pair`); a chain that comes back to its own start is refused when the link is made.
- Overdue tasks, unconfirmed vendors, unpaid milestones and incomplete readiness checks are dashboard queries over these tables (SPEC §8); no extra tables are needed. **Built for the first three (6a, D-340)**, by India's day. A task is late while it is open and its day has passed; a milestone while it is not paid or let go and its day has passed, for its amount less what came in on it. A vendor is late to confirm from `configurations.vendors.confirmation.daysBefore` (30) days before its work until the day itself, which is its function's, or the wedding's first: each one the family chose and that has not signed, and once each kind of work with vendors to choose from and none chosen.
- **Shifts (`staff_assignments`), built in phase 4 slice 2c (D-409).** One person of the wedding's team, from when to when, at one function or at none. Two at once and a day over `wedding_day.roster` hours are warned of where they are shown and refused nowhere, so there is no exclusion constraint. `confirmed` means that whoever is on it was sent the times as they stand; a change makes it `planned` again. `told_at` says when they last heard of it: a planned shift with one is a changed one, and a cancelled shift with one still has to be told, which empties it. Nobody deletes a row: a shift is taken off by its status.
- **Incidents, built in phase 4 slice 3a (D-411).** `open` while nobody has it and only then; whoever has it is one of AMPM's people or a name with a number, never both (checks in the migration). A `high` or `critical` one that is still nobody's after the minutes of configuration `wedding_day.incidents` goes up to the Super Admins, counted from `open_since`, which is the server's own time of the report or of its coming back, never the time a phone gives. There is no `escalated_to_user_id`: every Super Admin hears of it. A critical one that is fixed has `resolution_notes`, by a check.
- **What is said and done about an incident (`incident_updates`, D-411)** is one line for each, written once, with the time it happened. The talk is among them, so incidents have no thread in `comments`.
- **Photos of an incident (`incident_photos`), built in phase 4 slice 4e (D-416).** A photo gets its id where it is taken, and its `media_assets` row (`owner_type` `incident`, internal for good) has the same one, so that one sent twice after a bad signal is there once, and one taken off doesn't come back. Its bytes are scanned, turned upright, stripped of everything a camera writes about it, the place among it, and kept at 2,560 px at most; at most ten an incident. Adding one doesn't raise the incident's `version`: nobody's change to its words is refused for a photo. One that is taken off is gone from the storage too, not only from the page (D-448). The history of an incident says which of its words changed and never the words, which may be about somebody's health.
- **What a phone changed without a signal (`phone_changes`), built in phase 4 slice 4b (D-413).** One row for each change a phone sent, once it is decided, under the id the phone gave it: sent twice, it is answered from here. It is `applied`, or `clashed` because the record stood somewhere else than the phone saw (`stands`), or `refused`. The change itself is written where every such change is, with its audit event; what was sent is kept here only where it was not taken, by a check. `record_id` names a record of seven tables and so has no foreign key. Nothing is kept of a change to a wedding its maker has nothing to do with. Whoever runs the wedding reads the ones that weren't taken until somebody has looked at them (`looked_at`, `looked_by`, D-415); then `request` is emptied, and migration `20270313000000_phone_changes_put_right` empties those that were looked at before (D-448). `happened_at` is the phone's own time only where that can be so: not ahead of AMPM's clock, and no more than a year ago.

---

## 16. Module N — Documents, media and identity documents

Covers SPEC §4 `documents / media`, split into files with versions (`documents`) and gallery media with rights (`media_assets`). Resolves audit GP-20 (media rights), GP-41 (Aadhaar) and implements A-8 and A-17.

```mermaid
erDiagram
    wedding_projects |o--o{ documents : files
    client_accounts |o--o{ documents : files
    documents |o--o{ documents : supersedes
    documents ||--o{ document_access_links : shared_via
    wedding_projects |o--o{ media_assets : consent_source
    guests ||--o{ identity_documents : verified_by
    documents |o--o| identity_documents : stored_as

    documents {
        uuid id PK
        uuid project_id FK "nullable"
        uuid account_id FK "nullable"
        string owner_type "the record the file belongs to (hotel_info_request for a hotel form upload, D-197; wedding_file for one kept with a wedding itself, D-339)"
        uuid owner_id
        string title
        string document_type "enum proposal / contract / invoice / design / menu / schedule / rooming_list / rider / ticket / consent / other / fact_sheet / beverage_menu / floor_plan / budget_statement / closing_statement / bank_details, menu is the food menu (D-187), a budget statement is only ever made by AMPM (D-326), bank details are a vendor's (D-328) / guest_list / reference / calendar (D-339)"
        string storage_key "RESTRICTED, private object storage"
        string mime_type
        int size_bytes
        string checksum
        int version_number
        uuid previous_version_id FK
        string visibility "enum internal / client / guest / public"
        uuid uploaded_by FK "null for a hotel form upload, which intake_file_id names"
        uuid intake_file_id "the hotel form file it was kept for (D-197)"
        string retention_class "A-17"
        datetime retention_until
    }
    media_assets {
        uuid id PK
        string owner_type "enum hotel / destination / vendor / design_version / invitation_version / project / cms / hotel_info_request (D-197) / incident (D-416)"
        uuid owner_id
        string kind "enum image / video"
        string storage_key "RESTRICTED"
        string thumbnail_key
        string web_key "RESTRICTED, web-size derivative (AC-24.1)"
        string mime_type "detected by content, not extension (AC-20.2)"
        int size_bytes
        string scan_status "enum pending / clean / rejected; only clean is downloadable (AC-20.3, fail-closed)"
        string caption
        int sort_order
        string visibility "enum internal / client / demo / public"
        string rights_status "enum owned / licensed / consent_required / consent_obtained (GP-20)"
        uuid consent_source_project_id FK "nullable, the wedding the media came from"
        uuid consent_document_id FK "nullable"
        uuid uploaded_by FK "null for a hotel form photo, which intake_file_id names"
        uuid intake_file_id "the hotel form file it was kept for (D-197)"
        string purpose "nullable; enum property / room / venue / dining / floor_plan / amenity / other (D-200)"
        string subject_type "nullable; enum room / venue, only with that purpose (D-200)"
        uuid subject_id "nullable; the room category or venue the photo shows, set with subject_type (D-200)"
        datetime upload_started_at "nullable; upload claim that serialises concurrent uploads (slice 5c)"
    }
    identity_documents {
        uuid id PK
        uuid guest_id FK
        uuid project_id FK
        string document_type "enum passport / voter_id / driving_licence / other, Aadhaar excluded (A-8)"
        string other_name "nullable; what it is, set only with document_type other"
        string masked_reference "last four characters only"
        string issuing_country "nullable"
        date expiry_date "nullable"
        uuid file_document_id FK "nullable, unique; its file, in the restricted store"
        string purpose "enum hotel_checkin / visa / travel"
        datetime consent_at
        string consent_notice "nullable; the version of the words the guest agreed to, null when the team wrote the yes down"
        datetime received_at "nullable; when its file came, null while it is on its way"
        uuid collected_by FK "nullable, null when uploaded by the guest"
        date retention_until "nullable; from this day its deletion may be proposed (Q8, Q17)"
        datetime erased_at "nullable; its file is off the disk and its last characters read XXXX (D-394)"
        uuid deletion_approved_by FK "nullable; who agreed that it goes, set with erased_at and never without (Q17)"
    }
    document_access_links {
        uuid id PK
        uuid document_id FK
        string token_hash "RESTRICTED"
        datetime expires_at
        int max_downloads
        int download_count
        uuid created_by FK
        datetime revoked_at
    }
```

Notes:

- **Access follows the owning record.** Reading a document requires permission on `owner_type`/`owner_id`; `visibility` further narrows it. Download URLs are short-lived signed links (`document_access_links`), never permanent paths (SPEC §10, §12).
- **Media rights** (GP-20). Only `rights_status = owned`, `licensed` or `consent_obtained` may be set to `client`, `demo` or `public` visibility; the API rejects the rest.
- **Safe uploads** (AC-20, AC-24). A `media_assets` row is downloadable only when `scan_status = clean`; the media worker scans on upload (fail-closed — `pending` and `rejected` never mint a signed link), strips image metadata, and generates the copies the client is served, never the original: WebP at 1,600, 800 and 400 pixels, of which `web_key` and `thumbnail_key` name the first and the last, and the middle one's key follows from `web_key` (D-469). `mime_type` is detected by content and `size_bytes` is bounded by the `configurations` media limits.
- **Identity documents** (A-8) live in a restricted store with its own key, are never included in exports, and every read writes an `audit_events` row with `action = restricted_read`. A retention job proposes the deletion of a file from `retention_until`, and nulls `file_document_id` once a Super Admin has agreed (Q17; Module A, D-395).
- **Identity documents, built as (phase 3 slice 7a, D-392).** The restricted store is a folder of its own on AMPM's server (`RESTRICTED_STORE_DIR`), outside the ordinary files and their nightly snapshots. Every file in it is sealed with AES-256-GCM under a key of its own (`RESTRICTED_STORE_KEY`) and bound to its place, so nobody reads one from the disk, and one that was changed or moved does not open. Without both settings there is no such store, and no wedding can ask. The file is a `documents` row of type `identity`, `owner_type = identity_document`, titled "Identity document" whoever's it is; its bytes never go to the ordinary store, and the Super Admin's list of every file leaves it out. A document is written down first and its file follows, so nothing said of it is ever in a web address; until then it is on its way (`received_at` null), and a guest has at most one on its way beside at most one kept. A new one takes the place of the old, which is soft-deleted and keeps its sealed file until its deletion is agreed. `retention_until` is thirty days after the guest leaves their last room, or after the wedding for one with no room (R12). Its link opens once, within five minutes.
- **One guest erased, built as (phase 3 slice 7c, D-394).** A guest may ask what AMPM holds of them, and ask that it goes. Every module that owns a table naming a guest or a household has one *record* of all such tables (`GuestRecord`, `apps/api/src/common/guest-record.ts`): it tells what stands there of one guest, for the file they are given, and takes it off for good. `guest-records.spec.ts` reads the schema and fails when a table names a guest and no record writes to it. Erasing keeps the row of the guest, with `erased_at`, the name "Erased" and nothing else that says who they were; the database refuses such a row with anything left in it. What they answered to each function stays, so that no count of a day that was catered for changes: whoever was on the list and was erased is still counted, and shown in no list. Their place in a room, on a journey and in a car goes, the journey or the household's stay only with the last of the household. What they wrote to AMPM, the calls and messages to them, the links' and the sending log's traces of their address, and the copies of their replies are emptied. An identity document's file goes from the restricted store and its row says only that there was one. The household passes to its next grown-up who can be reached; when nobody of it is on the list any more it leaves the list, and when nobody of it is held it is erased too. It works on a closed wedding. What stays, by design: the history (append-only, and never holding what is SENSITIVE), an address that must not be written to (`email_suppressions`), words somebody wrote about them in a chat, a task, a file or the household's own notes, and the backups on the server, the last of which with them in it runs out within three weeks.
- **Document content** (D-187 §2 and §3). A document's kind is decided from its bytes by the hand-written content checks (`apps/api/src/modules/documents/content/`), and `mime_type` is the detected kind's type, never the uploader's. Each `document_type` takes the kinds in `DOCUMENT_TYPE_RULES` (`packages/core`), each with its own cap: a `fact_sheet` takes a PDF (20 MiB) or a PowerPoint presentation, slide show or template, including the older .ppt (25 MiB); a `menu` (the food menu) or a `beverage_menu` takes a PDF, JPEG or PNG (20 MiB) or an Excel workbook or template, including the older .xls (10 MiB); every other type, `floor_plan` included, a PDF, JPEG or PNG (20 MiB). The checks refuse Word files, macros, embedded objects and external links in Office files, scripts and attachments in PDFs, a PDF that needs a password to open (a permission-locked one passes), and polyglots. A JPEG or PNG is kept re-encoded, upright and without its metadata.
- **A wedding's own files** (5d, D-339) are `documents` rows with `owner_type = wedding_file` and the wedding as owner: a contract, a guest list, a schedule, a floor plan, a menu, a picture or idea, or another file. A new one is `internal`; sharing makes its newest version `client`, and taking it back makes every version `internal` again. The family opens the newest version that is `client`, so a newer one can be prepared without their knowing. What the family sends is `client` from the start and stays as they sent it. Up to 300 files for a wedding, and 30 versions of one. Files that hang on a record (a contract, an invoice, a bill, a vendor's price or quote) stay there; the wedding's list asks each of those modules which of them this reader may open. The programme as a PDF or a calendar file is a row owned by the function or the wedding, made when it is asked for, and the last one is kept while nothing in it has changed.
- **A hotel's documents** (D-187 §6) are `documents` rows with `owner_type = hotel`, `visibility = internal` and one of `fact_sheet`, `menu`, `beverage_menu`, `floor_plan` or `other`. A replacement is a new row that names the version it follows in `previous_version_id` and takes the next `version_number`; only the latest version of a chain is a live document; a document keeps at most 50 versions, and a hotel holds at most 100 live documents. Removing a document soft-deletes every version of it. The library's routes reach only those five types: a row the hotel owns of any other type is answered 404, as if absent. Access to them and to their expiring links follows permission-matrix §5.3 "Hotel documents", not §5.14's first and last rows. The previous release cannot read the three new types, so a rollback past it soft-deletes the `hotel` documents first.

---

## 17. Module O — Checklists, closure and feedback

Covers the checklist, readiness check and closure records of SPEC §3 and the "feedback" step in the team flowchart (audit GP-29). The same two tables serve function readiness and project closure.

```mermaid
erDiagram
    checklist_templates ||--o{ checklists : instantiates
    checklists ||--o{ checklist_items : contains
    functions ||--o| checklists : readiness
    wedding_projects ||--o| checklists : closure
    documents |o--o{ checklist_items : evidence
    wedding_projects ||--o{ client_feedback : rated_by
    wedding_projects ||--o| wedding_galleries : photos_at
    wedding_projects ||--o| wedding_archivings : put_away_by

    checklist_templates {
        uuid id PK
        string template_key UK "function_readiness, project_closure"
        string entity_type "enum function / project"
        string name
        json items_json "ordered: title, isRequired, ownerName, minutesBefore"
        bool is_active
    }
    checklists {
        uuid id PK
        uuid project_id FK
        uuid template_id FK
        string entity_type "enum function / project"
        uuid function_id FK "nullable: null for the wedding's own"
    }
    checklist_items {
        uuid id PK
        uuid checklist_id FK
        string item_key "nullable; what a closing item is checked against"
        string title
        int position
        bool is_required
        uuid owner_user_id FK "nullable"
        string owner_name "nullable, somebody who is not of AMPM"
        datetime due_at "nullable, a moment somebody chose"
        int minutes_before "nullable, counted from the function"
        string status "enum pending / blocked / done / not_applicable"
        text blocked_reason "nullable"
        uuid completed_by FK "nullable"
        datetime completed_at "nullable"
        int version
        string exception_status "nullable enum asked / allowed / refused / ended"
        text exception_reason "nullable"
        text exception_cover "nullable, what covers for it meanwhile"
        datetime exception_until "nullable"
        uuid exception_asked_by FK "nullable"
        datetime exception_asked_at "nullable"
        text exception_answer "nullable"
        uuid exception_answered_by FK "nullable"
        datetime exception_answered_at "nullable"
        uuids exception_open "what of a closing item was open when somebody asked"
        uuid done_with_item_id FK "nullable, the production item whose test ticked it"
    }
    client_feedback {
        uuid id PK
        uuid project_id FK
        uuid submitted_by_user_id FK
        int overall_rating "1 to 5"
        text comments_text "nullable, what to keep doing"
        bool consent_to_publish
        datetime submitted_at
    }
    wedding_galleries {
        uuid id PK
        uuid project_id FK "unique"
        string url "an https address"
        string note "nullable"
    }
    wedding_archivings {
        uuid id PK
        uuid project_id FK "unique"
        uuid asked_by FK "nullable, who asked to archive it"
        datetime asked_at "nullable"
        uuid refused_by FK "nullable, the Super Admin who said not yet"
        datetime refused_at "nullable"
        string refused_reason "nullable"
        uuid again_by FK "nullable, the Super Admin who let its family read it again"
        datetime again_at "nullable"
        string again_reason "nullable"
    }
```

Notes:

- **Checks before a function, built as (phase 4 slice 1a, D-401).** Migration `20270220000000_checklists` (expand only), which plants AMPM's own list of ten checks. A function is given a copy of the list once; an edit of the template reaches the functions that come after it. A check has an owner on the wedding's team or a typed name, never both, and a time somebody chose or so many minutes before its function starts (noon while that has no time), so it moves with the function. How far a list is was dropped as a column: it is worked out from its items (core `readinessOf`), and `functions.readiness_status` is written with each change of one. `version` counts a check's changes, so a phone that was without a signal is known to have seen an older one. CHECKs hold one owner and one time, the reason to a stuck check, who and when to a done one, and that a required check is never left out.
- **Leave to go live without a check, built as (phase 4 slice 1b, D-402).** Migration `20270221000000_check_exceptions` (expand only): the last exception of a check stands on the check itself, whole or not at all, answered exactly once it is no longer asked, and only of a required check that is still open; what came before it is in the audit log. An allowed one holds until its time: `isExcepted` (core) is asked at that moment wherever it matters, and the job `readiness.exceptions_end` writes it down as ended within five minutes, which puts the function's readiness back.
- **Readiness** (SPEC §7): a function cannot reach `ready` until every `is_required` item is `done` or carries an `exception` with `exception_authorised_by` set to a user holding the readiness-exception permission.
- **The closing list, built as (phase 4 slice 6c, D-427).** Migration `20270305000000_closing_list` (expand only). A wedding has one list with `entity_type` project and at most one row per `item_key`, made with the first write; the eight keys are core's `closingKey`, not a template's. Six are asked of the wedding's records at every reading and once more as it closes: `departures` (nobody who stays is still here), `lost_and_found` (nothing is logged or claimed), `vendors_finished` (every vendor the family chose has `completion_confirmed_at`), `vendors_paid` (no supplier's bill has a rest), `last_invoice` (no milestone is without an invoice) and `final_account` (approved, and says what the records say). `photos_delivered` and `feedback_asked` are ticked by hand. So a done row may count as open again. An exception of these items has no `exception_until`, since a wedding is closed for good; a CHECK keeps the time for a function's checks alone. `exception_open` (migration `20270314000000_leave_for_what_was_open`, D-449) has the ids of what was open when somebody asked: an allowed exception counts only while nothing else is open, and is read as ended otherwise. Closing writes `wedding_projects.closed_at` and `client_access_until`: the end of the last day in India, so many months later as `wedding_day.closing` says; opening it again empties both.
- **After the wedding, built as (phase 4 slice 6d, D-428).** Migration `20270306000000_after_the_wedding` (expand only). `wedding_galleries` is at most one row per wedding: one https address and a line beside it, put in while the wedding is in `closure`. AMPM stores none of the photos, and taking the link away only sets `deleted_at` (D-434, migration `20270308000000_gallery_taken_away`), and the next link takes its place in the same row. `client_feedback` is one row per wedding and person who signs in for the family, written once and never changed: `consent_to_publish` says that AMPM may quote it without names, and is only ever what they ticked. It is written from the start of closing to the end of the time the family can read the wedding. The members of the wedding who may read `closure.client_feedback` do so, and Sales and the Super Admin on every wedding.
- **The end of the three months, built as (phase 4 slice 6e, D-429).** Migration `20270307000000_wedding_archivings` (expand only). A closed wedding stays `closed`: archived is `archived_at` and `archived_by` on it, both or neither. `wedding_archivings` is at most one row per wedding and holds the last asking, the last "not yet" and the last time its family was let in again, each whole or not at all; what came before is in the audit log. Archiving takes the family's members off the wedding (`status` removed, `project_members.archived_at` set), and nothing else: no record is changed or deleted. Letting them read it again brings back exactly those whom archiving took off, moves `client_access_until` and clears `archived_at`; opening the wedding again does the same and forgets what was asked. The job `closing.reading_ends` tells the family `remindDays` before their last day and from the day after it the Project Manager, and once it is asked for the Super Admins. **How long guests' details are kept** (A-17) is counted from the day the wedding was closed, and never goes past 12 months after its last day, which is what the guests' own page tells them.

---

## 18. Module P — Public website content (dormant)

AMPM decided on 25 October 2026 that staff will not edit website content through the app (Q12). The two tables are kept in the model so the decision is reversible, but they are not built; the public website is maintained outside the platform. The original design follows for reference.

```mermaid
erDiagram
    media_assets ||--o{ cms_showcase_items : illustrated_by
    destinations |o--o{ cms_showcase_items : features
    hotels |o--o{ cms_showcase_items : features
    wedding_projects |o--o{ cms_showcase_items : consent_from

    cms_pages {
        uuid id PK
        string slug UK "home, how_it_works, services, about, contact"
        string title
        string status "enum draft / published"
        json sections_json
        string seo_title
        string seo_description
        datetime published_at
    }
    cms_showcase_items {
        uuid id PK
        string title
        text description
        uuid media_asset_id FK
        uuid destination_id FK "nullable"
        uuid hotel_id FK "nullable"
        uuid source_project_id FK "nullable, consent (GP-20)"
        bool is_published
        int sort_order
    }
```

Notes:

- The public website reads only `cms_pages`, published `cms_showcase_items`, `destinations` with `public_visible = true` and `hotels` with `public_showcase = true`, and only their `PUBLIC` fields. The private hotel database is never queried by public pages (BIZ §2.A).
- The enquiry form writes to `leads` (module B); the demo request sets `requested_demo = true`.

---

## 18a. Module Q — Live chat

Added for AMPM's decision that live chat is required alongside tracked requests (Q20). A conversation is a lightweight thread for immediate help; anything that needs an approval history becomes a `client_requests` row, which a message can link to.

```mermaid
erDiagram
    client_accounts ||--o{ conversations : opens
    wedding_projects |o--o{ conversations : about
    users |o--o{ conversations : handled_by
    conversations ||--o{ messages : contains
    client_requests |o--o{ messages : raised_from

    conversations {
        uuid id PK
        uuid account_id FK
        uuid project_id FK "nullable, the wedding it is about; none for a client on no wedding"
        string subject
        string status "enum open / waiting_on_client / closed"
        uuid assigned_user_id FK "nullable"
        datetime last_message_at
        datetime closed_at
    }
    messages {
        uuid id PK
        uuid conversation_id FK
        string sender_type "enum client / staff / system"
        uuid sender_id
        text body
        uuid attachment_document_id FK "nullable"
        uuid client_request_id FK "nullable, unique; the tracked request a client's message became (D-321)"
        datetime read_at
    }
```

Notes:

- A conversation never carries an approval. "Turn into a request" creates a `client_requests` row with the message as its description and links back, so the formal history stays on the request (AMPM's rule that chat and requests are distinguished).
- Staff see conversations for the accounts and projects they may reach; the two family representatives see their own account's conversations, and of those about a wedding the ones about a wedding they are on and still read (permission matrix, note 55; D-448). Messages are CLIENT class on both sides; internal staff notes stay in `comments` with `is_internal`. Built in W4 slice 4a (D-220): `conversations` also carries `topic` (general, hotel or guest: what the permission matrix's subject-limited grants read, Hotel handling hotel conversations and Guest Relations guest ones) with nullable `hotel_id` and `hotel_enquiry_id` for a conversation opened from a hotel or a hotel enquiry of the same account; `messages.attachment_document_id` arrives with attachments (4c).
- **A message becomes a request (2e, D-321).** Whoever may change the conversation can make one of a client's messages a request on that client's wedding, once: the key is unique, and a CHECK keeps it to what a client wrote. A system line in the thread says so. The link is read from a route of its own (`GET …/conversations/:id/requests`), since older phone builds refuse a message with a field they don't know. Nothing in the chat module can reach the approvals module, and a test holds that (AC-37.3).
- Delivery is real time (architecture §0a); unanswered conversations surface on the team dashboard.

---

## 19. Entity index

Phase numbers follow SPEC §11 as adjusted by A-10. "Restricted" lists the fields or tables that the permission matrix guards server-side.

| Entity | Module | Phase | Purpose | Restricted or sensitive |
|---|---|---|---|---|
| users | A | 1 | Staff, client and demo logins | password_hash, mfa_secret_ref |
| roles, permissions, role_permissions, user_roles | A | 1 | Role-based access | — |
| grantable_capabilities, role_grants, permission_sets, permission_set_grants, role_permission_sets | A | 1 | Dynamic RBAC: Super-Admin custom roles and permission sets (D-036) | — |
| project_members | A | 2 | Per-wedding staff and client membership | — |
| auth_tokens | A | 1 | Invites, resets, OTP | token_hash |
| notifications, notification_preferences | A | 1 | Delivery log and preferences | recipient_address (an external recipient's, until sent) |
| audit_events | A | 1 | Append-only change history | — |
| configurations | A | 1 | Thresholds, labels, escalation rules | — |
| retention_proposals | A | 3 | What was kept long enough, and who agreed that it goes or stays (D-395) | — |
| provider_key_sets | A | 4 | The providers' keys pasted on the Developer page (D-436) | sealed (SECRET) |
| update_jobs, server_reports | A | 4 | Updates asked for on the Developer page, and what the server reports (D-437) | — |
| import_jobs | A | 1 | Spreadsheet imports for hotels, hotel rooms and venues, guests, vendors | plan_json (a hotel import preview's values, or the rows of a family's file) |
| lead_sources, leads, lead_activities | B | 1 | Enquiry pipeline and follow-up | — |
| demo_requests | B | 1 | The website's demo requests and the code each waits for (D-442) | code_hmac (SECRET); phone, email until the request ends |
| client_accounts, account_contacts | B | 1 | Client account and family contacts | internal_notes |
| plans, plan_modules | B | 1 | Packages and module entitlements | — |
| subscriptions | B | 1 | Trial and paid hotel-discovery access | — |
| service_types, service_agreements | B | 1 | Paid services beyond the subscription | fee set by AMPM |
| payment_milestones | B | 2 | What a wedding's client pays AMPM, part by part | waive_reason |
| payments | B | 1 | Inbound and outbound money movements | outbound rows |
| destinations | C | 1 | Destination catalogue | — |
| hotels | C | 1 | Hotel profile | internal_rating, internal_notes |
| hotel_contacts | C | 1 | Hotel sales contacts | whole table |
| hotel_room_categories, hotel_venues | C | 1 | Inventory and event spaces | — |
| hotel_rate_cards, hotel_rate_items | C | 1 | Indicative commercials | source, internal_notes |
| hotel_verifications | C | 1 | Freshness of each field group | — |
| hotel_wedding_references | C | 1 | Past weddings at the hotel | consent required |
| saved_hotels | C | 1 | Client shortlist | — |
| hotel_info_requests, hotel_info_request_events | C | 1 | Hotel information form requests, their links and their history (D-188) | token_hash; recipient_name, recipient_email |
| hotel_info_request_people, hotel_info_request_challenges, hotel_info_request_consents | C | 1 | The hotel form's people, their code challenges and sessions, and their consents (D-189) | people's names, designations and phones; the claims; code_hmac, destination_hash, session_token_hash; ip_address, user_agent |
| hotel_info_request_sections, hotel_info_request_revisions, hotel_info_request_corrections | C | 1 | The hotel form's shared draft, its submitted revisions and the corrections asked for after a submit (D-190) | the contacts in answers_json; message |
| hotel_info_request_files | C | 1 | The hotel form's uploads: fact sheets, menus, floor plans and photos (D-197) | original_name, caption; storage_key |
| hotel_enquiries | D | 1 | Assistance requests and consultancy | notes_internal |
| hotel_enquiry_events | D | 1 | Enquiry timeline | internal_only rows |
| site_visits | D | 1 | Scheduled visits | outcome_internal |
| hotel_proposals, hotel_proposal_lines | D | 1 | Negotiated offers shown to the client | internal_total_amount |
| booking_milestones | D | 1 | Hold, contract, advance, confirmation | — |
| wedding_projects | E | 2 | Parent of all wedding records | internal_notes |
| project_hotels, external_venues | E | 2 | Venues used by the wedding | external venue contacts |
| wedding_changes | E | 2 | Large changes and who looks again at them | none |
| function_types, functions | F | 2 | Events within the wedding | internal_notes |
| function_programme_items | F | 2 | Shared programme | — |
| run_of_show_items | F | 4 | Internal cue sheet with actual times | whole table |
| run_of_show_versions | F | 4 | The cue sheet as each version was sent to the crew | whole table |
| budget_categories, budget_lines | G | 2 | Estimate, approved, actual; internal cost | internal_cost_estimate, internal_cost_actual, internal_notes |
| cost_entries | G | 2 | Internal actual costs | whole table |
| contracts | G | 2 | Client, vendor and hotel contracts | vendor and hotel rows |
| invoices | G | 2 | AMPM's invoices to clients, and the ones hotels and vendors send AMPM | received rows |
| project_final_accounts | G | 4 | Closure reconciliation | cost and margin totals |
| vendor_categories, vendors, vendor_category_links | H | 2 | Vendor master | contacts, internal_rating, internal_notes, bank details |
| vendor_availability | H | 2 | Verified availability windows | — |
| vendor_assignments | H | 2 | Options, decisions, delivery per wedding | internal_notes |
| vendor_quotes | H | 2 | Raw quotes to AMPM | whole table |
| vendor_proposals | H | 2 | Versioned proposals to the client | internal_cost |
| vendor_deliverables | H | 2 | Delivery tracking and acceptance | — |
| artist_bookings | H | 4 | Performers, slots, riders | fee_internal |
| production_items | H | 4 | Sound, light, stage, tents, effects | — |
| design_items, design_versions | I | 2 | Versioned creative work | — |
| comments | I | 2 | Threads on designs, proposals, requests, tasks, incidents | is_internal rows |
| client_requests | I | 2 | Questions, change requests, support | — |
| approvals, approval_decisions | I | 2 | Version-locked decisions | — |
| invitations, invitation_versions | J | 2 | Save-the-dates and invitations (AM-12) | — |
| invitation_batches, invitation_recipients | J | 3 | An invitation's sending, and one message for each household | — |
| family_groups | J | 3 | Invited households | internal_notes |
| guests | J | 3 | One row per person | allergies_text, accessibility_needs, internal_notes |
| guest_function_attendance | J | 3 | Attendance per guest per function | — |
| function_check_ins | J | 4 | Who came into a function, and when | — |
| wedding_guest_settings | J | 3 | How one wedding asks its guests | — |
| guest_calls | J | 3 | One call to a household that had not answered | note |
| rsvp_tokens, rsvp_responses | J | 3 | Tokenised links and submission log | token_hash |
| guest_sessions | J | 3 | A guest's short session on a link | session_token_hash |
| guest_support_requests | J | 3 | Guests who need the team | — |
| room_blocks | K | 3 | Rooms held per hotel, category, dates | internal_rate_amount |
| room_allocations, room_allocation_occupants | K | 3 | Rooming list | — |
| rooming_lists | K | 3 | The list of its rooms a hotel was given | — |
| household_stays | K | 3 | Whether a household needs a room, and what it wishes | — |
| travel_segments, travel_segment_guests | K | 3 | Arrivals and departures, and who is on each | — |
| vehicles, transfers, transfer_passengers | K | 3 | Transport planning and manifests | driver_phone |
| guest_departures | K | 4 | Closure evidence of departures | — |
| lost_and_found_items | K | 4 | Items logged on site | — |
| menus, menu_versions, menu_items | L | 3 | Versioned menus | plate_price, budget_line_id |
| menu_headcounts | L | 3 | The numbers of a function given to the hotel or a caterer | — |
| tasks, task_dependencies | M | 2 | Accountability and milestones | — |
| staff_assignments | M | 4 | On-site rosters | — |
| incidents | M | 4 | Event-day issues and escalation | whole table by default |
| incident_updates | M | 4 | What was said and done about an incident, line by line | whole table |
| incident_photos | M | 4 | What was photographed of an incident | whole table |
| phone_changes | M | 4 | What became of changes a phone made without a signal | request, message |
| documents, document_access_links | N | 1 | Files with versions and expiring links | storage_key |
| media_assets | N | 1 | Images and videos with rights | storage_key |
| identity_documents | N | 3 | Conditional identity capture | whole table |
| checklist_templates, checklists, checklist_items | O | 4 | Readiness and closure | — |
| client_feedback | O | 4 | Post-wedding feedback | — |
| wedding_galleries | O | 4 | Where a family's photos and film are | — |
| wedding_archivings | O | 4 | Asking to put a closed wedding away, and letting its family read it again | — |
| cms_pages, cms_showcase_items | P | dormant | Public website content, not built (Q12) | — |
| conversations, messages | Q | 1 | Live chat threads and messages (Q20) | — |

Count: 127 tables (including join tables, two of them dormant), against 35 rows in SPEC §4.

---

## 20. Coverage against the audit

### 20.1 Records named in SPEC §3 that §4 did not model (audit §7.1)

| Module in SPEC §3 | Missing record | Now modelled as |
|---|---|---|
| CRM/subscriptions | plan/package | `plans`, `plan_modules` |
| Hotel intelligence | inventory snapshot, rates | `hotel_rate_cards`, `hotel_rate_items`, `hotel_room_categories.room_count` |
| Hotel consultancy | response, negotiation, site visit, hotel proposal, booking milestone | `hotel_enquiry_events`, `site_visits`, `hotel_proposals`, `hotel_proposal_lines`, `booking_milestones` |
| Budget/finance | budget category, quote, cost entry | `budget_categories`, `vendor_quotes`, `cost_entries` |
| Functions | schedule, checklist | `function_programme_items`, `checklists`, `checklist_items` |
| Creative/approvals | design brief, comment, change request | `design_items.brief_text`, `comments`, `client_requests` |
| Vendors | vendor category, portfolio | `vendor_categories`, `media_assets` (owner_type vendor) |
| Invitations/RSVP | invitation, recipient, family group | `invitations`, `invitation_versions`, `invitation_batches`, `invitation_recipients`, `family_groups` |
| Rooms/logistics | vehicle, request/ticket | `vehicles`, `guest_support_requests` |
| Food/entertainment/production | artist booking, technical rider, production item, readiness check | `artist_bookings`, `artist_bookings.technical_rider_document_id`, `production_items`, `checklist_items` |
| Tasks/risk | dependency, staff assignment | `task_dependencies`, `staff_assignments` |
| Closure | departure record, lost-and-found, vendor completion, final account | `guest_departures`, `lost_and_found_items`, `vendor_assignments.completion_confirmed_at`, `project_final_accounts` |
| Administration | notification, configuration | `notifications`, `configurations` |

### 20.2 Audit gaps and ambiguities resolved by this draft

| Finding | Resolution |
|---|---|
| GP-1 entitlement resolution | §4 notes and permission matrix §3 |
| GP-2 trial mechanics | `subscriptions.status = trial`, `trial_ends_at`, `plans.trial_days` |
| GP-3 plans and module mapping | `plans`, `plan_modules` |
| GP-5 hotel-assistance commercial flow | `service_agreements.hotel_enquiry_id`, `service_types` |
| GP-6 milestone payments | `payment_milestones`, `payments.purpose = milestone` |
| GP-8 hotel prices | `hotel_rate_cards`, `hotel_rate_items` |
| GP-9 availability | per-enquiry, `hotel_verifications.field_group = availability` |
| GP-10 saved hotels | `saved_hotels` |
| GP-11 room blocks | `room_blocks` |
| GP-12 one hotel per wedding | `project_hotels`, `external_venues`, `functions.venue_kind` |
| GP-13 guest atomic unit | `guests` per person, `family_groups`, occupants and passengers per guest |
| GP-14 change requests | `client_requests` type change_request |
| GP-15 messaging | `client_requests` type question plus `comments` (A-20) |
| GP-16 missing entities | §20.1 |
| GP-17 payment direction, invoice split | `payments.direction`, `invoices.direction` |
| GP-18 GST | none kept: invoices are made in AMPM's accounts software (Q16, D-325) |
| GP-19 missing statuses | every status enumeration is listed on its table; transitions are in permission matrix §7 |
| GP-20 media rights | `media_assets.rights_status`, consent references |
| GP-21 vendor availability | `vendor_availability` |
| GP-22 bulk import | `import_jobs` |
| GP-23 CMS | `cms_pages`, `cms_showcase_items` (A-12) |
| GP-24 dietary data | `guests.dietary_preference`, `allergies_text`, `menu_headcounts` |
| GP-25 guest list ownership | `guests.source`, `family_groups.invited_by_contact_id`; rights in permission matrix |
| GP-26 client-side users | `project_members` client roles, `can_view_finance`, `can_approve` |
| GP-27 pre-project linking | `project_id` back-fill on `saved_hotels`, `hotel_enquiries`, `service_agreements` |
| GP-29 feedback and archive | `client_feedback`, `wedding_projects.archived_at` |
| GP-30 staffing | `staff_assignments` |
| GP-31 authentication | `users` auth fields, `auth_tokens` (A-13) |
| GP-32 notifications | `notifications`, `notification_preferences` |
| GP-41 Aadhaar | `identity_documents.document_type` excludes Aadhaar (A-8) |
| GP-44 retention | `retention_class`, `retention_until`, `client_access_until` (A-17) |
| AM-1 RSVP link model | `rsvp_tokens` per family group (A-7) |
| AM-2 function venue | `functions.venue_kind` with two optional foreign keys |
| AM-3 status versus readiness | two fields (A-26) |
| AM-5 room capacity | `room_count` and `max_occupancy` (A-27) |
| AM-7 multiple approvers | `approvals.required_decisions`, `approval_decisions` |
| AM-8 demo separation | `is_demo` and `demo_visible` flags (A-28) |
| AM-9 subscription scope | per account (A-29) |
| AM-13 time zones | `wedding_projects.timezone` |
| AM-14 tenancy | single tenant (A-30) |
| AM-15 consultation and questionnaire | `lead_activities.activity_type`, `questionnaire_json` |

Not resolved by a data model (they are policy or platform decisions): GP-4 recurring billing scope, GP-7 refunds, GP-28 calendar sync (the calendar and its link for a phone are built, D-341; a two-way sync is not), GP-33 to GP-40 non-functional and compliance items, GP-42 and GP-43 hosting.

---

## 21. Open modelling questions for review

These are design choices a reviewer should confirm; each has a default in the draft.

1. **Client-visible actuals.** `budget_lines.actual_amount` is client-visible by default. If AMPM prefers clients to see only approved amounts and invoices, drop the CLIENT marker (Q4).
2. **Vendor contacts after selection.** Vendor phone and email are restricted, until AMPM shows one to the family of one wedding: `vendor_assignments.share_contact`, built with 4f (D-335) (Q4, Q22).
3. **Guest contact details to the client.** The client sees guest names, phones and emails because the family supplied them. Confirm this holds when AMPM adds guests on the family's behalf (Q7).
4. **Comments table scope.** One polymorphic `comments` table serves designs, proposals, menus, requests, tasks, incidents and enquiries. Splitting it per entity is cleaner for indexing but multiplies code; the draft keeps one table with a type check constraint. Built in W5 slice 5d (D-228) for the thread on a hotel proposal, with `hotel_proposal` added to `entity_type` (a PostgreSQL enum, which is the type check).
5. **Demo hotels.** Demo accounts see real hotels flagged `demo_visible` with rate items masked. If AMPM prefers invented sample hotels, seed them as `hotels` rows with `status = inactive` and `demo_visible = true` (A-28).
6. **Audit granularity.** Restricted-field reads are audited for identity documents and internal cost. Auditing every read of every restricted field is possible but noisy; confirm the list in permission matrix §9.
7. **Partitioning.** `audit_events` and `notifications` are partitioned monthly from day one, and a daily job keeps the coming six months' partitions in place (§3, partition maintenance); `guest_function_attendance` is indexed by project and function. Revisit if volumes exceed A-15.
