# AMPM Platform — Field Matrix

**Status:** DRAFT v0.1, generated 2026-12-31 from [data-model.md](data-model.md) by `docs/tools/field_matrix_build.py`. Do not edit by hand; change the data model or `docs/tools/field_rules.py` and rebuild.
**Companions:** [requirements-audit.md](requirements-audit.md) (Q numbers), [data-model.md](data-model.md) (assumptions A-1 to A-30), [permission-matrix.md](permission-matrix.md) (role codes, visibility classes, assumptions P-1 to P-11).
**Spreadsheet version:** [field-matrix.csv](field-matrix.csv) has the same rows for filtering.

Implements the pattern in SPEC §5: for every field, its type and validation, options, who edits it, its visibility, when it becomes required, and its automation and report impact. Every field of every table in the data model appears here; standard columns (`created_at`, `created_by`, `updated_at`, `updated_by`, `deleted_at`) are omitted because data-model.md §1 defines them once for all tables.

## 0. How to read

- **Edited by** uses the role codes of permission-matrix.md §2: SA, SM, HT, PM, CD, VC, RG, HL, FA for staff; CO, CA, CV for client users; GU for a guest token; DP for a demo prospect; SYS for the system. **(a)** means on assigned weddings only. "SYS (acting user)" means the field records whoever performed the action and is never typed in.
- **Visibility** is the field's class from permission-matrix.md §4: PUBLIC, CLIENT, INTERNAL, RESTRICTED-NOTES, RESTRICTED-FINANCE, RESTRICTED-CONTACT, RESTRICTED-BANK, SENSITIVE-GUEST, RESTRICTED-IDENTITY, SECRET. A qualifier such as "CLIENT when shared" means the class applies only once the owning record is shared; before that the field is INTERNAL.
- **Required** says when a value must exist: *At creation* (the record cannot be saved without it), *Before <state>* (the transition is refused without it), *System* (set by the platform), or *Optional*. This is how BIZ rule 2 and SPEC §5 ("avoid making all fields mandatory at project creation") are honoured: requiredness attaches to the stage that needs the value.
- **Automation and report impact** names the job, notification, recalculation or report that the field drives. "—" means the field is stored and displayed only.
- **Assumptions** on each table header tie the choices to the audit questions (Q) through the assumption registers (A, P).

Global conventions that apply to every row: money is `numeric(14,2)` with a sibling currency defaulting to INR (A-16, Q16); timestamps are UTC and displayed in the project time zone (A-16); soft delete only, with physical deletion by retention jobs (A-17, Q17); restricted and secret fields are never serialised to a principal outside their class (SPEC §4 security note).

## 1. Summary

| Module | Tables | Fields | Required at creation | Client or public visible | Restricted, sensitive or secret |
|---|---|---|---|---|---|
| A — Identity, access and administration | 26 | 184 | 80 | 10 | 8 |
| B — CRM, subscriptions and commercial agreements | 16 | 183 | 64 | 92 | 28 |
| C — Hotel intelligence | 19 | 283 | 84 | 117 | 33 |
| D — Hotel consultancy | 6 | 76 | 28 | 68 | 3 |
| E — Wedding project | 4 | 49 | 17 | 28 | 3 |
| F — Functions, programme and run-of-show | 5 | 58 | 22 | 30 | 1 |
| G — Budget and finance | 7 | 88 | 30 | 52 | 31 |
| H — Vendors, artists and production | 10 | 125 | 38 | 44 | 19 |
| I — Creative, approvals and client requests | 6 | 66 | 31 | 58 | 0 |
| J — Invitations, guests and RSVP | 14 | 167 | 62 | 19 | 7 |
| K — Rooms, travel and transport | 12 | 116 | 60 | 58 | 5 |
| L — Menus and food service | 4 | 45 | 27 | 22 | 0 |
| M — Tasks, staffing and incidents | 8 | 81 | 34 | 0 | 41 |
| N — Documents, media and identity documents | 4 | 65 | 30 | 0 | 22 |
| O — Checklists, closure and feedback | 6 | 58 | 15 | 11 | 0 |
| P — Public website content (dormant) | 2 | 17 | 8 | 17 | 0 |
| Q — Live chat | 2 | 16 | 6 | 16 | 0 |
| **Total** | **151** | **1677** | **636** | **642** | **201** |

Fields by visibility class: INTERNAL 770, CLIENT 609, Other (per record, recipient or parent) 64, RESTRICTED-NOTES 64, RESTRICTED-FINANCE 64, PUBLIC 33, RESTRICTED-CONTACT 30, SECRET 18, RESTRICTED-IDENTITY 17, RESTRICTED-BANK 4, SENSITIVE-GUEST 4.

---

## 2. Module A — Identity, access and administration

### `users`

Created at stage: **Account setup** · Default editor: SA; SM and PM (a) for client logins · Default visibility: INTERNAL · Assumptions: A-13 (Q13), P-6 (Q13)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `user_type` | one of the listed options; fixed at creation | staff, client, demo | SA; SM and PM (a) for client logins | INTERNAL | At creation | — |
| `name` | string, up to 255 characters |  | SA; SM and PM (a) for client logins | INTERNAL | At creation | — |
| `email` (unique) | valid email address, stored lowercase; unique |  | SA; SM and PM (a) for client logins | INTERNAL | At creation | Invite or activation email on creation |
| `phone` | E.164 format, default +91; required when OTP is enabled |  | SA; SM and PM (a) for client logins | INTERNAL | Optional | — |
| `status` | one of the listed options | invited, active, disabled, locked | SA; SM and PM (a) for client logins | INTERNAL | At creation | disabled or locked refuses sign-in at once and revokes sessions |
| `identity_subject` (unique) | string, up to 255 characters; the token subject: ampm:<id> (D-142); null until activated |  | SA; SM and PM (a) for client logins | INTERNAL | Optional | — |
| `mfa_enabled` | true or false; mandatory true for staff (A-13); set when the authenticator is confirmed |  | SYS; must be true for staff before first sign-in | INTERNAL | At creation for staff | — |
| `last_login_at` | timestamp (UTC) |  | SYS | INTERNAL | System | Inactive accounts reported for review |
| `password_hash` | Argon2id PHC string; 12 to 128 character passwords |  | SYS | SECRET | Optional | — |
| `password_changed_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `totp_secret_enc` | AES-256-GCM under AUTH_ENCRYPTION_KEY |  | SYS | SECRET | Optional | Sealed again with the new key after that one is changed (D-480) |
| `totp_pending_enc` | string, up to 255 characters; SECRET; a secret shown for enrolment, not yet confirmed |  | SYS | SECRET | Optional | Cleared when the authenticator is confirmed |
| `totp_confirmed_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `totp_last_step` | integer, 0 or more; the step of the last accepted code; never accepted twice |  | SA; SM and PM (a) for client logins | INTERNAL | Optional | — |
| `failed_codes` | integer, 0 or more; consecutive wrong authenticator or recovery codes; twenty lock the account |  | SYS | INTERNAL | Optional | Twenty wrong codes in a row lock the account; only a correct code clears it |
| `welcomed_at` | timestamp (UTC); when a colleague put their welcome away (D-476); null while it stands on their Home |  | SYS | INTERNAL | System | The welcome on a new colleague's Home goes, on every device (D-476) |

### `user_recovery_codes`

Created at stage: **System** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: A-13 (Q13), D-142

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `user_id` (FK) | references see data model |  | SYS | INTERNAL | At creation | — |
| `code_hash` | HMAC-SHA256 of the normalised code; ten issued when the authenticator is confirmed |  | SYS | SECRET | At creation | — |
| `key_number` | 1 or higher: the number of the encryption key the code is hashed with (D-480) |  | SYS | INTERNAL | Optional | — |
| `used_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | Single use; a used code is refused |

### `roles`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `role_key` (unique) | lowercase snake_case; unique; super_admin, sales, hotel_team, project_manager, creative, vendor_coordinator, rsvp_team, hospitality, finance |  | SA | INTERNAL | At creation | — |
| `name` | string, up to 255 characters |  | SA | INTERNAL | At creation | — |
| `is_system` | true or false |  | SA | INTERNAL | Optional | System roles cannot be deleted or renamed |

### `permissions`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `permission_key` (unique) | module.resource.action with optional :assigned or :own suffix; unique |  | SA | INTERNAL | At creation | — |
| `description` | string, up to 255 characters |  | SA | INTERNAL | Optional | — |

### `role_permissions`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL · unique pair

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `role_id` (FK) | references roles |  | SA | INTERNAL | At creation | Change recomputes effective permissions; audited |
| `permission_id` (FK) | references permissions |  | SA | INTERNAL | At creation | — |

### `user_roles`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL · unique pair

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `user_id` (FK) | references see data model |  | SA | INTERNAL | At creation | — |
| `role_id` (FK) | references roles |  | SA | INTERNAL | At creation | Change recomputes effective permissions; audited |

### `grantable_capabilities`

Created at stage: **Configuration** · Default editor: SYS · Default visibility: INTERNAL · code-generated from packages/policy capabilities.json (D-036); not hand-edited

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `capability_key` (unique) | module.resource.action:scope, with #<condition-signature> when conditioned; unique |  | SYS | INTERNAL | At creation | — |
| `module` | string, up to 255 characters |  | SYS | INTERNAL | At creation | — |
| `resource` | string, up to 255 characters |  | SYS | INTERNAL | At creation | — |
| `action` | string, up to 255 characters |  | SYS | INTERNAL | At creation | — |
| `scope` | one of the listed options | all, assigned, own | SYS | INTERNAL | At creation | — |
| `conditions` | valid JSON matching the registered schema; packages/policy Condition[]; empty is a plain grant |  | SYS | INTERNAL | Optional | — |
| `source_roles` | valid JSON matching the registered schema; the StaffRole codes that hold this grant, for the class ceiling |  | SYS | INTERNAL | Optional | — |
| `is_staff_only` | true or false |  | SYS | INTERNAL | Optional | — |
| `is_escalation_locked` | true or false; role/account admin and identity: never assignable to a custom role |  | SYS | INTERNAL | Optional | Escalation-locked capabilities are never offered to a custom role |
| `label` | string, up to 255 characters |  | SYS | INTERNAL | At creation | — |

### `permission_sets`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `set_key` (unique) | lowercase snake_case; unique |  | SA | INTERNAL | At creation | — |
| `name` | string, up to 255 characters |  | SA | INTERNAL | At creation | — |
| `description` | string, up to 255 characters |  | SA | INTERNAL | Optional | — |
| `is_system` | true or false |  | SA | INTERNAL | Optional | System sets cannot be deleted or renamed |

### `role_grants`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL · unique pair

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `role_id` (FK) | references roles |  | SA | INTERNAL | At creation | Change recomputes effective permissions; audited; revokes sessions |
| `grantable_capability_id` (FK) | references see data model |  | SA | INTERNAL | At creation | — |
| `created_by` | UUID; who granted it |  | SA | INTERNAL | Optional | — |

### `permission_set_grants`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL · unique pair

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `permission_set_id` (FK) | references see data model |  | SA | INTERNAL | At creation | — |
| `grantable_capability_id` (FK) | references see data model |  | SA | INTERNAL | At creation | — |
| `created_by` | UUID |  | SA | INTERNAL | Optional | — |

### `role_permission_sets`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL · unique pair

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `role_id` (FK) | references roles |  | SA | INTERNAL | At creation | Change recomputes effective permissions; audited; revokes sessions |
| `permission_set_id` (FK) | references see data model |  | SA | INTERNAL | At creation | — |
| `created_by` | UUID |  | SA | INTERNAL | Optional | — |

### `project_members`

Created at stage: **Project setup** · Default editor: SA; PM (a); SM for client members · Default visibility: CLIENT · Assumptions: A-5 (Q5), P-2 (Q5) · unique on project_id and user_id

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | SA; PM (a); SM for client members | CLIENT | At creation | — |
| `user_id` (FK) | references see data model |  | SA; PM (a); SM for client members | CLIENT | At creation | — |
| `project_role` | one of the listed options; (A-5 changed by Q5: two per wedding, one per side) | project_lead, staff, client_representative | SA; PM (a); SM for client members | CLIENT | At creation | Drives project-scoped permissions; change audited |
| `client_side` | one of the listed options; for client representatives (Q5) | bride, groom | SA; PM (a); SM for client members | CLIENT | Optional | — |
| `can_view_finance` | true or false; configuration, true for representatives pending Q4 |  | SA; PM (a); SM for client members | CLIENT | Optional | Gates the client finance serialisers (P-2) |
| `can_approve` | true or false; configuration, true for representatives |  | SA; PM (a); SM for client members | CLIENT | Optional | Gates approval decisions and vendor selections |
| `can_read_identity` | only for a role that opens identity documents once it is let: RG (P-5) |  | SA | INTERNAL | Optional | Opens the guests' identity documents on this wedding from the next request; reset when they leave the team; audited (D-392) |
| `status` | one of the listed options | invited, active, removed | SA; PM (a); SM for client members | CLIENT | At creation | removed revokes access at once, and ends a representative's sign-in unless it is the client's own or another wedding needs it (D-309); set for the family as a Super Admin archives the wedding after client_access_until (A-23, D-429) |
| `invited_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `accepted_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `archived_at` | timestamp (UTC); nullable; taken off as the wedding was archived, so it can be put back (D-429) |  | SYS | INTERNAL | System | Set as the wedding is archived, so that exactly those are put back when its family may read it again (D-429) |

### `auth_tokens`

Created at stage: **System** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: A-13 (Q13)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `user_id` (FK) | references see data model |  | SYS | INTERNAL | At creation | — |
| `purpose` | one of the listed options; (D-341) | invite, password_reset, otp, magic_link, sign_in_challenge, calendar_feed | SYS | INTERNAL | At creation | — |
| `token_hash` | string, up to 255 characters |  | SYS | SECRET | At creation | — |
| `expires_at` | invite 7 days; password reset 1 hour; OTP 5 minutes; the website's way into a demo 10 minutes (D-442); calendar link 90 days after it was last asked for (D-341) |  | SYS | INTERNAL | System | Refused after expiry |
| `used_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | Single use; a used token is refused. A calendar link is used many times: set when it is ended (D-341) |
| `attempts` | integer, 0 or more; wrong answers against a sign-in challenge; five burn it |  | SYS | INTERNAL | Optional | — |

### `notifications`

Created at stage: **System** · Default editor: SYS · Default visibility: Recipient only · Assumptions: A-11 (Q11)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | Recipient only | System | — |
| `recipient_type` | one of the listed options | user, guest, external | SYS | Recipient only | At creation | — |
| `recipient_id` | references users (user), the guest token (guest), or the record the message is about, such as a hotel_info_requests row (external) |  | SYS | Recipient only | At creation | — |
| `channel` | one of the listed options; (A-11) | in_app, email, whatsapp, sms, push | SYS | Recipient only | At creation | — |
| `template_key` | string, up to 255 characters |  | SYS | Recipient only | At creation | — |
| `entity_type` | string, up to 255 characters |  | SYS | Recipient only | Optional | — |
| `entity_id` | UUID |  | SYS | Recipient only | Optional | — |
| `status` | one of the listed options | queued, sent, delivered, failed, read | SYS | Recipient only | At creation | Delivery webhooks update the status; failed sends retry per channel policy |
| `provider_ref` | provider message identifier |  | SYS | Recipient only | Optional | — |
| `sent_at` | timestamp (UTC) |  | SYS (when the action happens) | Recipient only | System | — |
| `delivered_at` | timestamp (UTC) |  | SYS (when the action happens) | Recipient only | System | — |
| `data` | valid JSON matching the registered schema; server-only render variables e.g. the activation link (5.2); cleared as the row leaves queued, except a WhatsApp message's, sealed until Meta reports on it or a day has passed (D-439); never in a view |  | SYS | Recipient only | Optional | — |
| `recipient_address` | an email address for email, an E.164 mobile for SMS; set for, and only for, an external recipient |  | SYS | RESTRICTED-CONTACT | System, for recipient_type external | Cleared with data when the row leaves queued: sent, failed, or dead-lettered (failPermanently); never in a view, and no feed lists an external row |
| `reply_to` | valid email address |  | SYS | INTERNAL | Optional | The email's Reply-To (hotel-form email: configurations hotel_form.policy replyTo); cleared with data when the row leaves queued |

### `notification_preferences`

Created at stage: **User self-service** · Default editor: Owner user · Default visibility: Owner only

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | Owner only | System | — |
| `user_id` (FK) | references see data model |  | Owner user | Owner only | At creation | — |
| `event_type` | string, up to 255 characters |  | Owner user | Owner only | At creation | — |
| `channel` | string, up to 255 characters |  | Owner user | Owner only | At creation | — |
| `enabled` | true or false |  | Owner user | Owner only | At creation | — |

### `push_tokens`

Created at stage: **System** · Default editor: SYS · Default visibility: Not shown · Assumptions: D-245

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | Not shown | System | — |
| `user_id` (FK) | references see data model |  | SYS | Not shown | At creation | — |
| `session_id` (FK) | references see data model; the session it was registered on (D-245); null once that row is reaped |  | SYS | Not shown | Optional | The session it was registered on; null once that row is reaped |
| `token` (unique) | Expo's token of the phone app; unique; never logged, never in a view |  | SYS | Not shown | At creation | Moves to whoever registers the phone last; deleted when Expo says the app is gone |
| `platform` | one of the listed options | ios, android | SYS | Not shown | At creation | — |
| `created_at` | timestamp (UTC) |  | SYS (when the action happens) | Not shown | System | — |
| `registered_at` | timestamp (UTC) |  | SYS (when the action happens) | Not shown | At creation | Set each time the phone registers |

### `push_tickets`

Created at stage: **System** · Default editor: SYS · Default visibility: Not shown · Assumptions: D-245 · deleted once its receipt is read

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | Not shown | System | — |
| `ticket_ref` (unique) | Expo's id of an accepted push; unique |  | SYS | Not shown | At creation | — |
| `push_token_id` (FK) | references see data model |  | SYS | Not shown | At creation | — |
| `sent_at` | timestamp (UTC) |  | SYS (when the action happens) | Not shown | At creation | — |

### `audit_events`

Created at stage: **System** · Default editor: SYS (append-only; never updated or deleted) · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `actor_user_id` (FK) | references users |  | SYS (acting user) | INTERNAL | System | — |
| `actor_type` | one of the listed options | user, guest_token, system | SYS (append-only; never updated or deleted) | INTERNAL | At creation | — |
| `actor_ref` | hir:<requestId>/person:<personId>, or hir:<requestId>/challenge:<challengeId> before a person exists; record ids only |  | SYS | INTERNAL | System, for a hotel-form contributor (actor_type guest_token) | Null for staff and the System (CHECK audit_events_actor_ref_guest_only); on every monthly partition, and inherited by each one created later |
| `action` | one of the listed options | create, update, delete, approve, share, export, restricted_read | SYS (append-only; never updated or deleted) | INTERNAL | At creation | — |
| `entity_type` | string, up to 255 characters |  | SYS (append-only; never updated or deleted) | INTERNAL | At creation | — |
| `entity_id` | UUID |  | SYS (append-only; never updated or deleted) | INTERNAL | At creation | — |
| `project_id` | references wedding_projects; denormalised |  | SYS (append-only; never updated or deleted) | INTERNAL | Optional | Project-scoped history for PM (a) |
| `before_json` | valid JSON; restricted and secret fields masked before storage; a hotel-form contributor's image keeps only ids, changed field names and masked values (D-189) |  | SYS (append-only; never updated or deleted) | INTERNAL | Optional | — |
| `after_json` | valid JSON; restricted and secret fields masked before storage; a hotel-form contributor's image keeps only ids, changed field names and masked values (D-189) |  | SYS (append-only; never updated or deleted) | INTERNAL | Optional | — |
| `ip_address` | string, up to 255 characters |  | SYS (append-only; never updated or deleted) | INTERNAL | Optional | — |
| `occurred_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |

### `configurations`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `config_key` (unique) | lowercase snake_case; unique; e.g. hotel.verification_policy, weddings.large_changes |  | SA | INTERNAL | At creation | — |
| `value_json` | valid JSON matching the schema registered for config_key |  | SA | INTERNAL | At creation | Takes effect on the next job run or request; change audited |
| `scope` | one of the listed options | global, project | SA | INTERNAL | At creation | — |
| `scope_id` | references wedding_projects when scope is project |  | SA | INTERNAL | Optional | — |

### `import_jobs`

Created at stage: **Any (import)** · Default editor: SA; HT (hotels, rooms, venues and rates); VC (vendors); RG and PM (a) (guests) · Default visibility: INTERNAL · Assumptions: A-9 (Q9), GP-22, D-181, D-184

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `import_type` | one of the listed options; the staff hotel imports store their kind as hotels, hotel_rooms, hotel_venues or hotel_rates | hotels, guests, vendors, hotel_rooms, hotel_venues, hotel_rates | SA; HT (hotels, rooms, venues and rates); VC (vendors); RG and PM (a) (guests) | INTERNAL | At creation | — |
| `project_id` | references wedding_projects; required when import_type is guests |  | SA; HT (hotels, rooms, venues and rates); VC (vendors); RG and PM (a) (guests) | INTERNAL | At creation for guest imports | — |
| `file_document_id` (FK) | references documents; null for the staff hotel imports |  | SA; HT (hotels, rooms, venues and rates); VC (vendors); RG and PM (a) (guests) | INTERNAL | At creation for guest and vendor imports; null for the staff hotel imports, which keep no file (D-181) | — |
| `status` | one of the listed options; a hotel import preview stays validating until imported by its id (D-181) | uploaded, validating, failed, applied | SA; HT (hotels, rooms, venues and rates); VC (vendors); RG and PM (a) (guests) | INTERNAL | At creation | Staff hotel imports (D-181): a preview is stored validating, or failed when no row is valid; importing it by its id, by its uploader within 24 hours and once, makes it applied, and a newer preview of the kind by the same uploader supersedes it. Guest and vendor imports validate in a worker. applied writes rows plus audit events; failed keeps the error report |
| `row_count` | integer, 0 or more |  | SYS | INTERNAL | Optional | — |
| `error_report_json` | valid JSON; for the staff hotel imports the report without values: counts, refusals, and each row's outcome with the names of the fields it changes |  | SYS | INTERNAL | Optional | — |
| `plan_json` | valid JSON: the preview's planned rows with their values, and each target's version token (a SHA-256 of its compared values, never updated_at) |  | SYS | RESTRICTED-NOTES (a hotel import preview's values, internal notes included; never returned) | System, on a hotel import preview with a valid row | Read only by the import of its preview, which refuses a row whose target's token moved (changed since preview); cleared on import, when a newer preview supersedes it, when an import finds it expired, and daily once older than 24 hours |

### `sessions`

Created at stage: **System** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: D-033; security.md server-side sessions

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `user_id` (FK) | references see data model |  | SYS | INTERNAL | At creation | — |
| `token_id` (unique) | the access token's jti; unique per session |  | SYS | INTERNAL | System | — |
| `idle_timeout_minutes` | integer, 0 or more; staff 720 / client 43200 from configurations session.idle_timeouts |  | SYS | INTERNAL | At creation | Staff 720, client 43200, from configurations session.idle_timeouts |
| `last_seen_at` | timestamp (UTC) |  | SYS | INTERNAL | At creation | Advanced on each authenticated request |
| `revoked_at` | timestamp (UTC); set on sign-out or a role or membership change; idle is enforced against last_seen_at, not written |  | SYS | INTERNAL | System | Set on sign-out or a role or membership change; idle is enforced against last_seen_at, not written |
| `revoked_reason` | string, up to 255 characters |  | SYS | INTERNAL | Optional | — |

### `job_runs`

Created at stage: **Operational** · Default editor: SYS · Default visibility: INTERNAL · append-only; the recorded outcome of a background job run (D-047)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `job_name` | string, up to 255 characters; e.g. demo.restore |  | SYS | INTERNAL | At creation | — |
| `idempotency_key` | unique within the job; correlates a retry to its attempts |  | SYS | INTERNAL | At creation | — |
| `status` | one of the listed options | running, succeeded, failed | SYS | INTERNAL | At creation | running then succeeded or failed; alerts on failure or stale age |
| `detail_json` | valid JSON matching the registered schema; per-table counts or other outcome detail |  | SYS | INTERNAL | Optional | — |
| `error` | string, up to 255 characters; nullable; the sanitised failure message |  | SYS | INTERNAL | Optional | — |
| `started_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `finished_at` | timestamp (UTC); nullable until the run ends |  | SYS (when the action happens) | INTERNAL | System | Set when the run ends |

### `retention_proposals`

Created at stage: **Operational** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: A-17 (Q8, Q17) · nothing kept long enough goes without a row here that says who agreed (D-395); read and answered by SA alone

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `kind` | one of the listed options | identity_documents, guests, leads | SYS | INTERNAL | At creation | — |
| `project_id` (FK) | references wedding_projects |  | SYS | INTERNAL | With kind identity_documents or guests | — |
| `lead_id` (FK) | references leads |  | SYS | INTERNAL | With kind leads | — |
| `status` | open, kept, approved, lapsed; one open for each wedding and kind, or lead | open, kept, approved, lapsed | SYS; SA approves or keeps | INTERNAL | At creation | Transitions per permission-matrix §7; each transition audited; notifications per §8 |
| `goes_on` | date; the day by which AMPM said it would be gone |  | SYS | INTERNAL | At creation | A reminder to SA once a week from the day after, while it is open |
| `item_count` | integer, 0 or more; how many documents or guests it is about; 1 for a lead |  | SYS | INTERNAL | At creation | — |
| `reminded_at` | timestamp (UTC); nullable; when the Super Admins last heard that its day has passed |  | SYS (when the action happens) | INTERNAL | System | — |
| `decided_by` (FK) | the database refuses either without it |  | SYS (acting user) | INTERNAL | With status kept or approved | — |
| `decided_at` | timestamp (UTC); nullable; set with decided_by |  | SYS (when the action happens) | INTERNAL | With decided_by | — |
| `kept_until` | 30, 90, 180 or 365 days from the answer |  | SA | INTERNAL | With status kept | Proposed again from this day |
| `kept_reason` | up to 300 characters |  | SA | INTERNAL | With status kept | — |
| `finished_at` | timestamp (UTC); nullable; when all that was agreed to was gone |  | SYS (when the action happens) | INTERNAL | System | Set once all of it is gone; until then the daily job tries again |
| `erased_count` | integer, 0 or more; nullable; how much went, set with finished_at |  | SYS | INTERNAL | With finished_at | — |

### `provider_key_sets`

Created at stage: **Configuration** · Default editor: SYS · Default visibility: INTERNAL · one row per provider, pasted by SA alone on the Developer page, tried first, and never answered (D-436)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `set_key` (unique) | email, payments, sms, whatsapp or expo; unique |  | SYS | INTERNAL | At creation | — |
| `sealed` | AES-256-GCM under a key of its own, derived from AUTH_ENCRYPTION_KEY |  | SYS | SECRET | At creation | In use at once by the API and the worker, before the server's own settings |
| `shown_json` | a secret by its last four characters; anything else whole |  | SYS | INTERNAL | At creation | — |
| `updated_by` (FK) | references users |  | SYS (acting user) | INTERNAL | At creation | — |

### `update_jobs`

Created at stage: **Operational** · Default editor: SYS · Default visibility: INTERNAL · asked for by SA alone on the Developer page and done by the helper on the server, one at a time (D-437)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `kind` | release, roll_back, app_update, app_build | release, roll_back, app_update, app_build | SA | INTERNAL | At creation | — |
| `status` | one of the listed options | waiting, running, done, failed | SYS | INTERNAL | At creation | Transitions per permission-matrix §7; each transition audited; notifications per §8 |
| `step` | string, up to 255 characters; nullable; where it is, or where it stopped |  | SYS | INTERNAL | Optional | — |
| `commit` | 40 characters of 0-9a-f; on the main branch, with its tests passed |  | SYS | INTERNAL | Optional | — |
| `message` | string, 1 to 200 characters |  | SA | INTERNAL | With kind app_update | — |
| `platform` | ios or android |  | SA | INTERNAL | With kind app_build | — |
| `problem` | string, up to 500 characters |  | SYS | INTERNAL | With status failed | — |
| `log` | string, up to 255 characters; nullable; the last lines the job wrote |  | SYS | INTERNAL | Optional | — |
| `requested_by` (FK) | references users |  | SYS (acting user) | INTERNAL | At creation | — |
| `started_at` | timestamp (UTC); nullable |  | SYS (when the action happens) | INTERNAL | System | — |
| `finished_at` | timestamp (UTC); nullable; set with done or failed |  | SYS (when the action happens) | INTERNAL | With status done or failed | — |

### `server_reports`

Created at stage: **Operational** · Default editor: SYS · Default visibility: INTERNAL · one row, written by the helper on the server and read by SA alone (D-437)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `server_key` (unique) | lowercase snake_case; unique; production |  | SYS | INTERNAL | At creation | — |
| `report_json` | valid JSON matching the registered schema; nullable; what runs, what is new, what keeps an update waiting |  | SYS | INTERNAL | Optional | — |
| `reported_at` | timestamp (UTC); nullable |  | SYS (when the action happens) | INTERNAL | System | — |
| `seen_at` | timestamp (UTC); nullable; when the server's helper was last at work |  | SYS (when the action happens) | INTERNAL | System | — |
| `asked_at` | timestamp (UTC); nullable; when somebody pressed Check now |  | SA | INTERNAL | System | The helper looks at once instead of within minutes |

---

## 3. Module B — CRM, subscriptions and commercial agreements

### `lead_sources`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `source_key` (unique) | lowercase snake_case; unique; website, instagram, advertisement, referral, call, other |  | SA | INTERNAL | At creation | — |
| `name` | string, up to 255 characters |  | SA | INTERNAL | At creation | — |
| `is_active` | true or false |  | SA | INTERNAL | Optional | — |

### `leads`

Created at stage: **Lead** · Default editor: SM; SA; SYS from the public enquiry form · Default visibility: INTERNAL · Assumptions: A-12 (Q12), GP-39 consent (Q17)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `source_id` (FK) | references lead_sources |  | SM; SA; SYS from the public enquiry form | INTERNAL | At creation | — |
| `status` | one of the listed options | new, contacted, introduction_shared, demo_offered, demo_accessed, follow_up, converted, closed | SM; SA; SYS from the public enquiry form | INTERNAL | At creation | Lead funnel report (SPEC §9); converted creates the client account |
| `name` | string, up to 255 characters |  | SM; SA; SYS from the public enquiry form | INTERNAL | At creation | — |
| `email` | valid email address, stored lowercase |  | SM; SA; SYS from the public enquiry form | INTERNAL | At creation from the website; by hand, email or phone | — |
| `phone` | E.164 format, default +91 |  | SM; SA; SYS from the public enquiry form | INTERNAL | At creation by hand, email or phone; optional from the website | — |
| `contact_preference` | one of the listed options | phone, whatsapp, email | SM; SA; SYS from the public enquiry form | INTERNAL | Optional | — |
| `tentative_date_from` | date |  | SM; SA; SYS from the public enquiry form | INTERNAL | Optional | — |
| `tentative_date_to` | date; not before tentative_date_from |  | SM; SA; SYS from the public enquiry form | INTERNAL | Optional | — |
| `destination_id` (FK) | references destinations |  | SM; SA; SYS from the public enquiry form | INTERNAL | Optional | — |
| `destination_text` | string, up to 255 characters; free text when not in the database |  | SM; SA; SYS from the public enquiry form | INTERNAL | Optional | — |
| `guest_estimate` | integer, 0 or more |  | SM; SA; SYS from the public enquiry form | INTERNAL | Optional | Carried into the account and project |
| `requirements` | text, up to 10,000 characters |  | SM; SA; SYS from the public enquiry form | INTERNAL | Optional | — |
| `consent_marketing` | true or false |  | SM; SA; SYS from the public enquiry form | INTERNAL | At creation from the form | Marketing messages suppressed when false |
| `consent_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `consent_notice_version` | string, up to 32 characters |  | SYS | INTERNAL | Optional | Captured with consent; a notice change never alters a historical lead (AC-27.1) |
| `requested_demo` | true or false |  | SM; SA; SYS from the public enquiry form | INTERNAL | Optional | From the website's form, a code goes to the mobile and email, and the right one opens the demo (D-442) |
| `contact_confirmed_at` | timestamp (UTC); nullable; when a code sent to them came back right (D-442) |  | SYS | INTERNAL | System | Set when the code sent to them comes back right; emptied when Sales changes the mobile or email (D-442) |
| `contact_confirmed_by` | one of the listed options | mobile, email, either | SYS | INTERNAL | System, with contact_confirmed_at | — |
| `owner_user_id` (FK) | references users |  | SM; SA | INTERNAL | Before status contacted, except where the demo opened by itself (D-442) | Owner receives follow-up reminders |
| `converted_account_id` (FK) | references client_accounts |  | SYS | INTERNAL | Optional | Set on conversion; the lead becomes read-only |
| `converted_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `closed_reason` | string, up to 255 characters |  | SM; SA; SYS from the public enquiry form | INTERNAL | Before status closed | — |
| `duplicate_of_lead_id` (FK) | references leads |  | SYS | INTERNAL | Optional | Set when an enquiry matches an existing lead or account; flagged for a Sales merge, never auto-merged (AC-01.6) |
| `closed_at` | timestamp (UTC); nullable; when it came to nothing, from which its keeping time is counted (D-395) |  | SYS | INTERNAL | System, with status closed | Its keeping time counts from this day (AC-27.3, D-395) |
| `erased_at` | the database refuses one that still says who it was from |  | SYS when SA agrees that it goes | INTERNAL | System | The name reads Erased, and contacts, wishes and calls are emptied; its source and days stay for the reports (AC-27.3, D-395) |

### `demo_requests`

Created at stage: **Lead** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: U-1 (Q3), D-442

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `lead_id` (FK) | references leads |  | SYS | INTERNAL | At creation | — |
| `phone` | E.164 format, any country |  | SYS | INTERNAL | Optional | Emptied once the code is typed, or an hour after the request |
| `email` | valid email address, stored lowercase |  | SYS | INTERNAL | Optional | Emptied once the code is typed, or an hour after the request |
| `code_hmac` | HMAC-SHA256 of the request and its code; the code itself is kept nowhere |  | SYS | SECRET | At creation | — |
| `code_expires_at` | timestamp (UTC); 5 minutes after the code was sent |  | SYS (when the action happens) | INTERNAL | At creation | — |
| `attempts` | integer, 0 or more; tries at the code that is out now, at most 5 |  | SYS | INTERNAL | Optional | A fifth wrong try burns the code |
| `codes_sent` | integer, 0 or more; at most 3 |  | SYS | INTERNAL | Optional | Three codes at most; then the form is sent again |
| `confirmed_at` | timestamp (UTC); nullable; when the right code was typed |  | SYS (when the action happens) | INTERNAL | System | Opens the demo and confirms the lead's contact |
| `ended_at` | timestamp (UTC); nullable; replaced by a corrected one, or left for an hour |  | SYS (when the action happens) | INTERNAL | System | — |
| `sales_told_at` | timestamp (UTC); nullable; when Sales heard that this person isn't in the demo |  | SYS (when the action happens) | INTERNAL | System | Sales is told once, 15 minutes after a request whose demo has not opened |

### `lead_activities`

Created at stage: **Lead** · Default editor: SM; SA · Default visibility: INTERNAL · Assumptions: AM-15

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `lead_id` (FK) | references leads |  | SM; SA | INTERNAL | At creation | — |
| `activity_type` | one of the listed options; (AM-15; call_request for the pre-purchase Zoom call, Q3) | call, email, whatsapp, meeting, consultation, demo, questionnaire, call_request, note | SM; SA | INTERNAL | At creation | — |
| `occurred_at` | timestamp (UTC) |  | SM; SA | INTERNAL | At creation | — |
| `user_id` (FK) | references see data model |  | SYS (acting user) | INTERNAL | System | — |
| `summary` | text, up to 10,000 characters |  | SM; SA | INTERNAL | Optional | — |
| `questionnaire_json` | valid JSON matching the registered schema; structured answers when activity_type is questionnaire |  | SM; SA | INTERNAL | When activity_type is questionnaire | — |
| `next_follow_up_at` | timestamp (UTC); the call planned next; stands until a later activity answers it (D-268) |  | SM; SA | INTERNAL | System | Reminder to the lead owner at that time; cleared when a later activity answers it (D-268) |
| `follow_up_reminded_at` | timestamp (UTC); nullable; when the owner was reminded of it (D-268) |  | SYS | INTERNAL | System | Set when the reminder is sent (D-268) |

### `client_accounts`

Created at stage: **Conversion** · Default editor: SM; SA; FA (billing fields) · Default visibility: CLIENT · Assumptions: A-28 (AM-8), P-3 (Q4)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `name` | string, up to 255 characters; couple or family name |  | SM; SA; FA (billing fields) | CLIENT | At creation | — |
| `couple_names` | string, up to 255 characters; entered at activation (Q2) |  | SM; SA; FA (billing fields) | CLIENT | Optional | — |
| `bride_name` | string, up to 120 characters |  | SM; SA | CLIENT | Optional | With groom_name given, renames name and couple_names to "Bride & Groom" (D-158) |
| `bride_father_name` | string, up to 255 characters |  | SM; SA | CLIENT | Optional | — |
| `groom_name` | string, up to 120 characters |  | SM; SA | CLIENT | Optional | With bride_name given, renames name and couple_names to "Bride & Groom" (D-158) |
| `groom_father_name` | string, up to 255 characters |  | SM; SA | CLIENT | Optional | — |
| `preferred_locations` | text, up to 10,000 characters; entered at activation (Q2) |  | SM; SA; FA (billing fields) | CLIENT | Optional | — |
| `is_demo` | true or false; fixed at creation |  | SM; SA | INTERNAL | Optional | Scopes every query for demo users (A-28); demo data reset on schedule |
| `status` | one of the listed options | prospect, active, suspended, closed | SM; SA; FA (billing fields) | CLIENT | At creation | suspended refuses sign-in for every user of the account |
| `primary_contact_user_id` (FK) | references users |  | SM; SA | CLIENT | Before subscription activation | — |
| `lead_id` (FK) | references leads |  | SYS | CLIENT | Optional | — |
| `billing_name` | string, up to 255 characters |  | FA; SA; CO (own) | RESTRICTED-BANK | Optional | — |
| `billing_address` | text, up to 10,000 characters |  | FA; SA; CO (own) | RESTRICTED-BANK | Optional | — |
| `gstin` | 15-character GSTIN format |  | FA; SA; CO (own) | RESTRICTED-BANK | Optional | — |
| `internal_notes` | text, up to 10,000 characters |  | SM; SA; FA (billing fields) | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |

### `account_contacts`

Created at stage: **Conversion / project setup** · Default editor: SM; SA; PM (a); CO · Default visibility: CLIENT · Assumptions: A-5 (Q5)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `account_id` (FK) | references client_accounts |  | SM; SA; PM (a); CO | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | SM; SA; PM (a); CO | CLIENT | At creation | — |
| `relation` | string, up to 255 characters; e.g. bride, groom, father of the bride |  | SM; SA; PM (a); CO | CLIENT | At creation | — |
| `phone` | E.164 format, default +91 |  | SM; SA; PM (a); CO | CLIENT | Optional | — |
| `email` | valid email address, stored lowercase |  | SM; SA; PM (a); CO | CLIENT | Optional | — |
| `is_decision_maker` | true or false |  | SM; SA; PM (a); CO | CLIENT | Optional | Decision makers are listed on the wedding overview |
| `user_id` (FK) | references users; set when a login is created for the contact |  | SYS | CLIENT | Optional | — |

### `plans`

Created at stage: **Configuration** · Default editor: SA · Default visibility: PUBLIC when status is active · Assumptions: A-3 (Q3)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | PUBLIC when status is active | System | — |
| `plan_key` (unique) | lowercase snake_case; unique |  | SA | PUBLIC when status is active | At creation | — |
| `name` | string, up to 255 characters |  | SA | PUBLIC when status is active | At creation | — |
| `plan_type` | one of the listed options | hotel_discovery, trial, demo, package | SA | PUBLIC when status is active | At creation | — |
| `billing_type` | one of the listed options; (A-3) | one_time, recurring | SA | PUBLIC when status is active | At creation | — |
| `price_amount` | numeric(14,2), 0 or more; value set by AMPM, never hard-coded (Q3) |  | SA | PUBLIC when status is active | Before status active | Shown on the subscription page; charged at purchase |
| `currency` | ISO 4217 code, default INR (A-16) |  | SA | PUBLIC when status is active | At creation | — |
| `term_days` | integer, 0 or more |  | SA | PUBLIC when status is active | Before status active for one_time plans | — |
| `trial_days` | integer, 0 or more |  | SA | PUBLIC when status is active | Optional | Sets trial_ends_at on trial subscriptions |
| `is_demo` | true or false |  | SA | PUBLIC when status is active | Optional | Demo plans never charge and never grant real data |
| `status` | one of the listed options | draft, active, retired | SA | PUBLIC when status is active | At creation | retired plans stay attached to existing subscriptions |
| `terms_version` | string, up to 255 characters |  | SA | PUBLIC when status is active | Before status active | — |

### `plan_modules`

Created at stage: **Configuration** · Default editor: SA · Default visibility: PUBLIC

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | PUBLIC | System | — |
| `plan_id` (FK) | references plans |  | SA | PUBLIC | At creation | — |
| `module_key` | one of the listed options | hotel_discovery, hotel_assistance, wedding_workspace, guest_rsvp, documents | SA | PUBLIC | At creation | Resolved into entitlements per request (permission-matrix §3) |
| `access_level` | one of the listed options | read, full | SA | PUBLIC | At creation | — |

### `subscriptions`

Created at stage: **Subscription** · Default editor: SM; SA; FA (status); SYS (activation and expiry) · Default visibility: CLIENT · Assumptions: A-2 (Q2), A-3 (Q3), A-29 (AM-9), GP-1

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `account_id` (FK) | references client_accounts |  | SM; SA; FA (status); SYS (activation and expiry) | CLIENT | At creation | — |
| `plan_id` (FK) | references plans |  | SM; SA; FA (status); SYS (activation and expiry) | CLIENT | At creation | — |
| `status` | one of the listed options; (GP-2) | trial, pending_payment, active, expiring, expired, suspended, cancelled | SM; SA; FA (status); SYS (activation and expiry) | CLIENT | At creation | Activated on payment; expiring and expired by job; entitlements recomputed; records never deleted (GP-1) |
| `starts_at` | timestamp (UTC) |  | SYS on activation; SA override | CLIENT | Before status active | — |
| `ends_at` | timestamp (UTC) |  | SYS from the plan term; SA override | CLIENT | Before status active | Expiry job and notice notifications |
| `trial_ends_at` | timestamp (UTC) |  | SYS from trial_days | CLIENT | Optional | Trial expiry job |
| `auto_renew` | true or false |  | CO; SM | CLIENT | Optional | Recurring billing only (A-3) |
| `activation_source` | one of the listed options; (A-2) | gateway_webhook, manual | SYS | CLIENT | Optional | — |
| `activated_by_user_id` (FK) | references users |  | SYS (acting user) | CLIENT | System | — |
| `cancelled_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `cancel_reason` | string, up to 255 characters |  | SM; SA; FA (status); SYS (activation and expiry) | CLIENT | Before status cancelled | — |

### `service_types`

Created at stage: **Configuration** · Default editor: SA · Default visibility: CLIENT

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `service_key` (unique) | lowercase snake_case; unique; availability_check, negotiation, site_visit, contract_review, booking_assistance, design, vendor_coordination, full_management |  | SA | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | SA | CLIENT | At creation | — |
| `category` | one of the listed options | hotel_assistance, design, vendor_coordination, full_management, other | SA | CLIENT | At creation | — |
| `is_active` | true or false |  | SA | CLIENT | Optional | — |

### `service_agreements`

Created at stage: **Engagement** · Default editor: SM; SA; HT (hotel services); PM (a) · Default visibility: CLIENT · Assumptions: A-4 (Q4), GP-5, GP-27

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `account_id` (FK) | references client_accounts |  | SM; SA; HT (hotel services); PM (a) | CLIENT | At creation | — |
| `project_id` (FK) | references wedding_projects; nullable until a project exists |  | SM; SA; HT (hotel services); PM (a) | CLIENT | Optional | Back-filled when the project is created (GP-27) |
| `service_type_id` (FK) | references service_types |  | SM; SA; HT (hotel services); PM (a) | CLIENT | At creation | — |
| `hotel_enquiry_id` (FK) | references hotel_enquiries; nullable, links hotel assistance to its enquiry (GP-5) |  | SM; SA; HT (hotel services); PM (a) | CLIENT | Optional | Unblocks paid consultancy work on that enquiry (GP-5) |
| `scope_text` | text, up to 10,000 characters |  | SM; SA; HT (hotel services); PM (a) | CLIENT | Before status sent | — |
| `fee_amount` | numeric(14,2), 0 or more; set by AMPM (Q4) |  | SM; SA; HT (hotel services); PM (a) | CLIENT | Before status sent | Feeds payment milestones and the client finance summary |
| `fee_structure` | one of the listed options | fixed, percentage, milestones | SM; SA; HT (hotel services); PM (a) | CLIENT | Before status sent | — |
| `currency` | ISO 4217 code, default INR (A-16) |  | SM; SA; HT (hotel services); PM (a) | CLIENT | At creation | — |
| `terms_version` | string, up to 255 characters |  | SM; SA; HT (hotel services); PM (a) | CLIENT | Before status sent | — |
| `status` | one of the listed options | draft, sent, accepted, active, completed, cancelled | SM; SA; HT (hotel services); PM (a) | CLIENT | At creation | active grants the service module (permission-matrix §3); completed or cancelled removes it |
| `accepted_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `accepted_by_user_id` (FK) | references users |  | SYS (acting user) | CLIENT | System | — |
| `document_id` (FK) | references see data model |  | SM; SA; HT (hotel services); PM (a) | CLIENT | Before status active (signed agreement) | — |

### `payment_milestones`

Created at stage: **Engagement** · Default editor: FA; SA · Default visibility: CLIENT · Assumptions: GP-6, D-325

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | FA; SA | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | FA; SA | CLIENT | At creation | — |
| `amount` | numeric(14,2), above zero; null while it is only the rest |  | FA; SA | CLIENT | Before its invoice goes out | Settled by its invoice as that goes out, and locked while it stands |
| `due_date` | date |  | FA; SA | CLIENT | Before its invoice goes out | Settled by its invoice; late is worked out from it in India's day; the family is reminded before and after (SPEC §8) |
| `status` | one of the listed options; (late is worked out, D-325) | pending, invoiced, paid, waived | SYS from its invoice and what is paid; FA and SA let it go or take that back | CLIENT | At creation | invoiced when its invoice goes out; paid when what came in covers it |
| `waive_reason` | text, up to 10,000 characters; INTERNAL; why AMPM let it go |  | FA; SA | INTERNAL | Before status waived | — |
| `reminded_at` | timestamp (UTC); when the family was last reminded |  | SYS | INTERNAL | System | Written by each reminder; one by hand a day at most |
| `said_paid_at` | timestamp (UTC); when one of the family said it is paid; no payment (D-326) |  | CR, on an invoice that waits | CLIENT | System | Tells Finance and stops the reminders; no payment. Cleared by a payment and by the next reminder (D-326) |
| `said_paid_by` (FK) | references users; which of them |  | SYS | INTERNAL | System | Whoever of the family said it (D-326) |

### `payments`

Created at stage: **Subscription / engagement / vendor payment** · Default editor: FA; SA; SYS (gateway webhooks) · Default visibility: CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows · Assumptions: A-2 (Q2), A-4 (Q4), GP-17

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | System | — |
| `account_id` (FK) | references client_accounts |  | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | At creation | — |
| `project_id` (FK) | references wedding_projects; nullable |  | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | Optional | — |
| `direction` | inbound for client payments, outbound for vendor and hotel payments | inbound, outbound | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | At creation | — |
| `counterparty_type` | one of the listed options | client, vendor, hotel, other | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | At creation | — |
| `counterparty_id` | UUID |  | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | Optional | — |
| `purpose` | one of the listed options | subscription, service_fee, milestone, vendor_payment, hotel_payment, refund | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | At creation | — |
| `related_type` | string, up to 255 characters; subscription / invoice / payment_milestone |  | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | Optional | — |
| `related_id` | UUID |  | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | Optional | — |
| `amount` | numeric(14,2), more than 0 |  | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | At creation | Finance reports; refunds reduce the net |
| `currency` | ISO 4217 code, default INR (A-16) |  | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | At creation | — |
| `method` | one of the listed options | gateway, bank_transfer, upi, cheque, cash | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | At creation | — |
| `provider` | string, up to 255 characters |  | SYS | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | When method is gateway | — |
| `provider_ref` | gateway transaction id; unique |  | SYS | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | When method is gateway | — |
| `reference` | the bank's reference (UTR, UPI id, cheque number), up to 255 characters; not unique (D-262) |  | FA; SA; SM | RESTRICTED-FINANCE | When recorded by hand | — |
| `status` | one of the listed options | initiated / pending / succeeded / failed / refunded / cancelled; a plan has one open attempt, initiated or pending, and the rest are cancelled (D-305) | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | At creation | succeeded activates only the purchased entitlement (SPEC §8) and settles the milestone or invoice it is for (D-325) |
| `paid_at` | never a day still to come in India on a manual record (D-262) |  | SYS from the gateway; FA for manual records | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | Before status succeeded | — |
| `recorded_by` (FK) | references users |  | SYS (acting user) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | System | — |
| `refund_of_payment_id` (FK) | references payments; a succeeded payment of a milestone; goes out; refunds together never exceed it (D-325) |  | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | Optional | — |
| `client_visible` | true or false; true for inbound client payments (A-4) |  | FA; SA; SYS (gateway webhooks) | CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows | Optional | true only for inbound client payments (A-4) |

### `webhook_events`

Created at stage: **Operational** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: feature 8.3 · raw verified provider webhooks; append-only, no soft-delete, like job_runs

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `provider` | string, up to 255 characters; e.g. razorpay |  | SYS | INTERNAL | At creation | — |
| `event_id` | the provider's event id; unique per provider |  | SYS | INTERNAL | At creation | — |
| `event_type` | string, up to 255 characters; e.g. payment.captured |  | SYS | INTERNAL | At creation | — |
| `provider_ref` | string, up to 255 characters; the order or the message the event is for; matches payments.provider_ref or notifications.provider_ref |  | SYS | INTERNAL | At creation | — |
| `payload` | valid JSON matching the registered schema; the raw verified event |  | SYS | INTERNAL | At creation | — |
| `status` | one of the listed options | received, processed, failed, ignored | SYS | INTERNAL | At creation | received then processed, failed or ignored; a bad signature writes nothing |
| `error` | nullable; sanitised |  | SYS | INTERNAL | Optional | — |
| `received_at` | timestamp (UTC) |  | SYS | INTERNAL | Optional | — |
| `processed_at` | nullable until processed |  | SYS | INTERNAL | System | — |

### `gateway_settlement_lines`

Created at stage: **Reconciliation** · Default editor: SYS · Default visibility: RESTRICTED-FINANCE · Assumptions: D-239 · fetched by the daily reconciliation job; unique (provider, entity_id); never hard-deleted

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | RESTRICTED-FINANCE | System | — |
| `provider` | string, up to 255 characters; e.g. razorpay |  | SYS | RESTRICTED-FINANCE | At creation | — |
| `entity_id` | the gateway's transaction id; unique per provider |  | SYS | RESTRICTED-FINANCE | At creation | — |
| `line_type` | one of the listed options | payment, refund, transfer, adjustment, other | SYS | RESTRICTED-FINANCE | At creation | — |
| `order_id` | nullable; matched against payments.provider_ref |  | SYS | RESTRICTED-FINANCE | Optional | — |
| `settlement_id` | string, up to 255 characters; nullable |  | SYS | RESTRICTED-FINANCE | Optional | — |
| `amount` | numeric(14,2), 0 or more |  | SYS | RESTRICTED-FINANCE | At creation | — |
| `fee` | numeric(14,2), nullable; the gateway's charge |  | SYS | RESTRICTED-FINANCE | Optional | — |
| `tax` | numeric(14,2), nullable; tax on the fee |  | SYS | RESTRICTED-NOTES | Optional | — |
| `currency` | ISO 4217 code, default INR (A-16) |  | SYS | RESTRICTED-FINANCE | At creation | — |
| `settled_at` | timestamp (UTC); nullable |  | SYS (when the action happens) | RESTRICTED-FINANCE | System | — |
| `report_date` | the settlement report's India calendar day |  | SYS | RESTRICTED-FINANCE | At creation | — |
| `payment_id` (FK) | references payments; nullable; the payment the line matched |  | SYS | RESTRICTED-FINANCE | Optional | Set when a gateway payment holds the line's order id |

### `reconciliation_items`

Created at stage: **Reconciliation** · Default editor: SYS; FA and SA resolve · Default visibility: RESTRICTED-FINANCE · Assumptions: D-239 · one item per kind for a line and for a payment; never hard-deleted

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | RESTRICTED-FINANCE | System | — |
| `kind` | not_in_ampm, differs or not_settled | not_in_ampm, differs, not_settled | SYS | RESTRICTED-FINANCE | At creation | — |
| `status` | one of the listed options | open, resolved, cleared | SYS; FA and SA resolve | RESTRICTED-FINANCE | At creation | open until FA or SA resolves it with a note (audited); cleared when a later settlement answers a not_settled item |
| `settlement_line_id` (FK) | references see data model; nullable |  | SYS; FA and SA resolve | RESTRICTED-FINANCE | Optional | — |
| `payment_id` (FK) | references payments; nullable |  | SYS; FA and SA resolve | RESTRICTED-FINANCE | Optional | — |
| `detected_at` | timestamp (UTC) |  | SYS (when the action happens) | RESTRICTED-FINANCE | At creation | — |
| `resolution_note` | 3 to 500 characters |  | FA; SA | RESTRICTED-FINANCE | To resolve | — |
| `resolved_at` | timestamp (UTC); nullable |  | SYS (when the action happens) | RESTRICTED-FINANCE | System | — |
| `resolved_by` (FK) | references users; nullable |  | SYS | RESTRICTED-FINANCE | System | — |

---

## 4. Module C — Hotel intelligence

### `destinations`

Created at stage: **Hotel data entry** · Default editor: HT; SA · Default visibility: CLIENT · Assumptions: A-12 (Q12)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `name` | string, up to 255 characters |  | HT; SA | CLIENT; PUBLIC when public_visible | At creation | — |
| `slug` (unique) | lowercase letters, digits and hyphens; unique |  | HT; SA | CLIENT; PUBLIC when public_visible | At creation | — |
| `region` | string, up to 255 characters |  | HT; SA | CLIENT | Optional | — |
| `state` | string, up to 255 characters |  | HT; SA | CLIENT | Optional | — |
| `country` | string, up to 255 characters |  | HT; SA | CLIENT | At creation | — |
| `description` | text, up to 10,000 characters |  | HT; SA | CLIENT | Optional | — |
| `best_season` | text, up to 2,000 characters; when to go |  | HT; SA | CLIENT | Optional | — |
| `getting_there` | text, up to 2,000 characters; how to get there |  | HT; SA | CLIENT | Optional | — |
| `status` | one of the listed options | draft, active, inactive | HT; SA | CLIENT | At creation | Transitions per permission-matrix §7; each transition audited; notifications per §8 |
| `public_visible` | true or false; shown on the public website |  | HT; SA | CLIENT | Optional | Publishes the destination page on the website; audited |
| `hero_media_id` (FK) | references media_assets |  | HT; SA | CLIENT; PUBLIC when public_visible | Optional | — |

### `hotels`

Created at stage: **Hotel data entry** · Default editor: HT; SA · Default visibility: CLIENT · Assumptions: A-9 (Q9), A-28 (AM-8), RK-1, D-178

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `destination_id` (FK) | references destinations |  | HT; SA | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | HT; SA | CLIENT; PUBLIC when public_showcase | At creation | — |
| `name_aliases_json` | JSON array of up to 20 names, each up to 255 characters, none repeated ignoring case |  | HT; SA | INTERNAL (name variants, D-178) | Optional | — |
| `slug` (unique) | lowercase letters, digits and hyphens; unique |  | HT; SA | CLIENT | At creation | — |
| `brand` | string, up to 255 characters |  | HT; SA | CLIENT | Optional | — |
| `parent_group` | string, up to 255 characters; the owning group, besides the brand (D-178) |  | HT; SA | CLIENT | Optional | — |
| `star_category` | string, up to 255 characters; a plain rating as its number (5), any other category in its own words (5 star deluxe, Heritage) (D-270) |  | HT; SA | CLIENT | Optional | — |
| `address` | text, up to 10,000 characters |  | HT; SA | CLIENT | Optional | — |
| `locality` | string, up to 255 characters |  | HT; SA | CLIENT | Optional | — |
| `city` | string, up to 255 characters |  | HT; SA | CLIENT | Optional | — |
| `state` | string, up to 255 characters |  | HT; SA | CLIENT | Optional | — |
| `postal_code` | up to 16 characters; when the destination's country is India, a PIN: 6 digits, not starting with 0, spaces ignored |  | HT; SA | CLIENT | Optional | — |
| `latitude` | decimal between -90 and 90, stored to 6 decimal places |  | HT; SA | INTERNAL (staff-only coordinates, D-178) | Optional | — |
| `longitude` | decimal between -180 and 180, stored to 6 decimal places |  | HT; SA | INTERNAL (staff-only coordinates, D-178) | Optional | — |
| `maps_url` | https Google Maps link (google.com/maps or google.co.in/maps, with or without www; maps.google.com or maps.google.co.in, at the root or under /maps; maps.app.goo.gl; goo.gl/maps), up to 2,048 characters; no '..' path segment or backslash |  | HT; SA | CLIENT | Optional | Stored as given; never fetched or resolved by the server |
| `airport_name` | string, up to 255 characters |  | HT; SA | CLIENT | Optional | — |
| `airport_distance_km` | numeric(4,1), 0 to 999.9 km, at most one decimal place |  | HT; SA | CLIENT | Optional | — |
| `airport_drive_minutes` | integer, 0 to 600 |  | HT; SA | CLIENT | Optional | — |
| `railway_station_name` | string, up to 255 characters |  | HT; SA | CLIENT | Optional | — |
| `railway_distance_km` | numeric(4,1), 0 to 999.9 km, at most one decimal place |  | HT; SA | CLIENT | Optional | — |
| `railway_drive_minutes` | integer, 0 to 600 |  | HT; SA | CLIENT | Optional | — |
| `city_centre_distance_km` | numeric(4,1), 0 to 999.9 km, at most one decimal place |  | HT; SA | CLIENT | Optional | — |
| `city_centre_drive_minutes` | integer, 0 to 600 |  | HT; SA | CLIENT | Optional | — |
| `access_notes` | text, up to 10,000 characters; highways and landmarks |  | HT; SA | CLIENT | Optional | — |
| `description_client` | text, up to 10,000 characters |  | HT; SA | CLIENT | Before status active | — |
| `website` | string, up to 255 characters |  | HT; SA | CLIENT | Optional | — |
| `status` | one of the listed options | draft, active, inactive | HT; SA | CLIENT | At creation | inactive hotels leave search results but stay on existing enquiries and projects |
| `demo_visible` | true or false; A-28 |  | HT; SA | CLIENT | Optional | Scopes demo search (A-28) |
| `public_showcase` | true or false; approved for the public website |  | HT; SA | CLIENT | Optional | Exposes name, destination and hero media on the website only |
| `internal_rating` | integer 1 to 5 |  | HT; SA | RESTRICTED-NOTES | Optional | — |
| `internal_notes` | text, up to 10,000 characters |  | HT; SA | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |
| `total_rooms` | integer, 0 to 100,000 |  | HT; SA | CLIENT | Optional | — |
| `total_event_space_sqm` | integer, 0 to 1,000,000; canonical for the filters |  | HT; SA | CLIENT | Optional | Derived when the sq ft is set: round(sq ft × 0.09290304), one converter in packages/core, replacing an m² sent with it; set alone on a row that stores sq ft, it becomes the published figure and clears the sq ft |
| `total_event_space_sqft` | integer, 0 to 10,000,000; as the hotel published it |  | HT; SA | CLIENT | Optional | Setting it derives the m² (round(sq ft × 0.09290304)); clearing it leaves the stored m² |
| `wedding_buyout_policy` | one of the listed options | not_required, required, depends | HT; SA | INTERNAL (booking terms, D-178) | Optional | — |
| `min_rooms_without_buyout` | integer, 0 to 10,000 |  | HT; SA | INTERNAL (booking terms, D-178) | Optional | — |
| `min_nights` | integer, 1 to 60 |  | HT; SA | INTERNAL (booking terms, D-178) | Optional | — |
| `parallel_functions` | one of the listed options | allowed, not_allowed, depends | HT; SA | INTERNAL (booking terms, D-178) | Optional | — |
| `booking_notes` | text, up to 10,000 characters |  | HT; SA | INTERNAL (booking terms, D-178) | Optional | — |
| `cuisines_json` | JSON array of up to 30 labels, each up to 60 characters, none repeated: options from configurations hotel.cuisine_options, or Other |  | HT; SA | CLIENT | Optional | — |
| `is_pure_vegetarian` | true or false; empty when the hotel has not said |  | HT; SA | CLIENT | Optional | — |
| `has_separate_veg_kitchen` | true or false; empty when the hotel has not said |  | HT; SA | CLIENT | Optional | — |
| `serves_alcohol` | true or false; empty when the hotel has not said |  | HT; SA | CLIENT | Optional | — |
| `street_view_ref` | an https Google Maps link, up to 2048 characters; checked like maps_url and never fetched by the server (D-248) |  | HT; SA | CLIENT | Optional | — |
| `facilities_json` | valid JSON matching the registered schema |  | HT; SA | CLIENT | Optional | — |
| `last_verified_at` | timestamp (UTC); denormalised from hotel_verifications |  | SYS | CLIENT | System | Recomputed when a verification is recorded, in the same transaction, and by the daily freshness job; drives the freshness label |

### `hotel_contacts`

Created at stage: **Hotel data entry** · Default editor: HT; SA · Default visibility: INTERNAL · Whole table: **RESTRICTED-CONTACT** · Assumptions: P-3 contact tier, D-178

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | RESTRICTED-CONTACT | System | — |
| `hotel_id` (FK) | references hotels |  | HT; SA | RESTRICTED-CONTACT | At creation | — |
| `name` | string, up to 255 characters; whole table, clients contact hotels through AMPM |  | HT; SA | RESTRICTED-CONTACT | At creation | — |
| `role_title` | string, up to 255 characters; an extension goes here, never in the phone (D-178) |  | HT; SA | RESTRICTED-CONTACT | Optional | — |
| `phone` | E.164 (a + and 8 to 15 digits), stored normalised by core normaliseHotelPhone: spaces, hyphens, dots and brackets dropped; a leading 00 read as +; digits alone read as Indian (one leading 0 dropped, then 10 digits gain +91, 12 starting 91 gain +, an 11-digit 1800 number gains +91); an extension is refused and goes in role_title; a phone equal to the stored one is accepted unchanged, so a free-text phone saved before Slice 3 never blocks another edit |  | HT; SA | RESTRICTED-CONTACT | Optional | — |
| `email` | valid email address, stored lowercase |  | HT; SA | RESTRICTED-CONTACT | Optional | — |
| `is_primary` | true or false; at most one live primary per hotel, partial unique index hotel_contacts_hotel_live_primary_key (D-178) |  | HT; SA | RESTRICTED-CONTACT | Optional | At most one live primary per hotel: making a contact primary, on create or update, demotes the current one in the same transaction, audited as its update, and needs the contacts update key; the partial unique index hotel_contacts_hotel_live_primary_key backs it, a write that loses a race getting 409 |

### `hotel_room_categories`

Created at stage: **Hotel data entry** · Default editor: HT; SA · Default visibility: CLIENT · Assumptions: A-27 (AM-5), D-178 · the D-178 columns reach only the staff views until Slice 12

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `hotel_id` (FK) | references hotels |  | HT; SA | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | HT; SA | CLIENT | At creation | — |
| `room_count` | integer, 0 to 100,000; inventory in this category (A-27) |  | HT; SA | CLIENT | Optional | Upper bound for room blocks at this hotel |
| `unit_type` | one of the listed options; empty when not stated | room, suite, villa, cottage, tent, tent_suite, apartment, other | HT; SA | CLIENT | Optional | — |
| `view_label` | string, up to 255 characters; e.g. lake view (D-178) |  | HT; SA | CLIENT | Optional | — |
| `bed_configuration` | string, up to 255 characters; e.g. one king bed or two twin beds (D-178) |  | HT; SA | CLIENT | Optional | — |
| `max_occupancy` | integer, 1 to 100 per room (A-27) when stated; a database CHECK (hotel_room_categories_max_occupancy_at_least_one) refuses 0 or less |  | HT; SA | CLIENT | Optional | Upper bound for occupants per allocation |
| `size_sqm` | integer, 0 to 100,000; canonical for the filters |  | HT; SA | CLIENT | Optional | Derived when the sq ft is set: round(sq ft × 0.09290304), one converter in packages/core, replacing an m² sent with it; set alone on a row that stores sq ft, it becomes the published figure and clears the sq ft |
| `size_sqft` | integer, 0 to 1,000,000; as the hotel published it |  | HT; SA | CLIENT | Optional | Setting it derives the m² (round(sq ft × 0.09290304)); clearing it leaves the stored m² |
| `facilities_json` | valid JSON matching the registered schema |  | HT; SA | CLIENT | Optional | — |
| `description` | text, up to 10,000 characters |  | HT; SA | CLIENT | Optional | — |

### `hotel_venues`

Created at stage: **Hotel data entry** · Default editor: HT; SA · Default visibility: CLIENT · Assumptions: D-178; decision 11 of the hotel information form plan (capacity meanings) · the D-178 columns reach only the staff views until Slice 12; venue_type's five new values reach clients now

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `hotel_id` (FK) | references hotels |  | HT; SA | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | HT; SA | CLIENT | At creation | — |
| `venue_type` | one of the listed options; the last five appended after other (D-178) | ballroom, lawn, poolside, rooftop, courtyard, beach, other, terrace, garden, amphitheatre, meeting_room, lounge | HT; SA | CLIENT | At creation | The client views carry it: a new value is a client contract change, so the API and the web bundle deploy back to back; pickers order the types themselves, Other last |
| `setting` | one of the listed options; semi_open meaning covered or semi-open (D-178) | indoor, outdoor, semi_open | HT; SA | CLIENT | At creation (through the API; a venue written without one, by the previous image or a direct insert, or with one its is_indoor contradicts, reads it from is_indoor) | Sets is_indoor in the same write: true only for indoor, so a semi-open venue reads as outdoor to clients until Slice 12 |
| `is_indoor` | true or false; kept in step with setting by the service |  | SYS | CLIENT | System | Set from setting on every write, true only for indoor; no request carries it; the client views read it until Slice 12 |
| `area_sqm` | integer, 0 to 1,000,000; canonical for the filters |  | HT; SA | CLIENT | Optional | Derived when the sq ft is set: round(sq ft × 0.09290304), one converter in packages/core, replacing an m² sent with it; set alone on a row that stores sq ft, it becomes the published figure and clears the sq ft |
| `area_sqft` | integer, 0 to 10,000,000; as the hotel published it |  | HT; SA | CLIENT | Optional | Setting it derives the m² (round(sq ft × 0.09290304)); clearing it leaves the stored m² |
| `length_m` | numeric(6,2), 0 to 2,000 metres, at most two decimal places |  | HT; SA | CLIENT | Optional | — |
| `width_m` | numeric(6,2), 0 to 2,000 metres, at most two decimal places |  | HT; SA | CLIENT | Optional | — |
| `ceiling_height_m` | numeric(6,2), 0 to 100 metres, at most two decimal places |  | HT; SA | CLIENT | Optional | — |
| `capacity_banquet` | integer, 0 to 100,000; one number: a stated range keeps its maximum here and the range in capacity_notes; labelled "Seated (dinner at round tables)" (decision 11) |  | HT; SA | CLIENT | Optional | Compared with function guest_estimate; mismatch flagged |
| `capacity_theatre` | integer, 0 to 100,000; one number: a stated range keeps its maximum here and the range in capacity_notes; labelled "Theatre (rows of chairs)" (decision 11) |  | HT; SA | CLIENT | Optional | Compared with function guest_estimate; mismatch flagged |
| `capacity_reception` | integer, 0 to 100,000; one number: a stated range keeps its maximum here and the range in capacity_notes; labelled "Floating (standing reception or cocktails)" (decision 11) |  | HT; SA | CLIENT | Optional | Compared with function guest_estimate; mismatch flagged |
| `other_layouts_json` | JSON array of up to 12 layouts, each a name of 1 to 60 characters (none repeated, ignoring case), a maximum (integer, 1 to 100,000) and an optional minimum (1 or more, not above the maximum) |  | HT; SA | CLIENT | Optional | — |
| `prefunction_area_sqm` | integer, 0 to 1,000,000 |  | HT; SA | CLIENT | Optional | Derived when the sq ft is set: round(sq ft × 0.09290304), one converter in packages/core, replacing an m² sent with it; set alone on a row that stores sq ft, it becomes the published figure and clears the sq ft |
| `prefunction_area_sqft` | integer, 0 to 10,000,000; as the hotel published it |  | HT; SA | CLIENT | Optional | Setting it derives the m² (round(sq ft × 0.09290304)); clearing it leaves the stored m² |
| `capacity_notes` | text, up to 1,000 characters; a stated range, such as 600 to 700, whose maximum the capacity keeps |  | HT; SA | CLIENT | Optional | — |
| `facilities_json` | valid JSON matching the registered schema |  | HT; SA | CLIENT | Optional | — |
| `description` | text, up to 10,000 characters |  | HT; SA | CLIENT | Optional | — |

### `hotel_rate_cards`

Created at stage: **Hotel data entry** · Default editor: HT; SA · Default visibility: CLIENT · Assumptions: A-9 (Q9), GP-8

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `hotel_id` (FK) | references hotels |  | HT; SA | CLIENT | At creation | — |
| `name` | string, up to 255 characters; e.g. Wedding season 2027 |  | HT; SA | CLIENT | At creation | — |
| `valid_from` | date |  | HT; SA | CLIENT | At creation | — |
| `valid_to` | date; not before valid_from |  | HT; SA | CLIENT | At creation | — |
| `currency` | ISO 4217 code, default INR (A-16) |  | HT; SA | CLIENT | At creation | — |
| `status` | one of the listed options | draft, verified, stale, retired | HT; SA | CLIENT | At creation | verified requires a verification row; stale set by job after the configured age; stale cards are never shown as confirmed (SPEC §12) |
| `verification_id` (FK) | references hotel_verifications |  | HT; SA | INTERNAL | Before status verified | — |
| `source` | string, up to 255 characters; e.g. hotel sales email |  | HT; SA | RESTRICTED-NOTES | Optional | — |
| `internal_notes` | text, up to 10,000 characters |  | HT; SA | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |

### `hotel_rate_items`

Created at stage: **Hotel data entry** · Default editor: HT; SA · Default visibility: CLIENT when client_visible and the card is verified · Assumptions: A-9 (Q9), GP-8

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when client_visible and the card is verified | System | — |
| `rate_card_id` (FK) | references hotel_rate_cards |  | HT; SA | CLIENT when client_visible and the card is verified | At creation | — |
| `item_type` | one of the listed options; (A-9, Q9) | room_rate, venue_rental, per_plate_veg, per_plate_non_veg, wedding_package, beverage_package, service_charge, tax, other | HT; SA | CLIENT when client_visible and the card is verified | At creation | — |
| `room_category_id` (FK) | references hotel_room_categories; nullable; the card's hotel's own, never with venue_id (D-184) |  | HT; SA | CLIENT when client_visible and the card is verified | Optional | — |
| `venue_id` (FK) | references hotel_venues; nullable; the card's hotel's own (D-184) |  | HT; SA | CLIENT when client_visible and the card is verified | Optional | — |
| `amount` | numeric(14,2), 0 or more |  | HT; SA | CLIENT when client_visible and the card is verified | At creation | Client sees it with the card's freshness label |
| `amount_max` | numeric(14,2), 0 or more; upper bound of an indicative range, nullable (Q9) |  | HT; SA | CLIENT when client_visible and the card is verified | Optional | — |
| `is_indicative` | true or false; true for ranges shown to clients; confirmed quotations live in hotel_proposals |  | HT; SA | CLIENT when client_visible and the card is verified | Optional | — |
| `unit` | one of the listed options | per_night, per_plate, per_event, percent | HT; SA | CLIENT when client_visible and the card is verified | At creation | — |
| `min_quantity` | integer, 0 or more; for example minimum plates |  | HT; SA | CLIENT when client_visible and the card is verified | Optional | — |
| `inclusions_text` | text, up to 10,000 characters |  | HT; SA | CLIENT when client_visible and the card is verified | Optional | — |
| `client_visible` | true or false; when true and card is verified |  | HT; SA | CLIENT | Optional | Hidden items are internal references only |

### `hotel_verifications`

Created at stage: **Verification** · Default editor: HT; SA · Default visibility: INTERNAL · Assumptions: SPEC §8 stale rule, D-178

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `hotel_id` (FK) | references hotels |  | HT; SA | INTERNAL | At creation | — |
| `field_group` | one of the listed options | profile, rooms, venues, rates, availability, media, contacts, policies | HT; SA | CLIENT (freshness label) | At creation | — |
| `verified_at` | timestamp (UTC) |  | SYS when recorded; HT may backdate with a note | CLIENT (freshness label) | At creation | Recording one recomputes hotels.last_verified_at in the same transaction; the daily job compares it with the configured age and sets the freshness label |
| `verified_by` (FK) | references users |  | SYS (acting user) | INTERNAL | At creation | — |
| `source` | one of the listed options | phone, email, site_visit, website, contract | HT; SA | INTERNAL | At creation | — |
| `status` | one of the listed options | verified, unverified, stale | HT; SA | CLIENT (freshness label) | At creation | stale set by the daily job; shown as a label |
| `next_due_at` | timestamp (UTC); set by the server when recorded, verified_at plus the configured age |  | SYS | INTERNAL | System | Set by the server when the verification is recorded: verified_at plus configurations hotel.verification_policy maxAgeDays; a request cannot set it |
| `notes` | text, up to 10,000 characters |  | HT; SA | INTERNAL | Optional | — |

### `hotel_wedding_references`

Created at stage: **Hotel data entry** · Default editor: HT; SA · Default visibility: CLIENT when client_visible · Assumptions: GP-20 (Q9)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when client_visible | System | — |
| `hotel_id` (FK) | references hotels |  | HT; SA | CLIENT when client_visible | At creation | — |
| `project_id` (FK) | references wedding_projects; nullable, the AMPM wedding it refers to |  | HT; SA | CLIENT when client_visible | Optional | — |
| `event_year` | four-digit year; this year or earlier, in India (D-264) |  | HT; SA | CLIENT when client_visible | At creation | — |
| `guest_count` | integer, 0 or more |  | HT; SA | CLIENT when client_visible | Optional | — |
| `description_client` | text, up to 10,000 characters |  | HT; SA | CLIENT | Optional | — |
| `client_visible` | true only when consent_document_id is set |  | HT; SA | CLIENT when client_visible | Optional | Sharing audited |
| `consent_document_id` (FK) | references documents; consent from the referenced client (GP-20) |  | HT; SA | CLIENT when client_visible | Before client_visible | — |

### `saved_hotels`

Created at stage: **Discovery (client)** · Default editor: CO, CA, CV (own account); DP (demo); SYS back-fills project_id · Default visibility: CLIENT · Assumptions: GP-10, GP-27 · unique on account_id and hotel_id

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `account_id` (FK) | references client_accounts |  | CO, CA, CV (own account); DP (demo); SYS back-fills project_id | CLIENT | At creation | — |
| `hotel_id` (FK) | references hotels |  | CO, CA, CV (own account); DP (demo); SYS back-fills project_id | CLIENT | At creation | — |
| `project_id` (FK) | references wedding_projects; nullable, set when linked to a wedding (GP-27) |  | CO, CA, CV (own account); DP (demo); SYS back-fills project_id | CLIENT | Optional | Back-filled when a project is created (GP-27) |
| `saved_by_user_id` (FK) | references users |  | SYS (acting user) | CLIENT | At creation | — |
| `note` | text, up to 10,000 characters |  | CO, CA, CV (own account); DP (demo); SYS back-fills project_id | CLIENT | Optional | — |

### `hotel_info_requests`

Created at stage: **Hotel intake** · Default editor: SA; HT · Default visibility: INTERNAL · Assumptions: D-188, D-172, D-173 · SM and PM read the summary response model, without the recipient or the events (permission-matrix §5.3)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `reference` (unique) | HIR-<year>-<n>: the creation year (UTC) and a number from the sequence hotel_info_request_ref_seq, four digits at least; unique |  | SYS | INTERNAL | System | Drawn when the request is created; the sequence never resets |
| `kind` | one of the listed options | onboarding, refresh | SA; HT, at creation | INTERNAL | At creation | — |
| `target` | one of the listed options | existing, new | SA; HT, at creation | INTERNAL | At creation | — |
| `hotel_id` (FK) | references hotels; nullable for a new hotel until the merge |  | SA; HT | INTERNAL | At creation for target existing (CHECK hotel_info_requests_existing_has_hotel); set at the merge for target new | One live request per hotel: partial unique index hotel_info_requests_hotel_live_key; live means open, submitted, in_review or changes_requested; a soft-deleted request frees it |
| `proposed_name` | string, up to 255 characters |  | SA; HT | INTERNAL | At creation for target new (CHECK hotel_info_requests_new_has_name) | — |
| `proposed_destination_id` (FK) | references destinations |  | SA; HT | INTERNAL | Optional (D-281): when staff do not choose one, the reviewer chooses or adds it at the merge, which refuses a new hotel without one | — |
| `proposed_web_address` | an http or https address, up to 255 characters, as staff typed it |  | SA; HT | INTERNAL | Optional (D-192): staff may not know the hotel's website when they invite it | — |
| `proposed_web_address_key` | core normaliseWebAddress of proposed_web_address, up to 2,048 characters |  | SYS | INTERNAL | System, for target new when a website is given; null otherwise | One live new-hotel request per key: partial unique index hotel_info_requests_web_address_live_key; live means open, submitted, in_review or changes_requested; a soft-deleted request frees it |
| `official_website` | string, up to 255 characters; entered by staff |  | SA; HT | INTERNAL | Optional | — |
| `switchboard_phone` | E.164 format, default +91 |  | SA; HT | INTERNAL | Optional | — |
| `switchboard_source` | string, up to 255 characters; where staff found the switchboard number |  | SA; HT | INTERNAL | Optional | — |
| `is_test` | true or false; a Super Admin's test request |  | SA only, at creation | INTERNAL | Optional | Left out of the queue unless asked for, and out of the measures; a test request targets a draft hotel or a new hotel only |
| `status` | one of the listed options | open, submitted, in_review, changes_requested, merged, rejected, revoked | SA; HT | INTERNAL | At creation | Per permission-matrix §7 Hotel information request; each change writes an event and is audited; expiry is worked out from expires_at, never stored as a status |
| `expires_at` | creation plus linkValidityDays (configurations hotel_form.policy); extended by up to maxExtensionDays past the first expiry |  | SYS at creation; SA, HT extend it | INTERNAL | At creation | The link stops working after it; the queue and the expiry sweeps read it with status |
| `status_only_until` | timestamp (UTC); set at the merge |  | SYS | INTERNAL | Optional | Set at the merge: merged_at plus statusOnlyDays |
| `display_label` | string, up to 255 characters; the staff label shown in emails and lists |  | SA; HT | INTERNAL | Optional | — |
| `staff_note` | text, up to 10,000 characters |  | SA; HT | INTERNAL | Optional | — |
| `token_hash` (unique) | SHA-256 of the link's secret (hfl_ and the base64url of 32 random bytes); unique; the secret itself is never stored, logged or audited |  | SYS | SECRET | At creation | Replaced at each reissue |
| `token_generation` | integer, 1 or more |  | SYS | INTERNAL | System | Plus 1 at each reissue; sessions opened with an older generation end |
| `link_issued_at` | timestamp (UTC) |  | SYS | INTERNAL | System | Set at creation and at each reissue |
| `link_emailed_at` | timestamp (UTC) |  | SYS | INTERNAL | System | Set when the link email is queued to recipient_email |
| `recipient_name` | string, up to 255 characters, as AMPM entered it |  | SA; HT | RESTRICTED-CONTACT | Optional | — |
| `recipient_email` | valid email address, stored lowercase; -CONTACT, as AMPM entered it |  | SA; HT | RESTRICTED-CONTACT | Optional | The only address the link and the hotel's later emails go to |
| `prefill_mode` | one of the listed options | none | SYS | INTERNAL | Optional | none in version 1: the form shows nothing from the catalogue |
| `revision` | integer, 0 or more; submitted revisions, from 0 |  | SYS | INTERNAL | System | Plus 1 at each submit |
| `submitted_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `submitted_by_person_id` (FK) | references hotel_info_request_people (foreign key from Slice 7b) |  | SYS | INTERNAL | Optional | — |
| `reviewer_user_id` (FK) | references users |  | SYS (acting user) | INTERNAL | Optional | The reviewer holding the claim while in_review |
| `review_started_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `changes_requested_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `rejected_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `reject_reason` | text, up to 10,000 characters; internal |  | SA; HT, when rejecting | RESTRICTED-NOTES | Optional | — |
| `merged_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `merge_plan_hash` | SHA-256 of the merge plan |  | SYS | INTERNAL | Optional | — |
| `revoked_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `revoke_reason` | text, up to 10,000 characters |  | SA; HT, when revoking; SYS when the hotel is deleted | INTERNAL | Optional | — |
| `retention_class` | hotel_intake |  | SYS | INTERNAL | System | Retention candidates are proposed for a Super Admin to approve (A-17) |

### `hotel_info_request_events`

Created at stage: **Hotel intake** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: D-188 · append-only by convention: written in the transaction that makes the change; the Hotel team's history of a request (the audit log stays the Super Admin's)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `request_id` (FK) | references hotel_info_requests |  | SYS | INTERNAL | At creation | — |
| `event_type` | one of the listed options | created, link_reissued, link_emailed, share_recorded, updated, expiry_extended, revoked, code_requested, person_verified, person_updated, submitted, correction_requested, consent_withdrawn, removal_requested | SYS | INTERNAL | At creation | A section's autosave writes no event (D-190): a request's last activity comes from its sections |
| `actor_kind` | one of the listed options | staff, hotel_person, system | SYS | INTERNAL | At creation | — |
| `actor_user_id` (FK) | references users; the staff user, when staff acted |  | SYS (acting user) | INTERNAL | When actor_kind is staff | — |
| `actor_person_id` (FK) | references hotel_info_request_people (foreign key from Slice 7b) |  | SYS | INTERNAL | When actor_kind is hotel_person, except code_requested (no person yet) | — |
| `detail_json` | valid JSON; personal data masked before storage; never the link's secret, and never text a hotel typed (a correction's message stays in its own row) |  | SYS | INTERNAL | Optional | — |
| `occurred_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |

### `hotel_info_request_people`

Created at stage: **Hotel intake** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: D-189, D-172, D-180 · created only when a correct code is entered; one live person per request and phone (partial unique index hotel_info_request_people_request_phone_live_key, while neither removed nor deleted)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `request_id` (FK) | references hotel_info_requests |  | SYS | INTERNAL | At creation | — |
| `full_name` | string, up to 255 characters |  | The person, inside a form session (PATCH /hotel-form/me) | RESTRICTED-CONTACT | At creation | Taken from the claim when a new person's code is entered; a returning person keeps theirs |
| `designation` | one of the core designations, or Other; up to 255 characters |  | The person, inside a form session (PATCH /hotel-form/me) | RESTRICTED-CONTACT | At creation | — |
| `phone` | E.164 format (CHECK hotel_info_request_people_phone_e164) |  | SYS | RESTRICTED-CONTACT | At creation | A returning person is found by request and phone; a new mobile needs a new code |
| `code_entered_at` | timestamp (UTC); the latest correct code; a row exists only after one |  | SYS | INTERNAL | System | Set by each correct code, the latest kept |
| `phone_verified_at` | timestamp (UTC); set only by an SMS code |  | SYS | INTERNAL | When an SMS code is entered | Set only by an SMS code: the review shows Mobile checked by SMS, otherwise Mobile not checked |
| `code_delivery` | one of the listed options; how the latest correct code was delivered | sms, screen | SYS | INTERNAL | System | How the latest correct code reached the person |
| `removed_at` | timestamp (UTC); AMPM removed the person: their sessions end and their place is freed |  | SA; HT | INTERNAL | When AMPM removes the person | Ends the person's sessions and frees their place among maxPeople |
| `removed_by` | references users |  | SYS (acting user) | INTERNAL | With removed_at | — |
| `last_seen_at` | timestamp (UTC) |  | SYS | INTERNAL | Optional | Written at most once a minute |
| `masked_at` | CHECK hotel_info_request_people_masked_cleared |  | SA | INTERNAL | When the Super Admin masks the person | Empties the name, designation and phone, removes the person and clears their codes', consents' and change log's personal values; cannot be undone |
| `masked_by` | references users |  | SYS (acting user) | INTERNAL | With masked_at | — |

### `hotel_info_request_challenges`

Created at stage: **Hotel intake** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: D-189, D-174, D-180 · one per code; a verified challenge carries the session it opens; never a users row or an auth token

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `request_id` (FK) | references hotel_info_requests |  | SYS | INTERNAL | At creation | — |
| `link_generation` | integer, 1 or more: the request's token_generation when the code was issued |  | SYS | INTERNAL | System | A reissued link ends the challenge and its session; a code SMS names it for the send gate |
| `claimed_full_name` | string, up to 255 characters |  | The claimant, at a code request | RESTRICTED-CONTACT | Optional | Cleared when the code is entered or the challenge is retired (CHECK hotel_info_request_challenges_claim_cleared) |
| `claimed_designation` | one of the core designations, or Other; up to 255 characters |  | The claimant, at a code request | RESTRICTED-CONTACT | Optional | Cleared when the code is entered or the challenge is retired (CHECK hotel_info_request_challenges_claim_cleared) |
| `claimed_phone` | E.164 format (CHECK hotel_info_request_challenges_claimed_phone_e164) |  | The claimant, at a code request | RESTRICTED-CONTACT | Optional | Cleared when the code is entered or the challenge is retired (CHECK hotel_info_request_challenges_claim_cleared) |
| `claimed_notice_version` | the current privacy notice version (core); a stale one is refused with the form was updated |  | The claimant, at a code request | INTERNAL | Optional | Recorded on the privacy notice consent when the code is entered; Cleared when the code is entered or the challenge is retired (CHECK hotel_info_request_challenges_claim_cleared) |
| `delivery` | one of the listed options | sms, screen | SYS | INTERNAL | System | sms exactly while an SMS provider is configured and SMS_HOTEL_FORM_TEMPLATE is set; otherwise the code is shown on screen and no SMS is queued |
| `destination_hash` | HMAC-SHA256 of the E.164 mobile under HKDF ampm/hotel-form-address, 64 hex characters |  | SYS | SECRET | System | Keys the per-mobile limits; after 3 burned challenges for a mobile and request within an hour, that mobile is locked for an hour |
| `code_hmac` | HMAC-SHA256 of the code bound to the challenge's id under HKDF ampm/hotel-form-code, 64 hex characters; the code is never logged, is returned only in on-screen mode, and is stored nowhere else, except that in SMS mode its queued SMS notification holds it in its render data until the SMS is sent or fails, when that data is cleared, as for a client sign-in code (D-044) |  | SYS | SECRET | System | — |
| `code_expires_at` | 5 minutes after issue |  | SYS | INTERNAL | System | Refused after expiry |
| `attempts` | integer, 0 to 5 (CHECK hotel_info_request_challenges_attempts_range) |  | SYS | INTERNAL | System | Each try is reserved by an atomic increment while the challenge is unused, unretired, unexpired and under 5 |
| `used_at` | timestamp (UTC); the code was entered |  | SYS | INTERNAL | When the code is entered | Single use: a used code is refused |
| `retired_at` | timestamp (UTC); set when the challenge is retired, as when a newer code for the same request and mobile is issued |  | SYS | INTERNAL | When the challenge is retired | Set when a newer code for the same request and mobile is issued |
| `person_id` (FK) | references hotel_info_request_people; set only when the code is entered (CHECK hotel_info_request_challenges_person_on_use) |  | SYS | INTERNAL | Optional | — |
| `session_token_hash` (unique) | SHA-256 of the form session's token (hfs_ and the base64url of 32 random bytes); unique; the token itself is never stored |  | SYS | SECRET | Optional | Only on a challenge that verified a person (CHECK hotel_info_request_challenges_session_on_verified) |
| `session_started_at` | timestamp (UTC) |  | SYS | INTERNAL | With session_token_hash | A session ends 12 hours after it starts |
| `session_last_seen_at` | timestamp (UTC); written at most once a minute |  | SYS | INTERNAL | Optional | Written at most once a minute; a session ends after 2 hours idle |
| `session_ended_at` | timestamp (UTC); sign-out, a fourth session, or a removal |  | SYS | INTERNAL | When the session ends | Set at sign-out, when a person's fourth session ends the oldest, or when the person is removed |
| `ip_address` | the caller's address |  | SYS | RESTRICTED-CONTACT | Optional | — |
| `user_agent` | string, up to 512 characters |  | SYS | RESTRICTED-CONTACT | Optional | — |

### `hotel_info_request_consents`

Created at stage: **Hotel intake** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: D-189, D-190, D-180 · append-only by convention: created, then only withdrawn

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `person_id` (FK) | references hotel_info_request_people |  | SYS | INTERNAL | At creation | — |
| `kind` | one of the listed options | privacy_notice, accuracy_attestation, display_authorisation | SYS | INTERNAL | At creation | privacy_notice is recorded when a person's code is entered; accuracy_attestation (7.4) and display_authorisation (7.5) at each submit, bound to its revision (D-190) |
| `text_version` | the version of the text consented to (core constants), up to 64 characters; a stale one is refused with the form was updated |  | SYS | INTERNAL | At creation | — |
| `granted` | true or false; 7.5's Yes or No; always true for the notice and 7.4 |  | SYS | INTERNAL | At creation | 7.5's Yes or No; always true for the notice and for 7.4, which submit refuses without |
| `revision_hash` | the answers_hash of the submitted revision a declaration binds to, 64 hex characters; null for the privacy notice (CHECK hotel_info_request_consents_revision_hash_by_kind) |  | SYS | INTERNAL | For accuracy_attestation and display_authorisation | — |
| `recorded_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `ip_address` | the caller's address |  | SYS | RESTRICTED-CONTACT | Optional | — |
| `withdrawn_at` | timestamp (UTC) |  | The person, inside a form session; SA | INTERNAL | When the consent is withdrawn | Withdrawing is as easy as consenting; a Super Admin review follows |
| `withdrawal_source` | one of the listed options | contributor, staff | SYS | INTERNAL | With withdrawn_at | — |
| `withdrawn_by_user_id` | references users; set for a staff withdrawal |  | SYS (acting user) | INTERNAL | Optional | — |

### `hotel_info_request_sections`

Created at stage: **Hotel intake** · Default editor: The hotel person, inside a form session (PUT /hotel-form/draft/sections/:sectionKey) · Default visibility: INTERNAL · Assumptions: D-190, D-180 · one row per request and section (unique key hotel_info_request_sections_request_id_section_key_key), made at the section's first save; a save that changes nothing writes nothing

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `request_id` (FK) | references hotel_info_requests |  | The hotel person, inside a form session (PUT /hotel-form/draft/sections/:sectionKey) | INTERNAL | At creation | — |
| `section_key` | one of core HOTEL_FORM_SECTION_KEYS | property, contact, rooms, venues, booking_terms, food_beverage, fact_sheet_media | SYS | INTERNAL | At creation | — |
| `schema_version` | integer, 1 or more: core HOTEL_FORM_SCHEMA_VERSIONS for the section (CHECK hotel_info_request_sections_version_from_one) |  | SYS | INTERNAL | At creation | — |
| `answers_json` | one JSON object (CHECK hotel_info_request_sections_answers_object) that the section's core draft schema reads: unknown keys refused, every field optional, the catalogue's bounds, a Google Maps link, an https website, a PIN, phones in E.164, areas with their unit; at most 32 KB of canonical JSON, 96 KB for rooms and venues; at most 60 room rows, 40 venue rows, 3 contacts and 12 other layouts a venue |  | The hotel person, inside a form session (PUT /hotel-form/draft/sections/:sectionKey) | RESTRICTED-CONTACT | At creation | Refused over a cap with 400 naming it |
| `content_hash` | SHA-256 of the answers' canonical JSON (core canonicalJson), 64 hex characters (CHECK hotel_info_request_sections_content_hash_sha256) |  | SYS | INTERNAL | At creation | A save with the same hash and the same no_changes writes nothing |
| `version` | integer, 1 or more (CHECK hotel_info_request_sections_version_from_one) |  | SYS | INTERNAL | At creation | 1 at the first save, plus 1 at every change; a save based on an older version is refused with 409, which carries the newer version, its answers, and who saved it when |
| `is_complete` | true or false; every question of AMPM's PDF in the section answered, or No changes |  | SYS | INTERNAL | At creation | Recomputed at every save (core isHotelFormSectionComplete): every question of AMPM's PDF in the section answered, or no_changes |
| `no_changes` | true or false; a refresh's No changes since last time |  | The hotel person, on a refresh request | INTERNAL | At creation | No changes since last time: the section counts as complete and submit does not read it |
| `last_editor_person_id` (FK) | references hotel_info_request_people |  | SYS | INTERNAL | At creation | — |
| `last_edited_at` | timestamp (UTC) |  | SYS | INTERNAL | At creation | Shown on the hub, in a conflict and in the colleague warning before submit |

### `hotel_info_request_revisions`

Created at stage: **Hotel intake** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: D-190, D-180 · immutable: created at each submit and only read after (by repository convention); one per request and revision (unique key hotel_info_request_revisions_request_id_revision_key)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `request_id` (FK) | references hotel_info_requests |  | SYS | INTERNAL | At creation | — |
| `revision` | integer, 1 or more (CHECK hotel_info_request_revisions_revision_from_one) |  | SYS | INTERNAL | At creation | The request's revision plus 1 at each submit |
| `answers_json` | one JSON object holding every section (CHECK hotel_info_request_revisions_answers_shape) |  | SYS | RESTRICTED-CONTACT | At creation | — |
| `answers_hash` | SHA-256 of the answers' canonical JSON, 64 hex characters (CHECK hotel_info_request_revisions_answers_hash_sha256) |  | SYS | INTERNAL | At creation | Both declarations bind to it; a repeated submit with the same hash answers the same |
| `files_json` | a JSON list of each kept file: id, slot, row, kind, size, SHA-256 and caption (CHECK hotel_info_request_revisions_answers_shape; core hotelFormRevisionFile) |  | SYS | INTERNAL | At creation | The hash covers the files with the answers once any is kept (D-197 §4) |
| `submitted_by_person_id` (FK) | references hotel_info_request_people |  | SYS | INTERNAL | At creation | — |
| `submitted_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | At creation | Also set on the request, with submitted_by_person_id |

### `hotel_info_request_corrections`

Created at stage: **Hotel intake** · Default editor: The hotel person, inside a form session (POST /hotel-form/corrections) · Default visibility: INTERNAL · Assumptions: D-190, D-180 · staff read it and mark it done, or put it back to do (D-272); at most 5 a day per request

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `request_id` (FK) | references hotel_info_requests |  | The hotel person, inside a form session (POST /hotel-form/corrections) | INTERNAL | At creation | — |
| `person_id` (FK) | references hotel_info_request_people |  | SYS | INTERNAL | At creation | — |
| `message` | 1 to 2,000 characters, not blank (CHECK hotel_info_request_corrections_message_not_blank) |  | The hotel person, inside a form session (POST /hotel-form/corrections) | RESTRICTED-CONTACT | At creation | Never in an event, a notice or a log; staff are told a correction arrived, not what it says |
| `handled_at` | set with handled_by (CHECK hotel_info_request_corrections_handled_together) |  | SA; HT (PATCH corrections, D-272) | INTERNAL | With handled_by | — |
| `handled_by` | the staff user who handled it |  | SYS (acting user) | INTERNAL | With handled_at | — |

### `hotel_info_request_files`

Created at stage: **Hotel intake** · Default editor: The hotel person, inside a form session (POST /hotel-form/files) · Default visibility: INTERNAL · Assumptions: D-197, D-187, D-180 · registered, then its bytes sent once and checked as every upload (D-187); never deleted automatically: a file never sent is marked expired by the hourly sweep, a removal keeps the bytes

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated; made by the page, so a retried register answers the same file |  | The page (a UUID it makes, so a retried register answers the same file) | INTERNAL | System | — |
| `request_id` (FK) | references hotel_info_requests |  | The hotel person, inside a form session (POST /hotel-form/files) | INTERNAL | At creation | — |
| `slot` | one of core HOTEL_FORM_FILE_SLOTS; its kinds, caps and live count from HOTEL_FORM_FILE_SLOT_RULES | fact_sheet, food_menu, beverage_menu, floor_plan, photo_property, photo_room, photo_venue, photo_dining | The hotel person, inside a form session (POST /hotel-form/files) | INTERNAL | At creation | — |
| `row_id` | a room or venue row of the draft |  | The hotel person, inside a form session (POST /hotel-form/files) | INTERNAL | For a room's or a venue's photos only | — |
| `original_name` | printable, 1 to 255 characters |  | The hotel person, inside a form session (POST /hotel-form/files) | RESTRICTED-CONTACT | At creation | — |
| `declared_size_bytes` | positive, at most the slot's largest cap; the bytes sent must match it exactly |  | The hotel person, inside a form session (POST /hotel-form/files) | INTERNAL | At creation | — |
| `declared_type` | kept as the browser declared it, never trusted |  | The hotel person, inside a form session (POST /hotel-form/files) | INTERNAL | Optional | — |
| `status` | enum registered / stored / rejected / removed / expired | registered, stored, rejected, removed, expired | SYS | INTERNAL | At creation | stored once the checks pass; rejected with its reason; removed by a removal or a replacement; expired by hotel_form.files.expire |
| `rejection_reason` | a content check's reason, infected or over_cap |  | SYS | INTERNAL | When rejected | — |
| `detected_type` | the kind the bytes were found to be |  | SYS | INTERNAL | Optional | — |
| `size_bytes` | integer, 0 or more; of the bytes kept |  | SYS | INTERNAL | When stored | — |
| `sha256` | 64 hex characters |  | SYS | INTERNAL | When stored | — |
| `replaces_file_id` (FK) | a stored file of the same slot and row |  | The hotel person, inside a form session (POST /hotel-form/files) | INTERNAL | Optional | Retired once this file is kept |
| `document_id` | UUID; the document kept for it (a document slot) |  | SYS | INTERNAL | Optional | The documents row kept for a document slot's file |
| `media_id` | UUID; the photo kept for it (a photo slot) |  | SYS | INTERNAL | Optional | The media_assets row kept for a photo slot's file |
| `caption` | at most 255 characters |  | The hotel person, inside a form session (POST /hotel-form/files) | RESTRICTED-CONTACT | Optional | — |
| `uploaded_by_person_id` (FK) | references hotel_info_request_people |  | SYS | INTERNAL | At creation | — |
| `registered_until` | timestamp (UTC); a registered file's place is held until then |  | SYS | INTERNAL | At creation | The register's time plus the configured minutes |
| `content_started_at` | timestamp (UTC); the claim of the send in flight |  | SYS | INTERNAL | System | The claim of the send in flight; a stale claim is taken over after 2 minutes |
| `storage_key` | hotel_info_request/<request>/files/<file>; never answered |  | SYS | SECRET | Optional | — |
| `stored_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `removed_at` | timestamp (UTC); a removal keeps the bytes |  | SYS | INTERNAL | System | Set by a removal or a replacement; the bytes are kept |
| `removed_by_person_id` (FK) | references hotel_info_request_people |  | SYS | INTERNAL | Optional | — |
| `retention_class` | hotel_intake |  | SYS | INTERNAL | At creation | — |

---

## 5. Module D — Hotel consultancy

### `hotel_enquiries`

Created at stage: **Discovery (client request)** · Default editor: CO, CA (client fields at creation); HT; SA; PM (a) · Default visibility: CLIENT · Assumptions: A-9 (Q9), GP-5, GP-27

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `account_id` (FK) | references client_accounts |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | At creation | — |
| `project_id` (FK) | references wedding_projects; nullable before a project exists |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | Optional | Back-filled when the project is created (GP-27) |
| `hotel_id` (FK) | references hotels |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | At creation | — |
| `requested_by_user_id` (FK) | references users |  | SYS (acting user) | CLIENT | At creation | — |
| `assigned_user_id` (FK) | references users |  | HT; SA | INTERNAL | Before status awaiting_hotel | Assignee notified |
| `service_agreement_id` (FK) | references service_agreements; nullable (GP-5) |  | CO, CA (client fields at creation); HT; SA; PM (a) | INTERNAL | Optional | Paid work beyond availability checks waits for an active agreement (GP-5) |
| `status` | one of the listed options | draft, submitted, awaiting_hotel, response_received, negotiating, visit_scheduled, proposal_received, client_decision, confirmed, closed | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | At creation | Per §7; confirmed requires a confirmed booking milestone and a signed contract; client notified on each change |
| `date_from` | date; today or later in India when asked or saved as a draft (D-264) |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | At creation | — |
| `date_to` | date; not before date_from |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | At creation | — |
| `dates_flexible` | true or false |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | Optional | — |
| `guest_estimate` | integer, 0 or more |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | At creation | — |
| `rooms_required` | integer, 0 or more |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | Optional | Starting point for room blocks |
| `budget_amount_min` | numeric(14,2), 0 or more; nullable (the client's own estimate) |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | Optional | — |
| `budget_amount_max` | numeric(14,2), 0 or more; nullable |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | Optional | — |
| `budget_currency` | string, up to 255 characters; default INR (A-16) |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | Optional | — |
| `functions_summary` | text, up to 10,000 characters |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | Optional | — |
| `contact_preference` | string, up to 255 characters |  | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | Optional | — |
| `notes_client` | text, up to 10,000 characters |  | CO, CA; HT | CLIENT | Optional | — |
| `requested_services` | hotel_assistance service keys offered (active service_types); default empty |  | CO, CA | CLIENT | Optional | Shown on the CP-07 review and the staff detail; chargeable ones need an agreement before work (U-3) |
| `notes_internal` | text, up to 10,000 characters |  | CO, CA (client fields at creation); HT; SA; PM (a) | RESTRICTED-NOTES | Optional | — |
| `submitted_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `closed_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `outcome` | one of the listed options | booked, declined, no_availability, withdrawn | CO, CA (client fields at creation); HT; SA; PM (a) | CLIENT | Before status closed | Hotel conversion report |

### `hotel_enquiry_events`

Created at stage: **Consultancy** · Default editor: HT; SA; PM (a); SYS for status changes · Default visibility: CLIENT unless internal_only · Assumptions: SPEC §12 negotiation test

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT unless internal_only | System | — |
| `enquiry_id` (FK) | references hotel_enquiries |  | HT; SA; PM (a); SYS for status changes | CLIENT unless internal_only | At creation | — |
| `event_type` | one of the listed options | submitted, sent_to_hotel, hotel_response, negotiation_note, client_update, status_change, visit, proposal | HT; SA; PM (a); SYS for status changes | CLIENT unless internal_only | At creation | — |
| `occurred_at` | timestamp (UTC) |  | HT; SA | CLIENT unless internal_only | At creation | — |
| `user_id` (FK) | references see data model |  | SYS (acting user) | CLIENT unless internal_only | System | — |
| `summary` | text, up to 10,000 characters |  | HT; SA; PM (a); SYS for status changes | CLIENT unless internal_only | Optional | — |
| `internal_only` | true or false; true hides the event from the client entirely |  | HT; SA; PM (a); SYS for status changes | CLIENT unless internal_only | Optional | Hidden from the client serialiser; always true for sent_to_hotel, hotel_response and negotiation_note, whatever is sent (D-261) |
| `document_id` (FK) | references see data model |  | HT; SA; PM (a); SYS for status changes | CLIENT unless internal_only | Optional | — |

### `site_visits`

Created at stage: **Consultancy** · Default editor: HT; SA; PM (a); CO, CA for client_feedback · Default visibility: CLIENT

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `enquiry_id` (FK) | references hotel_enquiries |  | HT; SA; PM (a); CO, CA for client_feedback | CLIENT | At creation | — |
| `hotel_id` (FK) | references hotels |  | HT; SA; PM (a); CO, CA for client_feedback | CLIENT | At creation | — |
| `scheduled_at` | timestamp (UTC) |  | HT; PM (a) | CLIENT | At creation | The client is told of a new day and reminded before it (D-265); enquiry status visit_scheduled |
| `status` | one of the listed options | proposed, confirmed, completed, cancelled | HT; SA; PM (a); CO, CA for client_feedback | CLIENT | At creation | Transitions per permission-matrix §7; each transition audited; notifications per §8 |
| `attendees_text` | text, up to 10,000 characters |  | HT; SA; PM (a); CO, CA for client_feedback | CLIENT | Optional | — |
| `outcome_internal` | text, up to 10,000 characters |  | HT; SA; PM (a); CO, CA for client_feedback | RESTRICTED-NOTES | Optional | — |
| `client_feedback` | text, up to 10,000 characters |  | CO, CA | CLIENT | Optional | — |
| `client_reminded_at` | timestamp (UTC); nullable; when the client was reminded of this day (D-265) |  | SYS | INTERNAL | System | Set when the reminder is sent; cleared when the day moves (D-265) |

### `hotel_proposals`

Created at stage: **Consultancy** · Default editor: HT; SA; PM (a) · Default visibility: CLIENT when shared · Assumptions: A-4 (Q4), P-3 (Q4)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when shared | System | — |
| `enquiry_id` (FK) | references hotel_enquiries |  | HT; SA; PM (a) | CLIENT when shared | At creation | — |
| `hotel_id` (FK) | references hotels |  | HT; SA; PM (a) | CLIENT when shared | At creation | — |
| `version_number` | integer, 1 or more; increments by 1 within its parent; immutable once shared |  | HT; SA; PM (a) | CLIENT when shared | At creation | A new version supersedes earlier approvals (SPEC §12) |
| `status` | one of the listed options | draft, shared, revision_requested, accepted, declined, superseded | HT; SA; PM (a) | CLIENT when shared | At creation | shared notifies client approvers; accepted locks the version; a new version supersedes |
| `valid_until` | date; today or later in India when drafted, edited or shared (D-264); the client can accept or decline until that day ends in India (D-282) |  | HT; SA; PM (a) | CLIENT when shared | Optional | Expired proposals flagged on the enquiry |
| `client_total_amount` | numeric(14,2), 0 or more; (A-4) |  | HT; SA; PM (a) | CLIENT | Before status shared | Client decision and budget line |
| `internal_total_amount` | numeric(14,2), 0 or more; hotel net or commission basis |  | HT; SA; PM (a) | RESTRICTED-FINANCE | Optional | Hotel margin report |
| `currency` | ISO 4217 code, default INR (A-16) |  | HT; SA; PM (a) | CLIENT when shared | At creation | — |
| `document_id` (FK) | references see data model |  | HT; SA; PM (a) | CLIENT when shared | Before status shared | — |
| `shared_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT when shared | System | — |
| `decided_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT when shared | System | — |
| `decided_by_user_id` (FK) | references users |  | SYS (acting user) | CLIENT when shared | System | — |
| `approval_id` (FK) | references approvals |  | SYS | CLIENT when shared | Optional | — |
| `supersedes_proposal_id` (FK) | references hotel_proposals |  | SYS | CLIENT when shared | Optional | — |

### `hotel_proposal_lines`

Created at stage: **Consultancy** · Default editor: HT; SA; PM (a) · Default visibility: CLIENT when client_visible

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when client_visible | System | — |
| `proposal_id` (FK) | references hotel_proposals |  | HT; SA; PM (a) | CLIENT when client_visible | At creation | — |
| `item_type` | string, up to 255 characters; same enumeration as hotel_rate_items |  | HT; SA; PM (a) | CLIENT when client_visible | At creation | — |
| `description` | text, up to 10,000 characters |  | HT; SA; PM (a) | CLIENT when client_visible | At creation | — |
| `quantity` | numeric, more than 0 |  | HT; SA; PM (a) | CLIENT when client_visible | At creation | — |
| `unit_amount` | numeric(14,2), 0 or more |  | HT; SA; PM (a) | CLIENT when client_visible | At creation | — |
| `total_amount` | quantity multiplied by unit_amount |  | HT; SA; PM (a) | CLIENT when client_visible | At creation | — |
| `client_visible` | true or false |  | HT; SA; PM (a) | CLIENT when client_visible | Optional | Sharing change audited; switches the client serialiser |

### `booking_milestones`

Created at stage: **Consultancy / booking** · Default editor: HT; SA; PM (a); FA for amounts and paid milestones · Default visibility: CLIENT · Assumptions: A-4 (Q4) for amounts

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `enquiry_id` (FK) | references hotel_enquiries |  | HT; SA; PM (a); FA for amounts and paid milestones | CLIENT | At creation | — |
| `project_id` (FK) | references wedding_projects; nullable |  | HT; SA; PM (a); FA for amounts and paid milestones | CLIENT | Optional | — |
| `milestone_type` | one of the listed options | hold_placed, contract_sent, contract_signed, advance_paid, rooming_list_due, balance_due, confirmed | HT; SA; PM (a); FA for amounts and paid milestones | CLIENT | At creation | — |
| `due_at` | timestamp (UTC) |  | HT; PM (a) | CLIENT | Optional | The client is reminded before a step of theirs; overdue once the day is over in India (D-265) |
| `completed_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `client_reminded_at` | timestamp (UTC); nullable; when the client was reminded of this due date (D-265) |  | SYS | INTERNAL | System | Set when the reminder is sent; cleared when the due date moves (D-265) |
| `status` | one of the listed options | pending, done, overdue, cancelled | HT; SA; PM (a); FA for amounts and paid milestones | CLIENT | At creation | done on the confirmed milestone enables enquiry status confirmed |
| `amount` | numeric(14,2), 0 or more |  | HT; SA; PM (a); FA for amounts and paid milestones | CLIENT when the client pays the hotel directly; confirm (Q4) | Optional | — |
| `currency` | ISO 4217 code, default INR (A-16) |  | HT; SA; PM (a); FA for amounts and paid milestones | CLIENT | Optional | — |
| `contract_id` (FK) | references contracts; written only as the wedding's contract with that hotel is signed or ended |  | SYS | INTERNAL | Before the confirmed milestone is done, on a wedding's enquiry | Marks the contract_signed step done; ending the contract takes it back (D-324) |
| `document_id` (FK) | references documents; the signed copy of an enquiry on no wedding (D-132) |  | HT; SA; PM (a); FA for amounts and paid milestones | CLIENT | Optional | — |

---

## 6. Module E — Wedding project

### `wedding_projects`

Created at stage: **Project setup** · Default editor: SA; SM (create); PM (a) · Default visibility: CLIENT · Assumptions: A-16 (Q16), A-18 (Q18), A-23 (Q23), A-28 (AM-8), SPEC §5 example rows

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `code` (unique) | generated AMPM-YYYY-NNN; unique |  | SYS | CLIENT | System | — |
| `account_id` (FK) | references client_accounts |  | SA; SM (create); PM (a) | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | SA; SM (create); PM (a) | CLIENT | At creation | — |
| `status` | one of the listed options | setup, planning, approvals, pre_production, ready, live, closure, closed, on_hold | SA; SM (create); PM (a) | CLIENT | At creation | closed requires the closure checklist complete and final accounts approved (permission-matrix §7) |
| `date_from` | date; tentative allowed early (SPEC §5) |  | SA; SM (create); PM (a) | CLIENT | At creation | Milestones, countdown and function date checks |
| `date_to` | date; not before date_from |  | SA; SM (create); PM (a) | CLIENT | At creation | Milestones, countdown and function date checks |
| `dates_tentative` | true or false; SPEC section 5, tentative allowed early |  | SA; SM (create); PM (a) | CLIENT | Optional | Tentative flag on the dashboard; cleared when confirmed |
| `destination_id` (FK) | references destinations |  | SA; SM (create); PM (a) | CLIENT | Optional | — |
| `primary_hotel_id` (FK) | references hotels; convenience pointer only (A-18) |  | SA; SM (create); PM (a) | CLIENT | Optional | — |
| `guest_estimate` | integer, 0 or more |  | SA; SM (create); PM (a) | CLIENT | Optional | Capacity checks and planning; replaced by confirmed attendance later |
| `guest_estimate_confirmed` | true or false |  | SA; SM (create); PM (a) | CLIENT | Optional | — |
| `timezone` | IANA time zone name; default Asia/Kolkata |  | SA; SM (create); PM (a) | CLIENT | At creation | — |
| `currency` | ISO 4217 code, default INR (A-16) |  | SA; SM (create); PM (a) | CLIENT | At creation | — |
| `primary_service_agreement_id` (FK) | references service_agreements |  | SA; SM (create); PM (a) | INTERNAL | Optional | — |
| `project_lead_user_id` (FK) | references users |  | SA; SM; PM (a) | CLIENT | At creation | Lead receives all project notifications |
| `is_demo` | true or false; fixed at creation |  | SA; SM (create); PM (a) | INTERNAL | Optional | — |
| `on_hold_reason` | string, up to 255 characters; internal: the team's reason |  | SA; SM (create); PM (a) | INTERNAL | Before status on_hold | Cleared when the wedding is resumed |
| `on_hold_client_message` | Only while status is on_hold |  | SA; SM (create); PM (a) | CLIENT | Optional | Shown on the family's pages; cleared when the wedding is resumed |
| `status_before_hold` | Never on_hold or closed |  | SYS | INTERNAL | System | Set by a hold; the status a resume goes back to, then cleared |
| `closed_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `archived_at` | timestamp (UTC); A-24, set on AMPM approval (Q23) |  | SYS | INTERNAL | System | — |
| `archived_by` (FK) | references users; nullable; the approving user (Q23) |  | SYS (acting user) | CLIENT | System | — |
| `client_access_until` | timestamp (UTC); closed_at plus three months (Q23) |  | SYS at closure: the end, in India, of the day so many months later as wedding_day.closing says (D-427) | CLIENT | System | Client memberships removed after this date (A-23) |
| `internal_notes` | text, up to 10,000 characters |  | SA; SM (create); PM (a) | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |

### `project_hotels`

Created at stage: **Project setup** · Default editor: PM (a); HT; SA · Default visibility: CLIENT · Assumptions: A-18 (Q18) · unique on project_id and hotel_id; one live primary hotel for a wedding (D-311)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | PM (a); HT; SA | CLIENT | At creation | — |
| `hotel_id` (FK) | references hotels |  | PM (a); HT; SA | CLIENT | At creation | — |
| `hotel_role` | one of the listed options; (A-18) | primary, overflow, venue_only | PM (a); HT; SA | CLIENT | At creation | A new primary leaves the earlier one as overflow; wedding_projects.primary_hotel_id follows (D-311) |
| `notes` | text, up to 10,000 characters |  | PM (a); HT; SA | INTERNAL | Optional | The team's own: left out of the family's page (CP-21, D-311) |

### `external_venues`

Created at stage: **Planning** · Default editor: PM (a); SA; HL (a) · Default visibility: CLIENT · Assumptions: A-18 (Q18) · added and taken off by PM (a) and SA; HT too (permission-matrix §5.5)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | PM (a); SA; HL (a) | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | PM (a); SA; HL (a) | CLIENT | At creation | — |
| `address` | text, up to 10,000 characters |  | PM (a); SA; HL (a) | CLIENT | Optional | — |
| `contact_name` | string, up to 255 characters |  | PM (a); SA; HL (a) | RESTRICTED-CONTACT | Optional | — |
| `contact_phone` | E.164 format, default +91 |  | PM (a); SA; HL (a) | RESTRICTED-CONTACT | Optional | — |
| `capacity` | whole number, 1 to 100,000 |  | PM (a); SA; HL (a) | CLIENT | Optional | — |
| `notes` | text, up to 10,000 characters |  | PM (a); SA; HL (a) | INTERNAL | Optional | The team's own: left out of the family's page (CP-21, D-311) |

### `wedding_changes`

Created at stage: **Planning** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: A-25 (Q25), R18, D-327 · written in the transaction that makes the change; no family route reads it

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | SYS | INTERNAL | At creation | — |
| `kind` | one of the listed options | wedding_dates, main_hotel, function_date, function_venue, budget_line, budget_total, client_request | SYS | INTERNAL | At creation | Decides which records it reaches, and so whose tasks it makes |
| `function_id` (FK) | a function of the same wedding |  | SYS | INTERNAL | Optional | — |
| `budget_line_id` (FK) | a line of the same wedding |  | SYS | INTERNAL | Optional | — |
| `client_request_id` (FK) | a request of the same wedding |  | SYS | INTERNAL | Optional | — |
| `facts_json` | by its kind, how it stood and how it stands; amounts are the family's, never AMPM's costs |  | SYS | INTERNAL | At creation | Takes in an earlier change of the same thing nobody had begun to look at |
| `changed_by_user_id` (FK) | references users; whoever made it: the one of the family who said yes, for an amount |  | SYS (acting user) | INTERNAL | At creation | Asked to look again only at their own records |
| `given_out_at` | timestamp (UTC); when its tasks were given out |  | SYS (when the action happens) | INTERNAL | System | Set as its tasks are made: one a person, important, due in weddings.large_changes.reviewDays |
| `withdrawn_at` | timestamp (UTC); put back, or taken into a later one, before anybody looked |  | SYS (when the action happens) | INTERNAL | System | Set when it is put back or taken into a later one, or its wedding is closed |
| `agreed_at` | timestamp (UTC); when the family agreed to the amount that came of their request |  | SYS (when the action happens) | INTERNAL | System | Set when the family agrees to an amount on the line; the line's page then stops saying what was promised |

---

## 7. Module F — Functions, programme and run-of-show

### `function_types`

Created at stage: **Configuration** · Default editor: SA · Default visibility: CLIENT

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `type_key` (unique) | lowercase snake_case; unique; mehendi, haldi, sangeet, ceremony, reception, brunch, other |  | SA | CLIENT | At creation | Made from the name when a type is added, and never changes (D-313) |
| `name` | string, up to 255 characters |  | SA | CLIENT | At creation | — |
| `sort_order` | integer, 0 or more; unique within its parent |  | SA | CLIENT | Optional | — |
| `is_active` | true or false |  | SA | CLIENT | Optional | A retired type stays on the functions that have it and is offered for no new one (D-313) |

### `functions`

Created at stage: **Planning** · Default editor: PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics · Default visibility: CLIENT · Assumptions: A-26 (AM-3), AM-2, P-8 (Q10)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | At creation | — |
| `function_type_id` (FK) | references function_types |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | At creation | — |
| `function_date` | date within the project range unless dates_tentative |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | At creation | Countdown, programme, attendance invites, capacity checks |
| `start_time` | time of day in the project time zone |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | Optional | — |
| `end_time` | time; needs start_time; earlier than it is the next morning, up to 16 hours after (D-313) |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | Optional | — |
| `venue_kind` | hotel_venue requires hotel_venue_id; external_venue requires external_venue_id | hotel_venue, external_venue, tbd | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | At creation | — |
| `hotel_venue_id` (FK) | a venue in one of the wedding's hotels (D-313) |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | Optional | That hotel stays on the wedding while the function stands |
| `external_venue_id` (FK) | a venue on the wedding's own list (D-313) |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | Optional | That venue stays on the wedding while the function stands |
| `guest_estimate` | integer, 0 or more |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | Optional | Compared with venue capacity; replaced by confirmed attendance |
| `theme` | string, up to 255 characters |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | Optional | — |
| `dress_code` | string, up to 255 characters |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | CLIENT | Optional | — |
| `status` | one of the listed options; (A-26) | planned, confirmed, cancelled | PM (a) confirms; PM (a) and SA cancel | CLIENT | At creation | Cancelled is final and keeps the record, its date and its programme (AC-07.4) |
| `cancelled_at` | timestamp (UTC); nullable; set with cancelled and with no other status (D-313) |  | SYS | CLIENT | System | Set when it is cancelled; the family sees it (D-313) |
| `readiness_status` | one of the listed options; derived from checklist (A-26) | not_started, in_progress, blocked, ready, live, completed | SYS from the readiness checklist; live by PM (a), HL (a) and SA; completed by PM (a) and SA | CLIENT | System | ready needs every required item done or excepted (A-26) |
| `went_live_at` | timestamp (UTC); nullable; exactly while live or completed (D-419) |  | SYS | CLIENT | System | Set when it goes live; taken back with it (D-419) |
| `ended_at` | timestamp (UTC); nullable; exactly while completed (D-419) |  | SYS | CLIENT | System | Set when it is over; taken back with it (D-419) |
| `readiness_exception_note` | text, up to 10,000 characters; documented authorised exception (SPEC section 7) |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | INTERNAL | When an exception is authorised | — |
| `readiness_exception_by` (FK) | references users |  | SYS (authorising user) | INTERNAL | System | — |
| `logistics_notes` | text, up to 10,000 characters; INTERNAL, how the function is run (D-313) |  | PM (a); SA; HL (a) | INTERNAL | Optional | How it is run: left out of the family's page (CP-23, D-313) |
| `internal_notes` | text, up to 10,000 characters |  | PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |

### `function_programme_items`

Created at stage: **Planning** · Default editor: PM (a); SA; HL (a) · Default visibility: CLIENT when client_visible

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when client_visible | System | — |
| `function_id` (FK) | references functions |  | PM (a); SA; HL (a) | CLIENT when client_visible | At creation | — |
| `start_time` | time of day in the project time zone |  | PM (a); SA; HL (a) | CLIENT when client_visible | At creation | — |
| `end_time` | time; earlier than start_time is past midnight, up to 16 hours after (D-313) |  | PM (a); SA; HL (a) | CLIENT when client_visible | Optional | — |
| `title` | string, up to 255 characters |  | PM (a); SA; HL (a) | CLIENT | At creation | — |
| `description` | text, up to 10,000 characters |  | PM (a); SA; HL (a) | CLIENT | Optional | — |
| `client_visible` | true or false; default true for one who may share, false for HL (a) (D-313) |  | PM (a); SA (the share right) | CLIENT when client_visible | Optional | Shared programme for the client and guests; sharing is audited |

### `run_of_show_items`

Created at stage: **Pre-production** · Default editor: PM (a); HL (a); SA; VC (a) for vendor cues · Default visibility: INTERNAL · Assumptions: A-1 (Q1) offline read cache

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | At creation | — |
| `function_id` (FK) | references functions |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | At creation | — |
| `sequence` | integer, 0 or more; unique within its parent; two at the same minute |  | SYS | INTERNAL | At creation | Settles two at the same minute; the clock settles the rest (D-407) |
| `planned_start` | timestamp (UTC) |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | At creation | — |
| `planned_end` | timestamp (UTC); not before planned_start |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | Optional | — |
| `cue` | string, up to 255 characters; what happens |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | At creation | — |
| `notes` | text, up to 10,000 characters |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | Optional | — |
| `owner_user_id` (FK) | one of AMPM's who reads the wedding's run of show; never with owner_name |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | Optional | Whoever calls the cue says where it is, whatever their role (D-407) |
| `owner_name` | up to 120 characters; never with owner_user_id |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | Optional | Somebody who is not AMPM's, such as the hotel's kitchen |
| `vendor_assignment_id` (FK) | a vendor the family has chosen, of the same wedding |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | Optional | Opens the cue to the Vendor Coordinator |
| `programme_item_id` (FK) | references see data model; nullable, the line it was taken from |  | SYS | INTERNAL | Optional | The line of the programme it was taken from, which is taken once |
| `status` | one of the listed options | pending, in_progress, done, skipped | Whoever calls it; PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | At creation | Live execution view; skipped cues reported |
| `actual_start` | timestamp (UTC) |  | SYS from the move to in_progress | INTERNAL | Optional | Live timeline and post-event report |
| `actual_end` | timestamp (UTC) |  | SYS from the move to done or skipped | INTERNAL | Optional | Live timeline and post-event report |
| `skip_reason` | text, up to 10,000 characters |  | PM (a); HL (a); SA; VC (a) for vendor cues | INTERNAL | When skipped | — |
| `version` | integer, 0 or more |  | SYS | INTERNAL | Optional | Counts up with each change; a phone that saw an older one is refused |

### `run_of_show_versions`

Created at stage: **Pre-production** · Default editor: SYS · Default visibility: INTERNAL · Written when the run of show is sent to the crew; never changed after (D-407)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | SYS | INTERNAL | At creation | — |
| `function_id` (FK) | references functions |  | SYS | INTERNAL | At creation | — |
| `version` | integer from 1; unique within the function |  | SYS | INTERNAL | At creation | — |
| `cues` | the cues as they were read when it was sent |  | SYS | INTERNAL | At creation | What Creative and the RSVP team read until the function begins; what is new since is worked out from it |
| `sent_by` (FK) | references users |  | SYS (acting user) | INTERNAL | System | — |
| `sent_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | At creation | — |

---

## 8. Module G — Budget and finance

### `budget_categories`

Created at stage: **Configuration** · Default editor: SA; FA · Default visibility: CLIENT

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `category_key` (unique) | unique; made from the name and never changed |  | SYS | CLIENT | At creation | — |
| `name` | string, up to 255 characters |  | SA; FA | CLIENT | At creation | — |
| `sort_order` | integer, 0 or more; unique within its parent |  | SA; FA | CLIENT | At creation | — |
| `is_active` | true or false |  | SA; FA | CLIENT | Optional | A retired category stays on the lines that have it; no other line can take it |

### `budget_lines`

Created at stage: **Planning** · Default editor: PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines · Default visibility: CLIENT when client_visible · Assumptions: A-4 (Q4), P-3 (Q4), A-25 (Q25)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when client_visible | System | — |
| `project_id` (FK) | references wedding_projects |  | PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines | CLIENT when client_visible | At creation | — |
| `function_id` (FK) | a function of the same wedding |  | PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines | CLIENT when client_visible | Optional | — |
| `category_id` (FK) | references budget_categories |  | PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines | CLIENT when client_visible | At creation | — |
| `title` | string, up to 255 characters |  | PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines | CLIENT | At creation | — |
| `description` | text, up to 10,000 characters |  | PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines | CLIENT | Optional | — |
| `estimate_amount` | 0 or more; fixed while the family decides on it |  | PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines | CLIENT | Before status proposed | Client budget summary; PM (a) cannot ask the family for amounts that move the whole budget beyond seniorPercent, SA can (D-327) |
| `approved_amount` | numeric(14,2), 0 or more; locked by the family's approval; only Finance corrects it |  | SYS from the approval that locked it, or the hotel proposal the family accepted; FA correction with a reason is audited as an override | CLIENT | Before status approved | Locked by approval; a new amount goes to the family again, and this one stands until they agree |
| `actual_amount` | numeric(14,2), 0 or more; amount billed to the client |  | FA; SA | CLIENT | Optional | Client variance = actual minus approved (SPEC §9) |
| `reviewed_amount` | numeric(14,2), 0 or more; INTERNAL; the agreed amount the team last planned around (D-327) |  | SYS | INTERNAL | Optional | The agreed amount the team last planned around; a new one beyond the limits of it is a large change (D-327) |
| `internal_cost_estimate` | 0 or more |  | PM (a); VC (a) for vendor lines; HT for hotel lines; FA; SA | RESTRICTED-FINANCE | Optional | Internal variance and margin |
| `status` | one of the listed options | draft, proposed, approved, committed, invoiced, paid, closed | SYS | CLIENT when client_visible | At creation | proposed when the family is asked; approved needs an approval row, or the hotel proposal the family accepted; committed when a contract is signed; invoiced and paid follow invoices and payments |
| `vendor_assignment_id` (FK) | references vendor_assignments; nullable; the vendor whose price the family agreed to for it (D-332) |  | SYS | INTERNAL | Optional | The vendor whose price the family agreed to for the line (D-332) |
| `hotel_proposal_id` (FK) | an accepted proposal on the same wedding; one line for each |  | SYS | INTERNAL | Optional | Makes the line, shared and approved at the proposal's price; opens its enquiry |
| `contract_id` (FK) | a contract of the same wedding, with the line's own side; one at a time |  | Whoever may change the contract | RESTRICTED-FINANCE | Optional | Signing the contract commits the line; ending it frees it (D-324) |
| `side` | hotel or vendor | hotel, vendor | PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines | INTERNAL | Optional | Decides whether HT or VC works on the line; neither can move it out of their own reach |
| `approval_id` (FK) | references approvals; nullable, unique; the approval whose yes set approved_amount |  | SYS | CLIENT when client_visible | Optional | — |
| `client_visible` | true or false |  | PM (a); FA; SA | CLIENT when client_visible | Optional | Sharing audited; asking the family shares the line; one they are asked about or approved cannot be hidden; hidden lines are excluded from the client summary |
| `internal_notes` | text, up to 10,000 characters |  | PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |

### `budget_line_versions`

Created at stage: **Planning** · Default editor: SYS · Default visibility: CLIENT · Assumptions: A-5 (Q5), SPEC §12 version lock · Written when the family is asked about a line; never changed after

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `budget_line_id` (FK) | references budget_lines |  | SYS | CLIENT | At creation | — |
| `version_number` | integer from 1; unique within the line |  | SYS | CLIENT | At creation | A new version supersedes earlier approvals (SPEC §12) |
| `title` | string, up to 255 characters; as it was asked |  | SYS | CLIENT | At creation | — |
| `description` | text, up to 10,000 characters; as it was asked |  | SYS | CLIENT | Optional | — |
| `amount` | 0 or more; the line's planned amount as it then stood |  | SYS | CLIENT | At creation | Becomes budget_lines.approved_amount with the family's yes |
| `approval_id` (FK) | references approvals; nullable, unique; set as the version is written |  | SYS | CLIENT | Optional | — |

### `cost_entries`

Created at stage: **Planning onwards** · Default editor: FA and SA; PM (a), VC (a) for vendor lines and HT for hotel lines write one down and change none · Default visibility: INTERNAL · Whole table: **RESTRICTED-FINANCE** · Assumptions: A-4 (Q4)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | RESTRICTED-FINANCE | System | — |
| `project_id` (FK) | references wedding_projects |  | FA and SA; PM (a), VC (a) for vendor lines and HT for hotel lines write one down and change none | RESTRICTED-FINANCE | At creation | — |
| `budget_line_id` (FK) | references budget_lines |  | FA and SA; PM (a), VC (a) for vendor lines and HT for hotel lines write one down and change none | RESTRICTED-FINANCE | At creation | — |
| `vendor_assignment_id` (FK) | references vendor_assignments; nullable |  | FA and SA; PM (a), VC (a) for vendor lines and HT for hotel lines write one down and change none | RESTRICTED-FINANCE | Optional | — |
| `description` | text, up to 10,000 characters; whole table |  | FA and SA; PM (a), VC (a) for vendor lines and HT for hotel lines write one down and change none | RESTRICTED-FINANCE | At creation | — |
| `amount` | numeric(14,2), above zero |  | FA and SA; PM (a), VC (a) for vendor lines and HT for hotel lines write one down and change none | RESTRICTED-FINANCE | At creation | Added up as what was spent on the line, and into the final accounts |
| `incurred_at` | date; not ahead of today in India |  | FA and SA; PM (a), VC (a) for vendor lines and HT for hotel lines write one down and change none | RESTRICTED-FINANCE | At creation | — |
| `invoice_id` (FK) | a received invoice of the same wedding; one standing cost each |  | SYS | RESTRICTED-FINANCE | Optional | Written, changed and taken off with that invoice, never alone (D-325) |

### `contracts`

Created at stage: **Approvals** · Default editor: SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts · Default visibility: CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts · Assumptions: A-4 (Q4), P-3 (Q4)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | System | — |
| `project_id` (FK) | references wedding_projects |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | At creation | — |
| `party_type` | one of the listed options | client, vendor, hotel | Set as it is written, never changed | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | At creation | — |
| `hotel_id` (FK) | one of the wedding's hotels; null for any other contract |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | For a hotel contract | — |
| `vendor_name` | string, up to 255 characters; null for any other contract |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | For a vendor contract | — |
| `vendor_assignment_id` (FK) | a vendor of the same wedding the family chose; null for a hotel, and for a vendor named by hand |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | Optional | Signing moves the vendor to contracted, and ending the last signed one back to selected (D-335) |
| `hotel_enquiry_id` (FK) | the wedding's open enquiry with that hotel |  | SYS | INTERNAL | Optional | Its contract_signed step is done once this is signed (D-324) |
| `title` | string, up to 255 characters |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | At creation | — |
| `amount` | numeric(14,2), 0 or more; settled once signed |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | At creation | — |
| `start_date` | date; nullable |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | Optional | — |
| `end_date` | date; not before start_date |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | Optional | — |
| `status` | one of the listed options | draft, sent, signed, active, completed, terminated | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | At creation | signed moves the budget lines it pays for to committed, each approved first, and vendor assignments to contracted; terminated frees them; audited |
| `signed_at` | date; not ahead of today in India |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | Before status signed | — |
| `document_id` (FK) | references see data model; the paper; needed before it is signed |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | Before status signed | Each new paper is the next version of the document |
| `end_reason` | text, up to 10,000 characters; ; why it was ended |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | RESTRICTED-FINANCE | Before status terminated | — |
| `client_visible` | true only when party_type is client |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts | Optional | Sharing audited |
| `internal_notes` | text, up to 10,000 characters |  | SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |

### `invoices`

Created at stage: **Planning onwards** · Default editor: FA; SA; VC (a) and HT write down received invoices of their own side · Default visibility: CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise · Assumptions: A-16 (Q16), GP-17, GP-18, D-325

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | System | — |
| `project_id` (FK) | references wedding_projects |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | At creation | — |
| `direction` | one of the listed options; (GP-17) | issued_to_client, received_from_vendor, received_from_hotel | Set as it is written, never changed | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | At creation | — |
| `payment_milestone_id` (FK) | a milestone of the same wedding with no other standing invoice; null for a received one |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | For an invoice to the client | — |
| `hotel_id` (FK) | one of the wedding's hotels; null for any other |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | For a hotel's invoice | — |
| `vendor_name` | string, up to 255 characters; null for any other |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | For a vendor's invoice | — |
| `vendor_assignment_id` (FK) | a vendor of the same wedding the family chose; null for any other, and for a vendor named by hand (D-335) |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | Optional | — |
| `invoice_number` | from AMPM's accounts software, or the supplier's own; AMPM's are each used once, a supplier's once on a wedding; a cancelled one leaves its number |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | At creation | — |
| `issue_date` | date |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | At creation | — |
| `due_date` | date; not before issue_date |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | At creation | Late is worked out from it, never stored |
| `total_amount` | numeric(14,2), above zero, tax included |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | At creation | — |
| `status` | one of the listed options; (late is worked out, D-325) | draft, issued, partially_paid, paid, cancelled | FA and SA send and cancel; SYS from what is paid | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | At creation | issued tells the client and sets the milestone invoiced; partially_paid and paid follow the money; cancelled lets the milestone go back |
| `sent_at` | timestamp (UTC); when it went to the family; null on a received one |  | SYS | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | System | Written as it goes to the family; null on a received one |
| `document_id` (FK) | references documents; a PDF, or a picture of a received one |  | FA; SA; VC (a) and HT write down received invoices of their own side | CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise | Before it goes to the family | Each new file is the next version of the document |
| `cancel_reason` | text, up to 10,000 characters |  | FA; SA; VC (a) and HT write down received invoices of their own side | RESTRICTED-FINANCE | Before status cancelled | — |
| `internal_notes` | text, up to 10,000 characters |  | FA; SA; VC (a) and HT write down received invoices of their own side | RESTRICTED-FINANCE | Optional | Never serialised to client, guest or demo principals |

### `project_final_accounts`

Created at stage: **Closure** · Default editor: FA; SA; PM (a) prepares · Default visibility: RESTRICTED-FINANCE · Assumptions: A-4 (Q4), P-3 (Q4), D-426 · one row per wedding, made as its account is first prepared; a family reads its own closing statement, never this

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | RESTRICTED-FINANCE | System | — |
| `project_id` (FK) | references wedding_projects; one per wedding |  | FA; SA; PM (a) prepares | RESTRICTED-FINANCE | At creation | — |
| `status` | whoever prepared it does not approve it, unless finance.final_account says so or they are SA | draft, reconciled, approved | PM (a), FA and SA prepare; FA and SA approve and send back | RESTRICTED-FINANCE | At creation | reconciled tells Finance and the Super Admins; approved opens the family's closing statement and is required before the wedding can close (permission-matrix §7) |
| `total_client_billed` | numeric(14,2), 0 or more; as it was prepared; null while it is a draft, as the next four |  | SYS | RESTRICTED-FINANCE | Unless it is a draft | Kept as it is prepared: the client's standing invoices |
| `total_client_paid` | numeric(14,2), 0 or more |  | SYS | RESTRICTED-FINANCE | Unless it is a draft | Kept as it is prepared: what arrived, less what was given back |
| `total_hotel_cost` | numeric(14,2), 0 or more |  | SYS | RESTRICTED-FINANCE | Unless it is a draft | Kept as it is prepared: the cost entries of the lines bought from a hotel |
| `total_vendor_cost` | numeric(14,2), 0 or more |  | SYS | RESTRICTED-FINANCE | Unless it is a draft | Kept as it is prepared: the cost entries of the lines bought from a vendor |
| `total_other_cost` | numeric(14,2), 0 or more; ; the lines on neither side |  | SYS | RESTRICTED-FINANCE | Unless it is a draft | Kept as it is prepared: the cost entries of every other line |
| `reconciled_by` (FK) | references users; who prepared it |  | SYS | RESTRICTED-FINANCE | System | Set as it is prepared |
| `reconciled_at` | timestamp (UTC) |  | SYS | RESTRICTED-FINANCE | System | Set as it is prepared |
| `approved_by` (FK) | references users |  | SYS | RESTRICTED-FINANCE | System | Set as it is approved, emptied as that is taken back |
| `approved_at` | timestamp (UTC) |  | SYS | RESTRICTED-FINANCE | System | Set as it is approved, emptied as that is taken back |
| `returned_by` (FK) | references users; who sent it back; gone once it is prepared again |  | SYS | RESTRICTED-FINANCE | System | Set as it goes back, emptied as it is prepared again |
| `returned_at` | timestamp (UTC) |  | SYS | RESTRICTED-FINANCE | Optional | Set as it goes back, emptied as it is prepared again |
| `return_reason` | string, up to 300 characters |  | FA; SA; PM (a) prepares | RESTRICTED-NOTES | Before it goes back to draft | — |
| `version` | integer, 0 or more |  | FA; SA; PM (a) prepares | RESTRICTED-FINANCE | Optional | — |

---

## 9. Module H — Vendors, artists and production

### `vendor_categories`

Created at stage: **Configuration** · Default editor: SA; VC · Default visibility: CLIENT

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `category_key` (unique) | lowercase snake_case; unique; decor, photography, videography, sound_light, artists, catering, tents_props, sfx, transport, other |  | SYS | CLIENT | At creation | Made from the name when it is added; never changes |
| `name` | string, up to 255 characters |  | SA; VC | CLIENT | At creation | — |
| `sort_order` | integer, 0 or more; unique within its parent; where it stands in the lists |  | SA; VC | CLIENT | Optional | — |
| `is_active` | true or false |  | SA; VC | CLIENT | Optional | A retired one keeps its vendors and is offered to no other |

### `vendors`

Created at stage: **Vendor onboarding** · Default editor: VC; SA · Default visibility: CLIENT · Assumptions: A-22 (Q22), P-11 (Q22), P-3 contact tier

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `name` | the only one of its name in its city, whatever the capitals |  | VC; SA | CLIENT | At creation | — |
| `primary_category_id` (FK) | references vendor_categories |  | VC; SA | CLIENT | At creation | — |
| `description_client` | text, up to 10,000 characters |  | VC; SA | CLIENT | Before the vendor is presented to a client | — |
| `contact_name` | string, up to 255 characters |  | VC; SA | RESTRICTED-CONTACT | Optional | — |
| `phone` | E.164 format, default +91 |  | VC; SA | RESTRICTED-CONTACT | Optional | — |
| `email` | valid email address, stored lowercase |  | VC; SA | RESTRICTED-CONTACT | Optional | — |
| `website` | valid URL |  | VC; SA | CLIENT | Optional | — |
| `instagram_handle` | handle without the at sign |  | VC; SA | CLIENT | Optional | — |
| `base_city` | string, up to 255 characters |  | VC; SA | CLIENT | Optional | — |
| `service_area` | string, up to 255 characters |  | VC; SA | CLIENT | Optional | — |
| `status` | one of the listed options | prospective, active, preferred, inactive, blacklisted | VC; SA | INTERNAL | At creation | blacklisted and inactive vendors cannot be assigned |
| `internal_rating` | integer 1 to 5 |  | VC; SA | RESTRICTED-NOTES | Optional | — |
| `internal_notes` | text, up to 10,000 characters |  | VC; SA | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |
| `gstin` | 15-character GSTIN format |  | VC; SA | INTERNAL | Optional | — |
| `bank_details_document_id` (FK) | references documents; a PDF or a picture |  | FA | RESTRICTED-BANK | Optional | Each new paper is the next version of the document |
| `onboarded_at` | timestamp (UTC) |  | SYS | INTERNAL | Optional | Set the first time the vendor turns active or preferred |
| `is_demo` | true or false; fixed at creation |  | SYS | INTERNAL | Optional | The invented vendors of the demo's sample wedding; on no list of AMPM's (D-333) |

### `vendor_category_links`

Created at stage: **Vendor onboarding** · Default editor: VC; SA · Default visibility: CLIENT · unique pair

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `vendor_id` (FK) | references vendors |  | VC; SA | CLIENT | At creation | — |
| `category_id` (FK) | references vendor_categories |  | VC; SA | CLIENT | At creation | — |

### `vendor_availability`

Created at stage: **Vendor onboarding / planning** · Default editor: VC; SA · Default visibility: INTERNAL · Assumptions: GP-21

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `vendor_id` (FK) | references vendors |  | VC; SA | INTERNAL | At creation | — |
| `date_from` | date |  | VC; SA | INTERNAL | At creation | — |
| `date_to` | on or after date_from; not over yet when it is written down |  | VC; SA | INTERNAL | At creation | — |
| `status` | one of the listed options; (GP-21) | available, tentative, booked, unavailable | VC; SA | INTERNAL | At creation | booked windows warn when the vendor is assigned to an overlapping function |
| `verified_at` | timestamp (UTC) |  | SYS | INTERNAL | Optional | When the days or the answer were last heard or said to be still so; old after vendors.availability.maxAgeDays (D-328) |
| `verified_by` (FK) | references users |  | SYS | INTERNAL | System | Whoever wrote it down or said it is still so |
| `source` | string, up to 255 characters |  | VC; SA | INTERNAL | Optional | — |
| `note` | text, up to 10,000 characters |  | VC; SA | INTERNAL | Optional | — |

### `vendor_assignments`

Created at stage: **Planning (presenting options)** · Default editor: VC; PM (a); SA; client decision by CO, CA · Default visibility: CLIENT once presented_at is set · Assumptions: A-4 (Q4), SPEC §5 vendor decision

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT once presented_at is set | System | — |
| `project_id` (FK) | references wedding_projects |  | VC; PM (a); SA; client decision by CO, CA | CLIENT once presented_at is set | At creation | — |
| `function_id` (FK) | references functions; nullable |  | VC; PM (a); SA; client decision by CO, CA | CLIENT once presented_at is set | Optional | — |
| `vendor_id` (FK) | references vendors |  | VC; PM (a); SA; client decision by CO, CA | CLIENT once presented_at is set | At creation | — |
| `category_id` (FK) | references vendor_categories |  | VC; PM (a); SA; client decision by CO, CA | CLIENT once presented_at is set | At creation | — |
| `scope_text` | text, up to 10,000 characters |  | VC; PM (a); SA; client decision by CO, CA | CLIENT | Before presented | — |
| `status` | one of the listed options | option, shortlisted, selected, contracted, delivering, completed, cancelled, declined | VC; PM (a); SA; client decision by CO, CA | CLIENT once presented_at is set | At creation | Per §7; selected links the vendor to the project; completed needs every deliverable accepted |
| `client_decision` | one of the listed options; (SPEC section 5) | none, interested, shortlisted, selected, declined | CO, CA; VC, PM (a) or SA recording the decision, a yes by PM (a) or SA alone | CLIENT once presented_at is set | At creation | selected moves status to selected; declined closes the option |
| `client_decision_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT once presented_at is set | System | — |
| `client_decision_by` (FK) | references users; whose answer it is |  | SYS (acting user) | CLIENT once presented_at is set | System | — |
| `client_decision_comment` | Up to 2,000 characters: their words, or how the answer came |  | VC; PM (a); SA; client decision by CO, CA | CLIENT | Optional | — |
| `client_decision_recorded_by` (FK) | references users; who at AMPM wrote it down; null when they answered themselves (P-9) |  | SYS | INTERNAL | System | — |
| `client_decision_evidence_document_id` (FK) | A recorded decision has a comment or this (P-9) |  | VC; PM (a); SA; client decision by CO, CA | INTERNAL | Optional | — |
| `presented_at` | timestamp (UTC); sees the option from here |  | SYS when the option is shared | CLIENT | System | Makes the option client-visible |
| `presented_by` (FK) | references users |  | SYS | INTERNAL | System | — |
| `cancel_reason` | Up to 1,000 characters |  | VC; PM (a); SA | INTERNAL | When cancelled | — |
| `is_pick` | One at most for the same work |  | VC; PM (a); SA | CLIENT | Optional | Marking one takes the mark off the other |
| `reminded_at` | Only once presented |  | SYS | INTERNAL | System | Set on every option still to choose when the family is reminded; once a day at most (D-333) |
| `completion_confirmed_at` | Everything the vendor was to bring is accepted, and a contract is signed |  | PM (a) | INTERNAL | System | Closure checklist vendor completion item (D-335) |
| `completion_confirmed_by` (FK) | references users; INTERNAL |  | SYS | INTERNAL | System | — |
| `share_contact` | Only for a vendor the family chose, with a phone or an email |  | VC; SA | INTERNAL | Optional | The family reads the vendor's contact on its page of that vendor; ends when the vendor comes off the wedding (D-335) |
| `internal_notes` | text, up to 10,000 characters |  | VC; PM (a); SA; client decision by CO, CA | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |

### `vendor_quotes`

Created at stage: **Planning** · Default editor: VC; SA · Default visibility: INTERNAL · Whole table: **RESTRICTED-FINANCE** · Assumptions: A-4 (Q4), P-3 (Q4) · The latest of an option counts; one behind a price the family was shown never changes

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | RESTRICTED-FINANCE | System | — |
| `project_id` (FK) | references wedding_projects |  | VC; SA | RESTRICTED-FINANCE | At creation | — |
| `vendor_assignment_id` (FK) | references vendor_assignments; of the same wedding; the vendor is that option's |  | VC; SA | RESTRICTED-FINANCE | At creation | — |
| `version_number` | integer, 1 or more; increments by 1 within its parent; immutable once shared; from 1 for each option |  | VC; SA | RESTRICTED-FINANCE | At creation | A new version supersedes earlier approvals (SPEC §12) |
| `amount` | 0 or more |  | VC; SA | RESTRICTED-FINANCE | At creation | — |
| `received_on` | Not a day to come |  | VC; SA | RESTRICTED-FINANCE | At creation | — |
| `valid_until` | On or after received_on |  | VC; SA | RESTRICTED-FINANCE | Optional | Past it, the quote says it is no longer good |
| `document_id` (FK) | references see data model; what the vendor sent |  | VC; SA | RESTRICTED-FINANCE | Optional | — |
| `internal_notes` | text, up to 10,000 characters |  | VC; SA | RESTRICTED-FINANCE | Optional | Never serialised to client, guest or demo principals |

### `vendor_proposals`

Created at stage: **Planning** · Default editor: VC; PM (a); SA · Default visibility: CLIENT when shared · Assumptions: A-4 (Q4), P-3 (Q4) · Changed only while a draft

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when shared | System | — |
| `project_id` (FK) | references wedding_projects |  | VC; PM (a); SA | CLIENT when shared | At creation | — |
| `vendor_assignment_id` (FK) | references vendor_assignments |  | VC; PM (a); SA | CLIENT when shared | At creation | — |
| `version_number` | integer, 1 or more; increments by 1 within its parent; immutable once shared; from 1 for each option |  | VC; PM (a); SA | CLIENT when shared | At creation | A new version supersedes earlier approvals (SPEC §12) |
| `title` | string, up to 255 characters |  | VC; PM (a); SA | CLIENT | At creation | — |
| `description` | text, up to 10,000 characters |  | VC; PM (a); SA | CLIENT | Optional | — |
| `inclusions` | At most 30, up to 300 characters each |  | VC; PM (a); SA | CLIENT | Optional | — |
| `client_amount` | 0 or more |  | VC; PM (a); SA | CLIENT | At creation | The budget line's approved amount with the family's yes |
| `internal_cost` | 0 or more |  | VC; SA | RESTRICTED-FINANCE | Optional | The budget line's cost with the family's yes; the margin |
| `quote_id` (FK) | A quote of the same option |  | VC; SA | RESTRICTED-FINANCE | Optional | — |
| `valid_until` | Not over when it is shared; no answer is asked for after it |  | VC; PM (a); SA | CLIENT | Optional | — |
| `status` | one of the listed options | draft, shared, revision_requested, accepted, declined, superseded, withdrawn | SYS | CLIENT when shared | At creation | shared asks the family; accepted locks the version, chooses the vendor and approves the budget line; superseded by a newer version, or by another vendor's price for the same line |
| `document_id` (FK) | references see data model; optional |  | VC; PM (a); SA | CLIENT | Optional | — |
| `budget_line_id` (FK) | A line of the same wedding that no other vendor was agreed for; a new one is planned for it |  | VC; PM (a); SA | INTERNAL | When shared | — |
| `shared_at` | timestamp (UTC) |  | SYS | CLIENT when shared | System | — |
| `shared_by` (FK) | references users |  | SYS | INTERNAL | System | — |
| `approval_id` (FK) | references approvals; unique; the question it is to the family |  | SYS | CLIENT when shared | Optional | — |
| `decided_at` | timestamp (UTC) |  | SYS | CLIENT when shared | System | — |
| `decided_by` (FK) | references users; whose answer it was |  | SYS | CLIENT when shared | System | — |

### `vendor_deliverables`

Created at stage: **Approvals** · Default editor: VC; PM (a); SA; HL (a) marks delivered · Default visibility: INTERNAL · Only for a vendor the family chose; at most 100 on one

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | VC; PM (a); SA; HL (a) marks delivered | INTERNAL | Optional | — |
| `vendor_assignment_id` (FK) | references vendor_assignments; of the same wedding |  | VC; PM (a); SA; HL (a) marks delivered | INTERNAL | At creation | — |
| `function_id` (FK) | references functions; nullable, of the same wedding |  | VC; PM (a); SA; HL (a) marks delivered | INTERNAL | Optional | — |
| `title` | string, up to 255 characters |  | VC; PM (a); SA; HL (a) marks delivered | INTERNAL | At creation | — |
| `due_date` | date; may be a day that has gone |  | VC; PM (a); SA; HL (a) marks delivered | INTERNAL | Optional | Late is worked out from it, never stored |
| `due_time` | Only with a day; India's time |  | VC; PM (a); SA; HL (a) marks delivered | INTERNAL | Optional | — |
| `status` | one of the listed options | pending, in_progress, delivered, accepted, rejected | VC; PM (a); SA; HL (a) marks delivered | INTERNAL | At creation | Per §7; accepted and sent back by PM (a) alone; the first under way moves a contracted vendor to delivering (D-335) |
| `notes` | text, up to 10,000 characters |  | VC; PM (a); SA; HL (a) marks delivered | INTERNAL | Optional | — |
| `delivered_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `delivered_by` (FK) | references users; who saw it come |  | SYS | INTERNAL | System | — |
| `accepted_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `accepted_by` (FK) | references users |  | SYS | INTERNAL | System | — |
| `to_put_right` | Up to 2,000 characters |  | PM (a) | INTERNAL | When sent back | — |

### `artist_bookings`

Created at stage: **Pre-production** · Default editor: VC; PM (a); SA · Default visibility: INTERNAL · Assumptions: A-4 (Q4) for the fee, D-405

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | VC; PM (a); SA | INTERNAL | Optional | — |
| `function_id` (FK) | references functions; of the same wedding |  | VC; PM (a); SA | INTERNAL | At creation | — |
| `vendor_assignment_id` (FK) | a vendor of the same wedding the family has chosen |  | VC; PM (a); SA | INTERNAL | Optional | — |
| `performance` | string, up to 160 characters |  | VC; PM (a); SA | INTERNAL | At creation | — |
| `artist_name` | string, up to 160 characters |  | VC; PM (a); SA | INTERNAL | When held, confirmed or performed, unless a vendor is named | — |
| `starts_at` | timestamp (UTC); nullable |  | VC; PM (a); SA | INTERNAL | Optional | — |
| `ends_at` | timestamp (UTC); after starts_at |  | VC; PM (a); SA | INTERNAL | Optional | — |
| `status` | one of the listed options | enquiry, held, confirmed, performed, cancelled | VC; PM (a); SA | INTERNAL | At creation | Per §7 |
| `hospitality` | text, up to 10,000 characters; nullable |  | VC; PM (a); SA | INTERNAL | Optional | — |
| `travel` | text, up to 10,000 characters; nullable |  | VC; PM (a); SA | INTERNAL | Optional | — |
| `fee_internal` | 0 to 100 crore rupees; routes of its own |  | VC; SA | RESTRICTED-FINANCE | Optional | — |
| `version` | integer, 0 or more |  | SYS | INTERNAL | Optional | Goes up by one with each change |

### `production_items`

Created at stage: **Pre-production** · Default editor: VC; HL (a); PM (a); SA · Default visibility: INTERNAL · Assumptions: D-405

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | VC; HL (a); PM (a); SA | INTERNAL | Optional | — |
| `function_id` (FK) | references functions; of the same wedding |  | VC; HL (a); PM (a); SA | INTERNAL | At creation | — |
| `vendor_assignment_id` (FK) | a vendor of the same wedding the family has chosen |  | VC; HL (a); PM (a); SA | INTERNAL | Optional | — |
| `category` | one of the listed options | sound, lighting, stage, led, tent, props, sfx, power, other | VC; HL (a); PM (a); SA | INTERNAL | At creation | — |
| `description` | string, up to 160 characters |  | VC; HL (a); PM (a); SA | INTERNAL | At creation | — |
| `quantity` | integer, 1 to 9,999 |  | VC; HL (a); PM (a); SA | INTERNAL | At creation | — |
| `status` | one of the listed options | planned, ordered, delivered, installed, tested, struck | VC; HL (a); PM (a); SA | INTERNAL | At creation | Per §7; once everything linked to a check is tested, the check is done |
| `owner_user_id` (FK) | on the wedding's team, with a role that reads production items |  | VC; HL (a); PM (a); SA | INTERNAL | Optional | — |
| `checklist_item_id` (FK) | a check of the same function |  | VC; HL (a); PM (a); SA | INTERNAL | Optional | — |
| `ready_by` | timestamp (UTC); nullable |  | VC; HL (a); PM (a); SA | INTERNAL | Optional | — |
| `notes` | text, up to 10,000 characters; nullable |  | VC; HL (a); PM (a); SA | INTERNAL | Optional | — |
| `version` | integer, 0 or more |  | SYS | INTERNAL | Optional | Goes up by one with each change |

---

## 10. Module I — Creative, approvals and client requests

### `design_items`

Created at stage: **Planning** · Default editor: CD (a); PM (a); SA · Default visibility: CLIENT when client_visible

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when client_visible | System | — |
| `project_id` (FK) | references wedding_projects |  | CD (a); PM (a); SA | CLIENT when client_visible | At creation | — |
| `function_id` (FK) | references functions; nullable |  | CD (a); PM (a); SA | CLIENT when client_visible | Optional | — |
| `category` | one of the listed options | concept, moodboard, render, invitation, save_the_date, stationery, signage, other | CD (a); PM (a); SA | CLIENT when client_visible | At creation | — |
| `title` | string, up to 255 characters |  | CD (a); PM (a); SA | CLIENT | At creation | — |
| `brief_text` | text, up to 10,000 characters; design brief |  | CD (a); PM (a); SA | INTERNAL | Optional | — |
| `status` | one of the listed options | briefing, in_progress, review, approved, archived | System; CD (a), PM (a) and SA put it away and bring it back | CLIENT when client_visible | At creation | Worked out from its versions (D-336) |
| `owner_user_id` (FK) | references users |  | PM (a); CD (a) | CLIENT when client_visible | At creation | — |
| `client_visible` | true or false |  | SYS | CLIENT when client_visible | Optional | True while the family may see a version of it and it is not put away (D-336) |

### `design_versions`

Created at stage: **Planning** · Default editor: CD (a); PM (a); SA · Default visibility: CLIENT when shared · Assumptions: SPEC §12 version lock

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when shared | System | — |
| `design_item_id` (FK) | references design_items |  | CD (a); PM (a); SA | CLIENT when shared | At creation | — |
| `version_number` | integer, 1 or more; increments by 1 within its parent; immutable once shared |  | CD (a); PM (a); SA | CLIENT when shared | At creation | A new version supersedes earlier approvals (SPEC §12) |
| `summary` | text, up to 10,000 characters |  | CD (a); PM (a); SA | CLIENT | Optional | — |
| `status` | one of the listed options; (withdrawn added by D-336) | draft, shared, revision_requested, approved, rejected, superseded, withdrawn | CD (a); PM (a); SA | CLIENT when shared | At creation | shared asks the approvers; immutable once shared; superseded by the next version, an approved one only once a newer one is approved; withdrawn when AMPM takes it back (D-336) |
| `shared_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `shared_by` (FK) | set exactly with shared_at |  | SYS | INTERNAL | System | — |
| `approval_id` (FK) | one approval for each version |  | SYS | INTERNAL | Optional | — |
| `decided_at` | timestamp (UTC) |  | SYS | CLIENT when shared | System | Set with the family's answer |
| `decided_by` (FK) | references users; whose answer settled it, whoever wrote it down |  | SYS | INTERNAL | System | Whose answer settled it, whoever wrote it down |

### `comments`

Created at stage: **Any** · Default editor: Author; SA may delete · Default visibility: CLIENT unless is_internal

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT unless is_internal | System | — |
| `entity_type` | one of the listed options | design_version, vendor_proposal, menu_version, client_request, task, incident, hotel_enquiry, hotel_proposal, vendor_assignment | Author; SA may delete | CLIENT unless is_internal | At creation | — |
| `entity_id` | must exist and be reachable by the author |  | Author; SA may delete | CLIENT unless is_internal | At creation | — |
| `author_user_id` (FK) | references users |  | SYS (acting user) | CLIENT unless is_internal | At creation | — |
| `body` | text, up to 10,000 characters |  | Author; SA may delete | CLIENT unless is_internal | At creation | — |
| `is_internal` | true or false; true is never client-visible |  | Author at creation; cannot be changed later | CLIENT unless is_internal | Optional | Internal comments never reach client serialisers |
| `parent_comment_id` (FK) | references comments on the same entity |  | Author; SA may delete | CLIENT unless is_internal | Optional | — |
| `annotation_json` | pictureId, a picture of the version the comment is on; x and y between 0 and 1 of it; never on an answer to a comment (D-337) |  | Author at creation; cannot be changed later | CLIENT unless is_internal | Optional | — |

### `client_requests`

Created at stage: **Any (client)** · Default editor: Either CR creates; assigned staff respond; PM (a) and SA decide · Default visibility: CLIENT · Assumptions: A-20 (Q20), A-21 (Q21)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | Either CR creates; assigned staff respond; PM (a) and SA decide | CLIENT | At creation | — |
| `number` | integer, 0 or more; its place among the wedding's requests, from 1 (D-320) |  | SYS | CLIENT | At creation | The next one of the wedding, given when it is sent |
| `request_type` | support only once the wedding is over or called off | question, change_request, support | Either CR creates; assigned staff respond; PM (a) and SA decide | CLIENT | At creation | — |
| `topic` | nothing when function_id is set |  | Requester; whoever has it, PM (a) and SA may put it right while it is open | CLIENT | Optional | hotel opens it to the Hotel team |
| `function_id` (FK) | a function of the same wedding |  | Requester; as topic | CLIENT | Optional | — |
| `title` | string, up to 255 characters |  | SYS; whoever has it, PM (a) and SA may put it right while it is open | CLIENT | At creation | Made from the description: its first sentence, cut at a word at 90 characters |
| `description` | text, 1 to 5,000 characters; never changed afterwards |  | Requester; PM (a) and SA write one down for them | CLIENT | At creation | The message itself, when it comes from the chat |
| `requested_by_user_id` (FK) | one of the wedding's family |  | SYS | CLIENT | At creation | The sender, when it comes from the chat |
| `written_by` (FK) | references users; nullable; who at AMPM wrote it down for the family (D-321) |  | SYS | INTERNAL | System | Set when AMPM writes one down after a call or from the chat; the family reads only that AMPM did |
| `assigned_user_id` (FK) | somebody who may answer this request |  | Staff who may answer it, by taking it; whoever has it, PM (a) and SA by giving it | CLIENT | Before status under_review | Set with the taking |
| `status` | one of the listed options; (closed added by Q21) | submitted, under_review, clarification_requested, answered, accepted, rejected, implemented, closed, withdrawn | Either CR creates; assigned staff respond; PM (a) and SA decide | CLIENT | At creation | Per §7; submitted notifies the project lead; the family is told of every step AMPM takes; a family that writes back returns it to under_review |
| `status_since` | timestamp (UTC); when it came to stand where it does |  | SYS | CLIENT | Optional | Set with every change of status |
| `outcome` | string, up to 255 characters; nullable enum answered / accepted / rejected; kept once it is done or closed |  | SYS | CLIENT | Optional | Set when it is answered, accepted or rejected, with a line of the thread; cleared when it goes back to review; kept when it is done or closed |
| `responded_by` (FK) | references users; set exactly with outcome |  | SYS | CLIENT | System | Set and cleared with outcome |
| `responded_at` | timestamp (UTC); set exactly with outcome |  | SYS | CLIENT | System | Set and cleared with outcome |
| `budget_line_id` (FK) | a line of the same wedding; only on a change request |  | Whoever has it, PM (a) and SA, if they also work on the budget | INTERNAL | Optional | Set and cleared with cost_amount, until it is answered (D-327) |
| `cost_amount` | numeric(14,2), not zero; below zero is less |  | As budget_line_id | INTERNAL | Optional | A yes beyond the limits is a large change; beyond seniorPercent only SA says it (D-327) |

### `approvals`

Created at stage: **Approvals** · Default editor: Requester per permission-matrix §5.9; SYS supersedes · Default visibility: CLIENT · Assumptions: A-5 (Q5), AM-7, SPEC §12 version lock

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | Requester per permission-matrix §5.9; SYS supersedes | CLIENT | At creation | — |
| `record_type` | one of the listed options | vendor_proposal, hotel_proposal, design_version, menu_version, invitation_version, budget_line, contract, client_request | Requester per permission-matrix §5.9; SYS supersedes | CLIENT | At creation | — |
| `record_id` | UUID |  | Requester per permission-matrix §5.9; SYS supersedes | CLIENT | At creation | — |
| `version_number` | integer; must equal the record's version at submission |  | Requester per permission-matrix §5.9; SYS supersedes | CLIENT | At creation | Locks that exact version |
| `requested_by_user_id` (FK) | references users |  | SYS (acting user) | CLIENT | At creation | — |
| `requested_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `answer_by` | today or later; for a hotel proposal, not after its valid_until |  | Requester; PM (a); SA | CLIENT | At creation | Defaults from configuration approvals.policy; a reminder goes before it; nothing closes when it passes |
| `reminded_at` | timestamp (UTC); nullable; when they were last reminded, by the daily job or by the team (D-318); cleared when answer_by moves |  | SYS | CLIENT | System | Set by the reminder job, or when the team reminds them (at most once a day, D-318); cleared when answer_by moves |
| `required_decisions` | integer, 1 or more; default 1; configurable per record_type |  | Requester per permission-matrix §5.9; SYS supersedes | CLIENT | At creation | Approval completes when approved decisions reach it |
| `status` | one of the listed options | draft, submitted, revision_requested, approved, rejected, superseded | Requester per permission-matrix §5.9; SYS supersedes | CLIENT | At creation | approved at the required count; one rejection or revision request moves it at once; superseded when a new version is created; requester notified |
| `decided_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |
| `superseded_by_approval_id` (FK) | references approvals |  | SYS | CLIENT | Optional | — |

### `approval_decisions`

Created at stage: **Approvals** · Default editor: CO, CA with can_approve; PM (a) and SA on behalf with a note or a document · Default visibility: CLIENT · Assumptions: P-9 (Q5)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `approval_id` (FK) | references approvals |  | CO, CA with can_approve; PM (a) and SA on behalf with a note or a document | CLIENT | At creation | — |
| `approver_user_id` (FK) | references users |  | CO, CA with can_approve; PM (a) and SA on behalf with a note or a document | CLIENT | At creation | — |
| `decision` | one of the listed options | approved, revision_requested, rejected | CO, CA with can_approve; PM (a) and SA on behalf with a note or a document | CLIENT | At creation | — |
| `comment` | text, up to 10,000 characters |  | CO, CA with can_approve; PM (a) and SA on behalf with a note or a document | CLIENT | When decision is revision_requested or rejected; when recorded on behalf with no document | — |
| `decided_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | At creation | — |
| `recorded_on_behalf_by` (FK) | references users; staff user when the decision was given offline |  | SYS (acting staff user) | CLIENT | System | Audit shows the decision was recorded by staff |
| `evidence_document_id` (FK) | A document kept with this approval |  | CO, CA with can_approve; PM (a) and SA on behalf with a note or a document | CLIENT | When recorded on behalf with no comment (Q5: a note or a document) | — |

---

## 11. Module J — Invitations, guests and RSVP

### `invitations`

Created at stage: **Planning** · Default editor: CD (a); PM (a); RG (a); SA · Default visibility: CLIENT · Assumptions: AM-12

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | CD (a); PM (a); RG (a); SA | CLIENT | At creation | — |
| `invitation_type` | one of the listed options | save_the_date, invitation, reminder, update | CD (a); PM (a); RG (a); SA | CLIENT | At creation | — |
| `title` | string, up to 255 characters |  | CD (a); PM (a); RG (a); SA | CLIENT | At creation | — |
| `design_item_id` (FK) | A design of the same wedding (D-338) |  | CD (a); PM (a); RG (a); SA | CLIENT | Optional | — |
| `channels` | At least one of whatsapp, email, sms, print |  | CD (a); PM (a); RG (a); SA | CLIENT | At creation | — |
| `status` | one of the listed options; (review added by D-338); scheduled / sending / sent with the sending, Phase 3 | draft, review, approved, closed | System; CD (a), PM (a) and SA put it away and bring it back | CLIENT | At creation | Worked out from its versions; approved sends nothing (AC-09.7, D-338); sending creates recipients and tokens (Phase 3) |
| `client_visible` | true or false; written with the status, never by hand |  | SYS | CLIENT | Optional | True while the family may see a version of it and it is not put away (D-338) |
| `scheduled_at` | timestamp (UTC); Phase 3 |  | RG (a) | CLIENT | Optional | Send job at the scheduled time (Phase 3) |
| `sent_at` | timestamp (UTC); Phase 3 |  | SYS (when the action happens) | CLIENT | System | — |

### `invitation_versions`

Created at stage: **Planning** · Default editor: CD (a); PM (a); RG (a), the words of a draft; SA · Default visibility: CLIENT when shared

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when shared | System | — |
| `invitation_id` (FK) | references invitations |  | CD (a); PM (a); RG (a), the words of a draft; SA | CLIENT when shared | At creation | — |
| `version_number` | integer, 1 or more; increments by 1 within its parent; immutable once shared |  | CD (a); PM (a); RG (a), the words of a draft; SA | CLIENT when shared | At creation | A new version supersedes earlier approvals (SPEC §12) |
| `summary` | text, up to 10,000 characters; a line about it, which the guests don't read |  | CD (a); PM (a); RG (a), the words of a draft; SA | CLIENT when shared | Optional | — |
| `message_text` | Never together with the words for a side (D-338) |  | CD (a); PM (a); RG (a), the words of a draft; SA | CLIENT | Before it is shared, unless each side has its own words | — |
| `message_text_bride` | Together with the groom's side's |  | CD (a); PM (a); RG (a), the words of a draft; SA | CLIENT | Before it is shared, when each side has its own words | — |
| `message_text_groom` | Together with the bride's side's |  | CD (a); PM (a); RG (a), the words of a draft; SA | CLIENT | Before it is shared, when each side has its own words | — |
| `status` | one of the listed options; (as design_versions, D-338) | draft, shared, revision_requested, approved, rejected, superseded, withdrawn | SYS | CLIENT when shared | At creation | shared asks the approvers; immutable once shared; superseded by the next version, an approved one only once a newer one is approved; withdrawn when AMPM takes it back (D-338) |
| `shared_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `shared_by` (FK) | set exactly with shared_at |  | SYS | INTERNAL | System | — |
| `approval_id` (FK) | one approval for each version |  | SYS | INTERNAL | Optional | — |
| `decided_at` | timestamp (UTC) |  | SYS | CLIENT when shared | System | Set with the family's answer |
| `decided_by` (FK) | references users; whose answer settled it, whoever wrote it down |  | SYS | INTERNAL | System | Whose answer settled it, whoever wrote it down |

### `invitation_batches`

Created at stage: **Guest operations** · Default editor: RG (a); SA · Default visibility: INTERNAL · Assumptions: A-7 (Q7), A-11 (Q11) · one sending of a version the family agreed to (D-372)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | RG (a); SA | INTERNAL | At creation | — |
| `invitation_id` (FK) | references invitations |  | RG (a); SA | INTERNAL | At creation | — |
| `invitation_version_id` (FK) | references invitation_versions; the version the family agreed to |  | SYS | INTERNAL | At creation | The version the family agreed to, when it is sent |
| `channel` | one the invitation may go out by; one it cannot reach a household by gives way to another | email, whatsapp | RG (a); SA | INTERNAL | At creation | — |
| `side` | string, up to 255 characters; nullable, one side's households alone |  | RG (a); SA | INTERNAL | Optional | — |
| `language` | string, up to 255 characters; nullable, those AMPM writes to in it |  | RG (a); SA | INTERNAL | Optional | — |
| `unanswered_only` | boolean; those with something left to answer |  | RG (a); SA | INTERNAL | Optional | — |
| `others_read` | string, up to 255 characters; nullable, enum bride / groom, whose words a household of both sides reads |  | RG (a); SA | INTERNAL | When each side has its own words and a household is of both sides or of neither | — |
| `send_at` | Between 09:00 and 21:00 in India, not past, not after the wedding; at once unless said |  | SYS (when the action happens) | INTERNAL | At creation | What is asked for at night goes at nine in the morning |
| `asked_by` (FK) | references users; nullable, AMPM's own schedule has nobody |  | SYS | INTERNAL | System | Nobody for AMPM's own schedule |
| `cancelled_at` | timestamp (UTC) |  | SYS | INTERNAL | System | Set when it is called off, with who did |
| `cancelled_by` | UUID |  | SYS | INTERNAL | Optional | — |

### `invitation_recipients`

Created at stage: **Guest operations** · Default editor: SYS; RG (a) and SA for one sent by hand · Default visibility: INTERNAL · Assumptions: A-7 (Q7), A-11 (Q11) · one message for each household of a batch; no words and no address are kept (D-372)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | SYS; RG (a) and SA for one sent by hand | INTERNAL | At creation | — |
| `batch_id` (FK) | references see data model |  | SYS; RG (a) and SA for one sent by hand | INTERNAL | At creation | — |
| `family_group_id` (FK) | references family_groups |  | SYS; RG (a) and SA for one sent by hand | INTERNAL | At creation | — |
| `guest_id` (FK) | references guests; nullable, the addressee within the group, once its time came |  | SYS | INTERNAL | Optional | The main contact, or the first adult who can be reached, when its time comes |
| `channel` | one of the listed options; how it went | email, whatsapp | SYS | INTERNAL | At creation | How it really goes |
| `status` | one of the listed options | waiting, sending, by_hand, sent, delivered, failed, cancelled | SYS; RG (a), SA by hand | INTERNAL | At creation | The mail server or the provider moves it on, and the team one sent by hand |
| `reason` | set exactly then |  | SYS | INTERNAL | When it failed or was called off | — |
| `rsvp_token_id` (FK) | references rsvp_tokens; nullable, the household's link that went with it |  | SYS | INTERNAL | Optional | The household's link, made when the message goes; none for a save the date |
| `handed_at` | timestamp (UTC); to the mail server's queue, or to the team |  | SYS | INTERNAL | System | — |
| `sent_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `sent_by` (FK) | references users; nullable, who sent it by hand |  | SYS | INTERNAL | System | Who sent it by hand |
| `delivered_at` | timestamp (UTC) |  | SYS | INTERNAL | System | From the provider's report |

### `family_groups`

Created at stage: **Guest operations** · Default editor: RG (a); PM (a); HL (a) to correct; SA; import · Default visibility: INTERNAL · Assumptions: A-7 (Q7), GP-13

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | RG (a); PM (a); HL (a) to correct; SA; import | INTERNAL | At creation | — |
| `name` | string, up to 255 characters; e.g. Mehta family, Mumbai |  | RG (a); PM (a); HL (a) to correct; SA; import | INTERNAL | At creation | — |
| `side` | one of the listed options | bride, groom, both, other | RG (a); PM (a); HL (a) to correct; SA; import | INTERNAL | At creation | — |
| `tier` | one of configuration guests.tiers when it is chosen; kept when AMPM drops that group |  | RG (a); PM (a); HL (a) to correct; SA; import | INTERNAL | Optional | — |
| `language` | en or hi; default en | en, hi | RG (a); PM (a); HL (a) to correct; SA; import | INTERNAL | At creation | What AMPM writes to the household in |
| `invited_by_contact_id` (FK) | a contact of the wedding's own client |  | RG (a); PM (a); HL (a) to correct; SA; import | INTERNAL | Optional | — |
| `max_additional_guests` | integer, 0 to 20; default 0 |  | RG (a); PM (a); SA | INTERNAL | Optional | Caps self-added members through the RSVP portal |
| `whatsapp_opt_in_at` | timestamp (UTC); nullable, when it said yes to WhatsApp (U-10) |  | SYS (when the action happens) | INTERNAL | Before a provider writes to it on WhatsApp | Set when the household says yes with its reply, or the RSVP team writes a yes down; cleared when it says no (U-10, D-373) |
| `source` | one of the listed options | client_list, ampm_entry, self_added, import | SYS | INTERNAL | At creation | — |
| `internal_notes` | up to 10,000 characters |  | RG (a); SA | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |
| `erased_at` | the database refuses one that still says who they were |  | SYS when SA erases the last guest held of it | INTERNAL | System | The name reads Erased, and tier, notes and who asked for them are emptied (AC-27.2, D-394) |

### `guests`

Created at stage: **Guest operations** · Default editor: RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import · Default visibility: INTERNAL · Assumptions: A-7 (Q7), A-17 (Q17), GP-24, GP-25

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | At creation | — |
| `family_group_id` (FK) | references family_groups |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | At creation | — |
| `salutation` | string, up to 255 characters |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | — |
| `first_name` | string, up to 255 characters |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | At creation | — |
| `last_name` | string, up to 255 characters |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | — |
| `relation_to_couple` | string, up to 255 characters |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | — |
| `age_band` | one of the listed options | adult, child, infant | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | At creation | Child and infant counts for menus and rooming |
| `age` | 1 to 17, and only when age_band is child |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | Cleared when the guest is no longer a child |
| `email` | valid email address |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | At least one way to reach the main contact, before anything is sent | — |
| `phone` | E.164 format, default +91 |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | At least one way to reach the main contact, before anything is sent | — |
| `whatsapp_number` | E.164 format, default +91 |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | — |
| `city` | string, up to 255 characters |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | — |
| `country` | string, up to 255 characters |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | — |
| `is_group_primary` | exactly one per household; passed on, never only taken away |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | — |
| `dietary_preference` | one of the listed options; (GP-24) | veg, non_veg, jain, vegan, eggetarian, other | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | Counted into the numbers of each function the guest comes to (D-359, D-378) |
| `allergies_text` | up to 2,000 characters from the team; a guest adds up to 500 |  | RG (a); GU for the own row | SENSITIVE-GUEST | Optional | Hospitality dietary request; never exported, never in the history |
| `accessibility_needs` | up to 2,000 characters from the team; a guest adds up to 500 |  | RG (a); GU for the own row | SENSITIVE-GUEST | Optional | Hospitality support request; never exported, never in the history |
| `special_requests` | text, up to 10,000 characters |  | RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import | INTERNAL | Optional | — |
| `status` | one of the listed options | draft, invited, confirmed, removed | SYS | INTERNAL | At creation | removed keeps the row, in no list and no count |
| `source` | self_added only through a token within the group allowance | client_list, ampm_entry, self_added, import | SYS | INTERNAL | At creation | — |
| `internal_notes` | up to 10,000 characters |  | RG (a); SA | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |
| `erased_at` | the database refuses one that still says who they were |  | SYS when SA erases them | INTERNAL | System | The name reads Erased and every other detail is emptied; what they answered stays counted (AC-27.2, D-394) |

### `guest_function_attendance`

Created at stage: **Guest operations (on invite)** · Default editor: RG (a); PM (a); GU for the own group; SA; SYS for imports · Default visibility: INTERNAL · Assumptions: A-7 (Q7), GP-13 · unique on guest_id and function_id

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects; with both ids, so a guest is asked only to their own wedding's functions |  | RG (a); PM (a); GU for the own group; SA; SYS for imports | INTERNAL | At creation | — |
| `guest_id` (FK) | references guests |  | RG (a); PM (a); GU for the own group; SA; SYS for imports | INTERNAL | At creation | — |
| `function_id` (FK) | references functions |  | RG (a); PM (a); GU for the own group; SA; SYS for imports | INTERNAL | At creation | — |
| `is_invited` | true or false |  | RG (a); PM (a); GU for the own group; SA; SYS for imports | INTERNAL | At creation | Only invited functions appear in the RSVP portal |
| `status` | one of the listed options | no_response, attending, not_attending, tentative | RG (a); PM (a); GU for the own group; SA; SYS for imports | INTERNAL | At creation | Moves the function's numbers, and its menu's, at the next read; flags room allocations and transfers for the guest (SPEC §8) |
| `responded_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |
| `response_source` | one of the listed options | self_service, ampm_call, client, import | SYS | INTERNAL | System | — |
| `updated_by` (FK) | references users |  | SYS (acting user) | INTERNAL | System | — |

### `function_check_ins`

Created at stage: **Live** · Default editor: RG (a); HL (a); PM (a); SA · Default visibility: INTERNAL · Assumptions: A-7 (Q7), T-11 · unique on guest_id and function_id while not taken back; changes no reply (D-422)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects; with both ids, as attendance has them |  | RG (a); HL (a); PM (a); SA | INTERNAL | At creation | — |
| `guest_id` (FK) | on this wedding's guest list |  | RG (a); HL (a); PM (a); SA | INTERNAL | At creation | — |
| `function_id` (FK) | goes ahead, and its own day has begun |  | RG (a); HL (a); PM (a); SA | INTERNAL | At creation | — |
| `came_at` | timestamp (UTC); when they came, though it was sent later |  | SYS | INTERNAL | At creation | When it was pressed, though a phone sent it later; pressed twice, the first stands |
| `checked_in_by` (FK) | references users |  | SYS | INTERNAL | At creation | — |
| `deleted_at` | timestamp (UTC); taken back: a press by mistake |  | SYS (when the action happens) | INTERNAL | System | Set when it is taken back |
| `updated_by` (FK) | references users |  | SYS (acting user) | INTERNAL | System | — |

### `wedding_guest_settings`

Created at stage: **Guest operations** · Default editor: RG (a); PM (a); SA · Default visibility: INTERNAL · Assumptions: A-7 (Q7) · one for each wedding that has set anything

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects; unique |  | RG (a); PM (a); SA | INTERNAL | At creation | — |
| `reply_by` | no later than the wedding's first day |  | RG (a); PM (a); SA | INTERNAL | Optional | — |
| `rsvp_phone` | E.164 format, default +91 |  | RG (a); PM (a); SA | INTERNAL | Optional | — |
| `rsvp_hours` | string, up to 255 characters; when somebody answers |  | RG (a); PM (a); SA | INTERNAL | Optional | — |
| `asks_travel` | true or false; default false |  | RG (a); PM (a); SA | INTERNAL | Optional | Shows the guest the travel page |
| `asks_rooms` | true or false; default false |  | RG (a); PM (a); SA | INTERNAL | Optional | Asks the guest about a room |
| `asks_identity` | only where the restricted store is set up (D-392) |  | SA; RG (a) and PM (a) may only turn it off | INTERNAL | Optional | Lets a guest's identity document be taken (AC-10.9) |
| `shown_to_family_at` | timestamp (UTC); nullable, since when the family reads who comes; nothing before |  | SYS (when the action happens) | INTERNAL | System | Set the first time the team shows the family who is coming; the family reads its guests only while it is set (D-377) |
| `reminder_invitation_id` (FK) | A reminder the family agreed to; empty while no reminder goes by itself (D-375) |  | RG (a); SA | INTERNAL | Optional | Sent to the homes that have not answered, on the days of configuration guests.reminders |
| `reminder_hindi_invitation_id` (FK) | Only beside a reminder for everybody |  | RG (a); SA | INTERNAL | Optional | — |
| `reminder_others_read` | bride or groom |  | RG (a); SA | INTERNAL | When the reminder has words for each side and a household is of both or of neither | — |

### `guest_calls`

Created at stage: **Guest operations** · Default editor: RG (a); PM (a); SA · Default visibility: INTERNAL · Assumptions: A-7 (Q7), U-5 · one call to a household, written down once and never changed (D-375)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects; with the household's, so a call is only of their own wedding |  | RG (a); PM (a); SA | INTERNAL | At creation | — |
| `family_group_id` (FK) | references family_groups |  | RG (a); PM (a); SA | INTERNAL | At creation | — |
| `outcome` | one of the listed options | answered, no_answer, call_back, wrong_number | RG (a); PM (a); SA | INTERNAL | At creation | Decides why and when the household is on the list to call again |
| `note` | up to 500 characters |  | RG (a); PM (a); SA | RESTRICTED-NOTES | Optional | — |
| `call_again_on` | today or later; none for a wrong number |  | RG (a); PM (a); SA | INTERNAL | When they asked for a call | — |
| `called_at` | timestamp (UTC) |  | SYS | INTERNAL | At creation | — |
| `called_by` (FK) | references users |  | SYS | INTERNAL | At creation | — |
| `rsvp_response_id` (FK) | references see data model; nullable, unique, the answers they gave in it |  | SYS | INTERNAL | Optional | The answers they gave, kept as a phone reply in the same transaction |

### `rsvp_tokens`

Created at stage: **Guest operations (on send)** · Default editor: RG (a); PM (a); SA · Default visibility: INTERNAL · Assumptions: A-7 (Q7), P-4 (Q7) · one at a time that is not stopped for each household, side and wedding (D-364)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | RG (a); PM (a); SA | INTERNAL | At creation | — |
| `link_scope` | one of the listed options; (Q7: per side or one combined link) | household, side, wedding | RG (a); PM (a); SA | INTERNAL | At creation | A household's link opens its household; the others ask the guest who they are |
| `side` | one of the listed options | bride / groom; exactly on a side's link | RG (a); PM (a); SA | INTERNAL | On a side's link | — |
| `family_group_id` (FK) | references family_groups; exactly on a household's link, with project_id |  | RG (a); PM (a); SA | INTERNAL | On a household's link | — |
| `token_hash` (unique) | string, up to 255 characters |  | SYS | SECRET | At creation | — |
| `last_day` | from today to the wedding's last day |  | RG (a); PM (a); SA | INTERNAL | Optional | Link refused after it; without one, after the wedding's last day |
| `access_count` | system counter |  | SYS | INTERNAL | Optional | — |
| `last_accessed_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `revoked_at` | timestamp (UTC); stopped by the team; where a link stands is worked out |  | SYS (when the action happens) | INTERNAL | System | Link refused at once, and every session on it at its next request; a new link is another row |
| `revoked_by` (FK) | references users |  | SYS (acting user) | INTERNAL | System | — |

### `guest_sessions`

Created at stage: **RSVP** · Default editor: SYS on a guest's link · Default visibility: INTERNAL · Assumptions: A-7 (Q7), P-4 (Q7) · of one household and one link (D-364)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects; with both ids, so a session is only of its own wedding |  | SYS on a guest's link | INTERNAL | At creation | — |
| `rsvp_token_id` (FK) | references rsvp_tokens |  | SYS on a guest's link | INTERNAL | At creation | — |
| `family_group_id` (FK) | references family_groups; the one household it reads and answers for |  | SYS on a guest's link | INTERNAL | At creation | — |
| `session_token_hash` (unique) | string, up to 255 characters |  | SYS on a guest's link | RESTRICTED-NOTES | At creation | — |
| `started_at` | timestamp (UTC); over twelve hours after |  | SYS (when the action happens) | INTERNAL | At creation | — |
| `last_seen_at` | timestamp (UTC); over two hours after |  | SYS | INTERNAL | At creation | Over two hours later |
| `confirmed_at` | timestamp (UTC); when they said the household is theirs; nothing is read before |  | GU | INTERNAL | System | Nothing of the household is read before it |
| `ended_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | System | — |

### `rsvp_responses`

Created at stage: **RSVP** · Default editor: SYS for self-service; RG (a) for assisted responses · Default visibility: INTERNAL · Assumptions: A-7 (Q7), SPEC §12 duplicate test

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects; with the household's, so a reply is only of their own wedding |  | SYS for self-service; RG (a) for assisted responses | INTERNAL | At creation | — |
| `family_group_id` (FK) | references family_groups |  | SYS for self-service; RG (a) for assisted responses | INTERNAL | At creation | — |
| `channel` | one of the listed options | web, phone, whatsapp, email, in_person | SYS for self-service; RG (a) for assisted responses | INTERNAL | At creation | — |
| `captured_by_user_id` (FK) | references users; who of the team wrote it down; null exactly when the channel is web |  | SYS (acting user) | INTERNAL | System | — |
| `submitted_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `payload_json` | valid JSON; immutable after insert |  | SYS | INTERNAL | At creation | Audit of what was submitted |
| `rsvp_token_id` (FK) | references rsvp_tokens; the link; this and the next two exactly when the channel is web |  | SYS | INTERNAL | From a link | One reply from a link for each household; from then on its page is locked |
| `send_id` | UUID; the page's own mark of the sending, so the same one twice is one reply |  | SYS | INTERNAL | From a link | The same one sent twice is one reply |
| `notice_version` | the version on the page; refused when the notice is newer |  | SYS | INTERNAL | From a link | — |

### `guest_support_requests`

Created at stage: **RSVP / live** · Default editor: GU asks; RG (a); HL (a); PM (a); SA settle · Default visibility: INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types · Assumptions: A-7 (Q7) · whom the list does not know, who needs a new link, and what a household asks (D-364, D-365)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | System | — |
| `project_id` (FK) | references wedding_projects |  | GU asks; RG (a); HL (a); PM (a); SA settle | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | At creation | — |
| `request_type` | one of the listed options | match / new_link / correction / question; travel, room and the others with their pages | GU asks; RG (a); HL (a); PM (a); SA settle | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | At creation | — |
| `status` | one of the listed options | open, resolved, closed | GU asks; RG (a); HL (a); PM (a); SA settle | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | At creation | open notifies the RSVP team, at most once an hour for a wedding |
| `rsvp_token_id` (FK) | references rsvp_tokens; the link it was asked on |  | GU asks; RG (a); HL (a); PM (a); SA settle | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | At creation | — |
| `claimed_name` | up to 120 characters |  | GU | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | On match and new_link | — |
| `claimed_phone` | E.164 format, default +91 |  | GU | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | On match and new_link | — |
| `message` | up to 1,000 characters |  | GU | INTERNAL | On correction and question | May hold what somebody is allergic to: never in a notice or the history |
| `answer_by` | one of the listed options | whatsapp, call, email | GU | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | On correction and question | — |
| `times_asked` | system counter |  | SYS | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | Optional | — |
| `assigned_user_id` (FK) | references users; who on the team looks after it; empty until somebody takes it |  | GU asks; RG (a); HL (a); PM (a); SA settle | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | Optional | — |
| `family_group_id` (FK) | references family_groups; whose household it is; on match and new_link exactly once resolved |  | GU asks; RG (a); HL (a); PM (a); SA settle | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | When resolved; on correction and question always | On match and new_link the same name and number then opens it |
| `resolved_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | System | — |
| `resolved_by` (FK) | references users |  | SYS (acting user) | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | System | — |
| `resolution_text` | up to 1,000 characters |  | GU asks; RG (a); HL (a); PM (a); SA settle | INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types | When closed | — |

---

## 12. Module K — Rooms, travel and transport

### `room_blocks`

Created at stage: **Planning** · Default editor: HT; PM (a); SA · Default visibility: CLIENT · Assumptions: A-19 (Q19), GP-11, A-4 (Q4), D-382

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | HT; PM (a); SA | CLIENT | At creation | — |
| `hotel_id` (FK) | references hotels |  | System | CLIENT | At creation | The hotel its category is of, one of the wedding's |
| `room_category_id` (FK) | a live category of one of the wedding's hotels |  | HT; PM (a); SA | CLIENT | At creation | — |
| `date_from` | date; the first night |  | HT; PM (a); SA | CLIENT | At creation | — |
| `date_to` | date; after date_from, 60 nights at most |  | HT; PM (a); SA | CLIENT | At creation | — |
| `rooms_blocked` | integer, 1 to 2,000; the page says how many the hotel has |  | HT; PM (a); SA | CLIENT | At creation | — |
| `rooms_released` | integer, 0 or more; not more than rooms_blocked |  | HT; PM (a); SA | CLIENT | Optional | Allocations validated against blocked minus released |
| `release_deadline` | date; not after date_from |  | HT; PM (a); SA | CLIENT | Optional | The lead of the wedding and HT are told once, rooms.release days before |
| `release_reminded_at` | timestamp (UTC); nullable |  | System | INTERNAL | System | When they were told; emptied when the deadline changes |
| `internal_rate_amount` | rupees, 0 or more; read and written on its own |  | HT; SA | RESTRICTED-FINANCE | Optional | — |
| `client_rate_amount` | rupees a room a night, 0 or more |  | HT; PM (a); SA | CLIENT | Optional | — |
| `status` | one of the listed options | requested, held, contracted | HT; PM (a); SA | CLIENT | At creation | Per §7; what went back is read from the numbers |
| `internal_notes` | string, up to 2,000 characters |  | HT; PM (a); SA | RESTRICTED-NOTES | Optional | Never serialised to client, guest or demo principals |

### `room_allocations`

Created at stage: **Guest operations** · Default editor: HL (a); RG (a); PM (a); SA · Default visibility: CLIENT for the client's own guests · Assumptions: A-19 (Q19), GP-11, D-383

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT for the client's own guests | System | — |
| `project_id` (FK) | references wedding_projects |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | At creation | — |
| `hotel_id` (FK) | references hotels; with project_id, one of the wedding's hotels |  | System | CLIENT for the client's own guests | At creation | The hotel its category is of, one of the wedding's |
| `room_category_id` (FK) | a live category of one of the wedding's hotels; no more rooms on a night than are held, unless is_apart |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | At creation | — |
| `wing` | string, up to 60 characters |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | Optional | — |
| `floor` | string, up to 60 characters |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | Optional | — |
| `room_number` | string, up to 20 characters; once in its wing of the hotel for the same nights |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | Optional | — |
| `check_in_date` | date; the first night |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | At creation | — |
| `check_out_date` | date; after check_in_date, 60 nights at most |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | At creation | — |
| `extra_beds` | integer, 0 to 4 |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | Optional | — |
| `is_step_free` | true or false |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | Optional | — |
| `is_apart` | true or false; not one of those the hotel holds |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | Optional | Not counted against the rooms held; the page of the hotel's list says how many |
| `kept_for` | string, up to 100 characters; none while somebody is in the room |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | Optional | Nobody is put in it while it is set |
| `notes` | string, up to 1,000 characters |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | Optional | — |
| `status` | one of the listed options | requested, proposed, confirmed, checked_in, checked_out, cancelled | HL (a) confirms, checks in and out; HL (a), PM (a), SA take off | CLIENT for the client's own guests | At creation | Per §7; every change audited (SPEC §7); a change by somebody else after it was confirmed takes it back to proposed and tells hospitality |
| `checked_in_at` | from check_in_date to check_out_date, by India's calendar; there exactly while checked_in or checked_out |  | HL (a); SA | CLIENT for the client's own guests | System | When the hotel's desk gave them the key; emptied when it is taken back (D-423) |
| `checked_out_at` | not before checked_in_at; there exactly while checked_out |  | HL (a); SA | CLIENT for the client's own guests | Optional | When they gave it back; emptied when that is taken back (D-423) |
| `allocated_by` (FK) | references users |  | System | CLIENT for the client's own guests | At creation | Who changed it last; they look again when the wedding's day or place changes |

### `room_allocation_occupants`

Created at stage: **Guest operations** · Default editor: HL (a); RG (a); SA · Default visibility: CLIENT for the client's own guests · a bed for everybody but an infant: the category's max_occupancy and the extra beds (D-383)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT for the client's own guests | System | — |
| `project_id` (FK) | references wedding_projects; with the room's and the guest's, so both are of one wedding |  | HL (a); RG (a); SA | CLIENT for the client's own guests | At creation | — |
| `room_allocation_id` (FK) | references room_allocations |  | HL (a); RG (a); SA | CLIENT for the client's own guests | At creation | — |
| `guest_id` (FK) | a guest of the same wedding, in one room a night |  | HL (a); RG (a); SA | CLIENT for the client's own guests | At creation | — |
| `is_primary_occupant` | one per room at most |  | HL (a); RG (a); SA | CLIENT for the client's own guests | Optional | The first of those put in it |
| `dropped_told_at` | timestamp (UTC); nullable |  | System | INTERNAL | System | When hospitality was told that they no longer come; emptied when they do |

### `rooming_lists`

Created at stage: **Guest operations** · Default editor: HL (a); SA · Default visibility: INTERNAL · Assumptions: SPEC §9, D-385 · made by the download itself, never changed but for who has it; one row a download

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | HL (a); SA | INTERNAL | At creation | — |
| `hotel_id` (FK) | references hotels; with project_id, one of the wedding's hotels |  | HL (a); SA | INTERNAL | At creation | — |
| `rooms_json` | jsonb; each room's kind, nights and guests, by their ids |  | System | INTERNAL | At creation | The confirmed rooms with somebody in them: kind, nights and the ids of the guests who may still come, never a name |
| `room_count` | integer, 1 or more |  | System | INTERNAL | At creation | — |
| `guest_count` | integer, room_count or more |  | System | INTERNAL | At creation | — |
| `taken_at` | timestamp (UTC) |  | System | INTERNAL | At creation | — |
| `taken_by` (FK) | references users |  | System | INTERNAL | At creation | Who downloaded it; audited with how many rows it had |
| `given_to` | string, 1 to 120 characters; written once |  | HL (a); SA | INTERNAL | Optional | With given_at and given_by, all or none |
| `given_at` | timestamp (UTC); nullable |  | System | INTERNAL | System | — |
| `given_by` (FK) | references users; nullable |  | System | INTERNAL | System | — |

### `household_stays`

Created at stage: **Guest operations** · Default editor: HL (a); RG (a); PM (a); SA · Default visibility: CLIENT for the client's own guests · Assumptions: A-19 (Q19), D-383 · one row a household

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT for the client's own guests | System | — |
| `project_id` (FK) | references wedding_projects |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | At creation | — |
| `family_group_id` (FK) | references family_groups; one row a household |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | At creation | — |
| `needs_room` | unknown, yes or no | unknown, yes, no | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | At creation | No takes the household off the list of those without a room |
| `wishes` | string, up to 500 characters |  | HL (a); RG (a); PM (a); SA | CLIENT for the client's own guests | Optional | — |

### `travel_segments`

Created at stage: **Guest operations** · Default editor: RG (a); HL (a); SA · Default visibility: CLIENT for the client's own guests · Assumptions: D-386 · one journey of one household, with those of it who are on it

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT for the client's own guests | System | — |
| `project_id` (FK) | references wedding_projects |  | RG (a); HL (a); SA | CLIENT for the client's own guests | At creation | — |
| `family_group_id` (FK) | a household of the same wedding |  | System | CLIENT for the client's own guests | At creation | Whose journey it is; fixed once it is written down |
| `direction` | arrival or departure | arrival, departure | RG (a); HL (a); SA | CLIENT for the client's own guests | At creation | Fixed once it is written down |
| `mode` | flight, train or road | flight, train, road | RG (a); HL (a); SA | CLIENT for the client's own guests | At creation | — |
| `number` | string, up to 20 characters; the form asks for none by road |  | RG (a); HL (a); SA | CLIENT for the client's own guests | Optional | Kept in capitals; households with one number, day and time are on one flight |
| `from_place` | string, up to 80 characters |  | RG (a); HL (a); SA | CLIENT for the client's own guests | Optional | — |
| `to_place` | string, up to 80 characters |  | RG (a); HL (a); SA | CLIENT for the client's own guests | Optional | — |
| `travel_date` | date |  | RG (a); HL (a); SA | CLIENT for the client's own guests | At creation | The day it stands under on the travel page |
| `travel_time` | a time of the day, HH:MM, on the wedding's clock |  | RG (a); HL (a); SA | CLIENT for the client's own guests | Optional | — |
| `late_minutes` | from 120 minutes early, below nothing, to less than a day late; only with a time |  | RG (a), HL (a), SA | CLIENT for the client's own guests | Optional | Written to every household on the same flight or train that is not here yet; emptied when the day or time changes |
| `arrived_at` | on their day or after it; only an arrival that stands |  | RG (a), HL (a), SA | CLIENT for the client's own guests | System | The moment of the press; the first one stands. While it is there, the journey is not changed |
| `arrived_by` | UUID; nullable |  | System | CLIENT for the client's own guests | Optional | Whoever said that they are here |
| `needs_pickup` | true or false |  | RG (a); HL (a); SA | CLIENT for the client's own guests | At creation | How many seats to plan for, once there are pickups |
| `notes` | string, up to 500 characters |  | RG (a); HL (a); SA | INTERNAL | Optional | — |
| `status` | one of the listed options | planned, cancelled | System | CLIENT for the client's own guests | At creation | cancelled when somebody calls it off, or nobody is on it any more; never deleted |

### `travel_segment_guests`

Created at stage: **Guest operations** · Default editor: RG (a); HL (a); SA · Default visibility: CLIENT for the client's own guests · a guest is on one arrival and one departure that stand; put on another, they leave the first (D-386)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT for the client's own guests | System | — |
| `project_id` (FK) | references wedding_projects; with the journey's and the guest's, so both are of one wedding |  | RG (a); HL (a); SA | CLIENT for the client's own guests | At creation | — |
| `travel_segment_id` (FK) | references travel_segments |  | RG (a); HL (a); SA | CLIENT for the client's own guests | At creation | — |
| `guest_id` (FK) | a guest of the same household, not taken off the list |  | RG (a); HL (a); SA | CLIENT for the client's own guests | At creation | — |

### `vehicles`

Created at stage: **Guest operations** · Default editor: HL (a); PM (a); SA · Default visibility: INTERNAL · Assumptions: D-388 · marked deleted once it has no ride left

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `name` | string, 1 to 40 characters, no other car of the wedding with that name |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `seat_capacity` | integer, 1 to 60, for guests; never fewer than the people of one of its rides |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `registration_number` | string, up to 20 characters |  | HL (a); PM (a); SA | INTERNAL | Optional | Kept in capitals |
| `driver_name` | string, up to 80 characters |  | HL (a); PM (a); SA | INTERNAL | Optional | — |
| `driver_phone` | a full phone number, kept in E.164 |  | HL (a); PM (a); SA | RESTRICTED-CONTACT | Optional | Sent only to those who may change the cars; the audit log keeps only that there is one |

### `transfers`

Created at stage: **Guest operations** · Default editor: HL (a); PM (a); SA · Default visibility: INTERNAL · Assumptions: D-388 · one time a car goes out; called off, or with nobody in it any more, it is marked deleted

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `vehicle_id` (FK) | a car of the same wedding, not out on another ride then |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `direction` | arrival or departure | arrival, departure | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `transfer_date` | date |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `transfer_time` | a time of the day, HH:MM, on the wedding's clock |  | HL (a); PM (a); SA | INTERNAL | At creation | When the car is there for its guests |
| `duration_minutes` | integer, 15 to 720 |  | HL (a); PM (a); SA | INTERNAL | At creation | How long the car is away, so that it is not planned twice |
| `notes` | string, up to 300 characters |  | HL (a); PM (a); SA | INTERNAL | Optional | The audit log keeps only that there is one |

### `transfer_passengers`

Created at stage: **Guest operations** · Default editor: HL (a); PM (a); SA · Default visibility: INTERNAL · Assumptions: D-388 · never more than the car has seats, a baby taking none; a guest is in one car each way

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects; with the ride's and the guest's, so both are of one wedding |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `transfer_id` (FK) | references transfers |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `guest_id` (FK) | a guest of the same wedding, not taken off the list when the ride is saved |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `planned_date` | date; nullable; of their journey when the car was planned |  | System | INTERNAL | Optional | The day of their journey when the ride was saved; another one now flags the seat |
| `planned_time` | time of day in the project time zone; nullable |  | System | INTERNAL | Optional | The same for its time |
| `change_told_at` | timestamp (UTC); nullable |  | System | INTERNAL | System | When the hospitality team was told that they no longer come or travel otherwise; empty again once that is settled |

### `guest_departures`

Created at stage: **Live / closure** · Default editor: HL (a); RG (a); SA · Default visibility: INTERNAL · Assumptions: D-424 · one of each guest that stands; taking it back marks it deleted

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects; with the guest's, so both are of one wedding |  | HL (a); RG (a); SA | INTERNAL | At creation | — |
| `guest_id` (FK) | a guest of the same wedding; refused before the wedding's first day, or that of a room given before it |  | HL (a); RG (a); SA | INTERNAL | At creation | — |
| `outcome` | left or never_came | left, never_came | HL (a); RG (a); SA | INTERNAL | At creation | Nobody who is still here completes the closing list's departures |
| `noted_at` | timestamp (UTC) |  | System | INTERNAL | At creation | — |
| `noted_by` (FK) | references users |  | SYS (acting user) | INTERNAL | At creation | — |

### `lost_and_found_items`

Created at stage: **Live** · Default editor: HL (a); PM (a); SA · Default visibility: INTERNAL · Assumptions: D-425 · up to three photos each, kept by the media module; the photos of a wedding share one limit

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `function_id` (FK) | a function of the same wedding |  | HL (a); PM (a); SA | INTERNAL | Optional | — |
| `description` | string, 1 to 200 characters |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `found_location` | string, 1 to 120 characters |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `found_on` | date, today at the latest |  | HL (a); PM (a); SA | INTERNAL | At creation | — |
| `kept_at` | string, up to 120 characters |  | SYS (when the action happens) | INTERNAL | System | — |
| `found_by_user_id` (FK) | references users |  | SYS (acting user) | INTERNAL | At creation | — |
| `status` | one of the listed options | logged, claimed, returned, disposed | HL (a); PM (a); SA | INTERNAL | At creation | logged or claimed items block the closing list's lost and found until they are returned or disposed |
| `claimed_by_guest_id` (FK) | a guest of the same wedding |  | HL (a); PM (a); SA | SENSITIVE-GUEST | Optional | Emptied when the guest is erased; the item stays |
| `claimed_by_name` | string, up to 120 characters; only without a guest |  | HL (a); PM (a); SA | SENSITIVE-GUEST | Optional | — |
| `outcome` | string, 1 to 300 characters |  | HL (a); PM (a); SA | INTERNAL | Before status disposed | — |
| `settled_at` | timestamp (UTC); nullable |  | System | INTERNAL | System | When it was given back or went elsewhere; empty again once that is taken back |
| `version` | integer, 0 or more |  | HL (a); PM (a); SA | INTERNAL | Optional | — |

---

## 13. Module L — Menus and food service

### `menus`

Created at stage: **Planning** · Default editor: PM (a); VC (a); SA · Default visibility: CLIENT when client_visible · one menu of one function; a wedding keeps 60 at most (D-378)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when client_visible | System | — |
| `project_id` (FK) | references wedding_projects |  | PM (a); VC (a); SA | CLIENT when client_visible | At creation | — |
| `function_id` (FK) | a function of the same wedding that goes ahead; fixed once the family was shown the menu |  | PM (a); VC (a); SA | CLIENT when client_visible | At creation | — |
| `title` | up to 255 characters |  | PM (a); VC (a); SA | CLIENT | At creation | — |
| `service_style` | one of the listed options | buffet, plated, live_counters, mixed | PM (a); VC (a); SA | CLIENT when client_visible | At creation | — |
| `caterer_assignment_id` (FK) | a vendor of the same wedding who was neither declined nor taken off |  | PM (a); VC (a); SA | INTERNAL | Optional | Empty when the hotel cooks |
| `plate_price` | numeric(14,2), not below zero |  | Whoever changes the wedding's budget | INTERNAL | Optional | — |
| `budget_line_id` (FK) | a line of the same wedding that the editor may read |  | Whoever changes the wedding's budget | INTERNAL | Optional | — |
| `status` | one of the listed options | draft, review, approved, closed | System; PM (a) and SA put it away and bring it back | CLIENT when client_visible | At creation | Worked out from its versions (D-378) |
| `client_visible` | true or false |  | SYS | CLIENT when client_visible | Optional | True while the family may see a version of it and it is not put away |

### `menu_versions`

Created at stage: **Planning** · Default editor: PM (a); VC (a); SA · Default visibility: CLIENT when shared

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT when shared | System | — |
| `menu_id` (FK) | references menus |  | PM (a); VC (a); SA | CLIENT when shared | At creation | — |
| `version_number` | integer, 1 or more; increments by 1 within its parent; immutable once shared |  | PM (a); VC (a); SA | CLIENT when shared | At creation | A new version supersedes earlier approvals (SPEC §12) |
| `summary` | up to 2,000 characters |  | PM (a); VC (a); SA | CLIENT | Optional | — |
| `status` | one of the listed options | draft, shared, revision_requested, approved, rejected, superseded, withdrawn | SYS | CLIENT when shared | At creation | shared asks the approvers, until the function's own day at the latest; immutable once shared; superseded by the next version, an approved one only once a newer one is approved; withdrawn when AMPM takes it back (D-378) |
| `shared_at` | timestamp (UTC) |  | SYS | INTERNAL | System | — |
| `shared_by` (FK) | set exactly with shared_at |  | SYS | INTERNAL | System | — |
| `approval_id` (FK) | one approval for each version |  | SYS | INTERNAL | Optional | — |
| `decided_at` | timestamp (UTC) |  | SYS | CLIENT when shared | System | Set with the family's answer |
| `decided_by` (FK) | references users |  | SYS | INTERNAL | System | Whose answer settled it, whoever wrote it down |

### `menu_items`

Created at stage: **Planning** · Default editor: PM (a); VC (a); SA · Default visibility: CLIENT · one dish; a draft's are written anew when it changes, 150 at most over 20 courses

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `menu_version_id` (FK) | references menu_versions |  | PM (a); VC (a); SA | CLIENT | At creation | — |
| `sort_order` | integer, 0 or more; unique within its parent |  | SYS | CLIENT | Optional | The place in the menu as it was sent, through all its courses |
| `course` | up to 80 characters; each course once |  | PM (a); VC (a); SA | CLIENT | At creation | — |
| `name` | up to 120 characters |  | PM (a); VC (a); SA | CLIENT | At creation | — |
| `description` | up to 200 characters |  | PM (a); VC (a); SA | CLIENT | Optional | — |
| `food` | veg or non_veg; a dish with egg in it is non_veg | veg, non_veg | PM (a); VC (a); SA | CLIENT | At creation | — |
| `marks` | subset of jain, vegan, gluten_free, contains_nuts, each once; no jain or vegan on a dish that is not vegetarian |  | PM (a); VC (a); SA | CLIENT | Optional | — |
| `is_live_counter` | true or false |  | PM (a); VC (a); SA | CLIENT | Optional | — |

### `menu_headcounts`

Created at stage: **Planning** · Default editor: PM (a); SA · Default visibility: INTERNAL · Assumptions: A-7 (Q7), GP-24 · what was told, as it was told, and never changed; new numbers are a new row (D-381). The expected numbers are counted from the guests' answers and stored nowhere (D-378)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | SYS | INTERNAL | At creation | — |
| `function_id` (FK) | a function of the same wedding; for one that is off only zeros, and only when it had numbers |  | PM (a); SA | INTERNAL | At creation | — |
| `guaranteed_count` | the sum of what they eat |  | SYS | INTERNAL | At creation | Never moved by an answer; the difference since is worked out at each read |
| `veg` | integer, 0 or more; without the Jain and the vegan |  | PM (a); SA | INTERNAL | At creation | — |
| `non_veg` | integer, 0 or more |  | PM (a); SA | INTERNAL | At creation | — |
| `jain` | integer, 0 or more |  | PM (a); SA | INTERNAL | At creation | — |
| `vegan` | integer, 0 or more |  | PM (a); SA | INTERNAL | At creation | — |
| `eggetarian` | integer, 0 or more |  | PM (a); SA | INTERNAL | At creation | — |
| `other_food` | integer, 0 or more |  | PM (a); SA | INTERNAL | At creation | — |
| `food_unknown` | integer, 0 or more: nobody has asked what they eat |  | PM (a); SA | INTERNAL | At creation | — |
| `children` | integer, 0 or more; with the infants no more than the guests |  | PM (a); SA | INTERNAL | At creation | — |
| `infants` | integer, 0 or more |  | PM (a); SA | INTERNAL | At creation | — |
| `given_to` | string, 1 to 120 characters: who was told |  | PM (a); SA | INTERNAL | At creation | — |
| `given_at` | timestamp (UTC) |  | SYS | INTERNAL | At creation | — |
| `given_by` (FK) | references users |  | SYS | INTERNAL | At creation | — |

---

## 14. Module M — Tasks, staffing and incidents

### `tasks`

Created at stage: **Any** · Default editor: Creator; owner; PM (a); SA · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | a wedding the creator may read, still open; never changed afterwards |  | Creator; owner; PM (a); SA | INTERNAL | Optional | Null for AMPM's own work |
| `function_id` (FK) | a function of the same wedding |  | Creator; owner; PM (a); SA | INTERNAL | Optional | — |
| `title` | string, 1 to 255 characters |  | Creator; owner; PM (a); SA | INTERNAL | At creation | — |
| `description` | text, up to 10,000 characters |  | Creator; owner; PM (a); SA | INTERNAL | Optional | — |
| `owner_user_id` (FK) | active staff who can reach the task |  | Creator; PM (a); SA | INTERNAL | At creation | Owner told of it, unless they gave it to themselves |
| `due_date` | today or later when set or moved |  | Creator; owner; PM (a); SA | INTERNAL | Optional | Late from the next day in India; counted on the home page and the menu |
| `due_time` | only with due_date |  | Creator; owner; PM (a); SA | INTERNAL | Optional | — |
| `priority` | one of the listed options | low, normal, high, urgent | Creator; owner; PM (a); SA | INTERNAL | At creation | — |
| `status` | one of the listed options | not_started, in_progress, blocked, completed, cancelled | Creator; owner; PM (a); SA | INTERNAL | At creation | Per §7; blocked requires blocked_reason; not started or completed while a task it waits for is open; finishing one tells whoever was waiting |
| `blocked_reason` | string, up to 1,000 characters |  | Creator; owner; PM (a); SA | INTERNAL | Before status blocked | Cleared when it moves again; the giver and the wedding's PM are told |
| `closed_at` | timestamp (UTC); set exactly while the task is completed or cancelled |  | SYS | INTERNAL | System | Set on completed or cancelled; cleared when it is opened again |
| `change_id` (FK) | a large change of the same wedding |  | SYS | INTERNAL | Optional | Set on the tasks a large change gives out; the change is open while one of them is (D-327) |

### `task_steps`

Created at stage: **Any** · Default editor: Whoever may edit the task · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `task_id` (FK) | references tasks |  | Whoever may edit the task | INTERNAL | At creation | — |
| `title` | string, 1 to 255 characters; at most 50 steps on a task |  | Whoever may edit the task | INTERNAL | At creation | — |
| `due_date` | today or later when set or moved |  | Whoever may edit the task | INTERNAL | Optional | Overdue items appear on dashboards (SPEC §8) |
| `done_at` | timestamp (UTC); nullable; set when the step is ticked |  | SYS (when the action happens) | INTERNAL | System | Set when ticked, cleared when the tick is taken off |
| `sort_order` | integer, 0 or more; unique within its parent |  | SYS | INTERNAL | At creation | In the order they were added |

### `task_dependencies`

Created at stage: **Any** · Default editor: PM (a); SA; task creator · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `task_id` (FK) | references tasks |  | PM (a); SA; task creator | INTERNAL | At creation | — |
| `depends_on_task_id` (FK) | references tasks in the same project; no cycles |  | PM (a); SA; task creator | INTERNAL | At creation | Dependent task cannot start before the prerequisite completes |

### `staff_assignments`

Created at stage: **Pre-production** · Default editor: PM (a); HL (a); SA · Default visibility: INTERNAL · Assumptions: GP-30 · Whoever is on it reads it once its times were sent (D-409)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | PM (a); HL (a); SA | INTERNAL | At creation | — |
| `function_id` (FK) | a function of the same wedding; none for somebody who is there for all of it |  | PM (a); HL (a); SA | INTERNAL | Optional | — |
| `user_id` (FK) | on the wedding's team, with a role that reads its own shifts |  | PM (a); HL (a); SA | INTERNAL | At creation | Given to somebody else once it was told, it is taken off the first and written anew |
| `on_site_role` | one of function_lead, hospitality_desk, guests, vendor_liaison, production, design, transport, floater |  | PM (a); HL (a); SA | INTERNAL | At creation | — |
| `shift_start` | timestamp (UTC) |  | PM (a); HL (a); SA | INTERNAL | At creation | — |
| `shift_end` | timestamp (UTC); after shift_start, by 24 hours at most; two at once are warned of, never refused |  | PM (a); HL (a); SA | INTERNAL | At creation | — |
| `status` | one of the listed options | planned, confirmed, on_duty, off_duty, cancelled | SYS for confirmed and back to planned; PM (a); HL (a); SA; whoever is on it for on_duty and off_duty | INTERNAL | At creation | Sending the times makes it confirmed; a change makes it planned again |
| `notes` | text, up to 10,000 characters |  | PM (a); HL (a); SA | INTERNAL | Optional | — |
| `told_at` | timestamp (UTC); when they were last told of it |  | SYS | INTERNAL | System | When whoever is on it was last told; empty once they were told that they are off it |
| `on_duty_at` | timestamp (UTC); nullable |  | SYS from the move to on_duty | INTERNAL | System | — |
| `off_duty_at` | timestamp (UTC); nullable |  | SYS from the move to off_duty | INTERNAL | System | — |
| `version` | integer, 0 or more |  | SYS | INTERNAL | Optional | Counts up with each change; a phone that saw an older one is refused |

### `incidents`

Created at stage: **Live** · Default editor: Reporter; assignee; PM (a); HL (a); SA · Default visibility: RESTRICTED-NOTES; title and status CLIENT when client_visible · Assumptions: SPEC §7 critical rule · Whoever reads incidents may report one; whoever runs the wedding changes it (D-411)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | RESTRICTED-NOTES; title and status CLIENT when client_visible | System | — |
| `project_id` (FK) | references wedding_projects |  | Reporter; assignee; PM (a); HL (a); SA | RESTRICTED-NOTES; title and status CLIENT when client_visible | At creation | — |
| `function_id` (FK) | a function of the same wedding; none for one at no function |  | Reporter; assignee; PM (a); HL (a); SA | RESTRICTED-NOTES; title and status CLIENT when client_visible | Optional | — |
| `reported_by` (FK) | references users |  | SYS (acting user) | RESTRICTED-NOTES; title and status CLIENT when client_visible | At creation | — |
| `reported_at` | timestamp (UTC); never later than when it is sent |  | SYS (when the action happens) | RESTRICTED-NOTES; title and status CLIENT when client_visible | At creation | — |
| `title` | string, up to 255 characters |  | Reporter; assignee; PM (a); HL (a); SA | RESTRICTED-NOTES; title and status CLIENT when client_visible | At creation | — |
| `description` | text, up to 10,000 characters |  | Reporter; assignee; PM (a); HL (a); SA | RESTRICTED-NOTES; title and status CLIENT when client_visible | Optional | — |
| `severity` | one of the listed options | low, medium, high, critical | Reporter; assignee; PM (a); HL (a); SA | RESTRICTED-NOTES; title and status CLIENT when client_visible | At creation | high and critical go up by themselves when nobody has them (configuration wedding_day.incidents) |
| `category` | one of guest, vendor, venue, safety, transport, other |  | Reporter; assignee; PM (a); HL (a); SA | RESTRICTED-NOTES; title and status CLIENT when client_visible | At creation | — |
| `status` | one of the listed options | open, assigned, in_progress, escalated, resolved, closed | Per permission-matrix §7; SYS for going up by itself | RESTRICTED-NOTES; title and status CLIENT when client_visible | At creation | resolved requires resolution_notes when critical |
| `open_since` | timestamp (UTC); since when it is nobody's, by the server's clock |  | SYS | RESTRICTED-NOTES; title and status CLIENT when client_visible | Optional | When the server heard of it, or when it came back with nobody on it |
| `assigned_user_id` (FK) | on the wedding's team with a role that reads incidents, or a Super Admin |  | PM (a); HL (a); SA; the reporter at first | RESTRICTED-NOTES; title and status CLIENT when client_visible | Optional | Assignee notified |
| `assigned_name` | for somebody who is not AMPM's; never with an assigned user |  | PM (a); HL (a); SA; the reporter at first | RESTRICTED-NOTES; title and status CLIENT when client_visible | Optional | — |
| `assigned_phone` | only beside a name |  | PM (a); HL (a); SA; the reporter at first | RESTRICTED-NOTES; title and status CLIENT when client_visible | Optional | — |
| `next_check_at` | timestamp (UTC); nullable; when whoever has it looks again |  | PM (a); HL (a); SA; the assignee | RESTRICTED-NOTES; title and status CLIENT when client_visible | System | Empty again once it is fixed |
| `escalated_at` | timestamp (UTC) |  | SYS from the move to escalated | RESTRICTED-NOTES; title and status CLIENT when client_visible | System | — |
| `resolved_at` | timestamp (UTC) |  | SYS from the move to resolved | RESTRICTED-NOTES; title and status CLIENT when client_visible | System | — |
| `resolved_by` (FK) | references users |  | SYS from the move to resolved | RESTRICTED-NOTES; title and status CLIENT when client_visible | System | — |
| `resolution_notes` | text, up to 10,000 characters; required before resolved when severity is critical (SPEC section 7) |  | Reporter; assignee; PM (a); HL (a); SA | RESTRICTED-NOTES; title and status CLIENT when client_visible | Before status resolved when severity is critical | — |
| `closed_at` | timestamp (UTC) |  | SYS from the move to closed | RESTRICTED-NOTES; title and status CLIENT when client_visible | System | — |
| `client_visible` | true or false; default false |  | PM (a); HL (a); SA | RESTRICTED-NOTES; title and status CLIENT when client_visible | Optional | Sharing change audited; switches the client serialiser |
| `version` | integer, 0 or more |  | SYS | RESTRICTED-NOTES; title and status CLIENT when client_visible | Optional | Counts up with each change; a phone that saw an older one is refused |

### `incident_updates`

Created at stage: **Live** · Default editor: SYS with each step; anybody who reads incidents for a note · Default visibility: RESTRICTED-NOTES · Assumptions: SPEC §7 critical rule · Written once and never changed (D-411)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | RESTRICTED-NOTES | System | — |
| `incident_id` (FK) | references see data model |  | SYS with each step; anybody who reads incidents for a note | RESTRICTED-NOTES | At creation | — |
| `kind` | one of reported, given, started, went_up, note, fixed, closed, reopened | reported, given, started, went_up, note, fixed, closed, reopened | SYS with each step; anybody who reads incidents for a note | RESTRICTED-NOTES | At creation | — |
| `happened_at` | timestamp (UTC); never later than when it is sent |  | SYS (when the action happens) | RESTRICTED-NOTES | At creation | — |
| `author_user_id` (FK) | references users; null for the system |  | SYS | RESTRICTED-NOTES | System | Empty for what the system did |
| `to_name` | string, up to 255 characters; whom it was given to |  | SYS | RESTRICTED-NOTES | Optional | The name it was given to, as it was then |
| `body` | text, up to 10,000 characters; what was written, or what fixed it |  | SYS with each step; anybody who reads incidents for a note | RESTRICTED-NOTES | For a note, and for the fix of a critical one | — |

### `incident_photos`

Created at stage: **Live** · Default editor: Anybody who may write about an incident adds one; whoever took it, or PM (a), HL (a), SA takes it off · Default visibility: INTERNAL · Assumptions: T-11, AC-14.5 · At most ten an incident; the picture is the media asset with the same id (D-416)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | a UUID made where it is taken; the same one twice is one photo |  | Whoever takes it | INTERNAL | System | — |
| `incident_id` (FK) | references see data model |  | Anybody who may write about an incident adds one; whoever took it, or PM (a), HL (a), SA takes it off | INTERNAL | At creation | — |
| `taken_at` | timestamp (UTC) |  | SYS (when the action happens) | INTERNAL | At creation | By the phone's clock, put right by the server's when it is sent; never later than that |
| `taken_by` (FK) | references users |  | SYS | INTERNAL | At creation | Whoever is signed in; a photo that says it is somebody else's is not taken |
| `deleted_at` | timestamp (UTC); taken off again |  | Whoever took it; PM (a); HL (a); SA | INTERNAL | System | Set when it is taken off; it doesn't come back by being sent again |

### `phone_changes`

Created at stage: **Live** · Default editor: SYS, once a change sent by a phone is decided · Default visibility: RESTRICTED-NOTES · Assumptions: T-11, AC-33.3 · Written once; only whoever runs the wedding lets a clash go (D-413)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated; the phone's own |  | SYS | RESTRICTED-NOTES | System | — |
| `project_id` (FK) | references wedding_projects |  | SYS, once a change sent by a phone is decided | RESTRICTED-NOTES | At creation | — |
| `user_id` (FK) | references see data model |  | SYS, once a change sent by a phone is decided | RESTRICTED-NOTES | At creation | — |
| `kind` | one of check_mark, cue_move, cues_shift, shift_move, incident_report, incident_note, incident_move, incident_give, task_move, arrival_mark, guests_in |  | SYS, once a change sent by a phone is decided | RESTRICTED-NOTES | At creation | — |
| `record_id` | a record of the wedding, of the table its kind names |  | SYS, once a change sent by a phone is decided | RESTRICTED-NOTES | At creation | — |
| `happened_at` | timestamp (UTC) |  | SYS (when the action happens) | RESTRICTED-NOTES | At creation | By the phone's clock, put right by the server's when it is sent |
| `outcome` | one of applied, clashed, refused | applied, clashed, refused | SYS, once a change sent by a phone is decided | RESTRICTED-NOTES | At creation | — |
| `stands` | string, up to 255 characters; where the record stood when it clashed |  | SYS, once a change sent by a phone is decided | RESTRICTED-NOTES | Where it clashed | Where the record stood, or who had it |
| `message` | text, up to 10,000 characters; what whoever made it was told |  | SYS, once a change sent by a phone is decided | RESTRICTED-NOTES | Optional | What whoever made it was told |
| `request` | valid JSON matching the registered schema; what was sent; null once applied |  | SYS, once a change sent by a phone is decided | RESTRICTED-NOTES | Unless it was applied | Emptied never: an applied change is not written here at all |
| `looked_at` | timestamp (UTC) |  | SA; PM (a) | RESTRICTED-NOTES | System | When whoever runs the wedding let the clash go |
| `looked_by` (FK) | references users |  | SYS | RESTRICTED-NOTES | System | — |

---

## 15. Module N — Documents, media and identity documents

### `documents`

Created at stage: **Any** · Default editor: Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) · Default visibility: Per the visibility field · Assumptions: A-17 (Q17), A-14 (Q14)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | Per the visibility field | System | — |
| `project_id` (FK) | references wedding_projects; nullable |  | Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) | Per the visibility field | Optional | — |
| `account_id` (FK) | references client_accounts; nullable |  | Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) | Per the visibility field | Optional | — |
| `owner_type` | string, up to 255 characters; the record the file belongs to (hotel_info_request for a hotel form upload, D-197; wedding_file for one kept with a wedding itself, D-339) |  | Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) | Per the visibility field | At creation | — |
| `owner_id` | must exist; access follows the owning record; of a file kept with a wedding itself, the wedding (owner_type wedding_file, D-339) |  | Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) | Per the visibility field | At creation | — |
| `title` | string, up to 255 characters |  | Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) | Per the visibility field | At creation | — |
| `document_type` | one of the listed options; menu is the food menu (D-187), a budget statement is only ever made by AMPM (D-326), bank details are a vendor's (D-328) / guest_list / reference / calendar (D-339) | proposal, contract, invoice, design, menu, schedule, rooming_list, rider, ticket, consent, other, fact_sheet, beverage_menu, floor_plan, budget_statement, closing_statement, bank_details | Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) | Per the visibility field | At creation | — |
| `storage_key` | string, up to 255 characters; private object storage |  | SYS | SECRET | At creation | — |
| `mime_type` | the kind detected from the bytes (D-187 §2), one the document_type takes in DOCUMENT_TYPE_RULES; file scanned on upload |  | SYS | Per the visibility field | At creation | — |
| `size_bytes` | integer; within the cap DOCUMENT_TYPE_RULES gives the kind for the document_type (D-187 §3: 10, 20 or 25 MiB) |  | SYS | Per the visibility field | At creation | — |
| `checksum` | SHA-256 hex |  | SYS | Per the visibility field | At creation | — |
| `version_number` | integer, 1 or more; increments by 1 within its parent; immutable once shared |  | SYS | Per the visibility field | At creation | A new upload with previous_version_id increments it |
| `previous_version_id` (FK) | references documents |  | Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) | Per the visibility field | Optional | — |
| `visibility` | one of the listed options | internal, client, guest, public | Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) | Per the visibility field | At creation | Sharing audited; guest and public need explicit permission; a wedding's own file starts internal, and one the family sent is client from the start (D-339) |
| `uploaded_by` (FK) | references users; null for a hotel form upload, which intake_file_id names |  | SYS (acting user) | Per the visibility field | At creation | — |
| `intake_file_id` | UUID; the hotel form file it was kept for (D-197) |  | Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT) | Per the visibility field | Optional | — |
| `retention_class` | string, up to 255 characters; A-17 |  | SYS from document_type; SA override | Per the visibility field | At creation | — |
| `retention_until` | timestamp (UTC) |  | SYS | Per the visibility field | Optional | Retention job deletes the file after this date (A-17) |

### `media_assets`

Created at stage: **Any** · Default editor: HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) · Default visibility: Per the visibility field · Assumptions: GP-20 (Q9)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | Per the visibility field | System | — |
| `owner_type` | one of the listed options; (D-197) / incident (D-416) | hotel, destination, vendor, design_version, invitation_version, project, cms, hotel_info_request | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | At creation | — |
| `owner_id` | UUID |  | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | At creation | — |
| `kind` | one of the listed options | image, video | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | At creation | — |
| `storage_key` | string, up to 255 characters |  | SYS | SECRET | At creation | — |
| `thumbnail_key` | string, up to 255 characters |  | SYS | SECRET | Optional | Generated by the media worker; video transcoded for controlled delivery |
| `web_key` | string, up to 255 characters; web-size derivative (AC-24.1) |  | SYS | SECRET | Optional | Web-size derivative generated by the media worker with image metadata stripped; the client is served this, never the original (AC-24.1) |
| `mime_type` | detected by content, not extension; allowed list per kind (AC-20.2) |  | SYS | Per the visibility field | At creation | — |
| `size_bytes` | integer; within the configured media limit (AC-20.2) |  | SYS | Per the visibility field | At creation | — |
| `scan_status` | one of the listed options | pending / clean / rejected; only clean is downloadable (AC-20.3, fail-closed) | SYS | Per the visibility field | Optional | Antivirus scan on upload; only clean is downloadable, pending and rejected are quarantined (AC-20.3, fail-closed) |
| `caption` | string, up to 255 characters |  | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Same class as the asset | Optional | — |
| `sort_order` | integer, 0 or more; unique within its parent |  | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | Optional | — |
| `visibility` | one of the listed options | internal, client, demo, public | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | At creation | Sharing change audited; switches the serialiser per class |
| `rights_status` | client, demo or public visibility requires owned, licensed or consent_obtained | owned, licensed, consent_required, consent_obtained | HT; VC; SM; SA | Per the visibility field | At creation | Client, demo or public visibility refused unless owned, licensed or consent_obtained |
| `consent_source_project_id` (FK) | references wedding_projects; nullable, the wedding the media came from |  | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | When rights_status is consent_obtained for wedding media | — |
| `consent_document_id` (FK) | references documents; nullable |  | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | When rights_status is consent_obtained | — |
| `uploaded_by` (FK) | references users; null for a hotel form photo, which intake_file_id names |  | SYS (acting user) | Per the visibility field | At creation | — |
| `intake_file_id` | UUID; the hotel form file it was kept for (D-197) |  | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | Optional | — |
| `purpose` | string, up to 255 characters; nullable; enum property / room / venue / dining / floor_plan / amenity / other (D-200) |  | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | Optional | — |
| `subject_type` | string, up to 255 characters; nullable; enum room / venue, only with that purpose (D-200) |  | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | Optional | — |
| `subject_id` | UUID; nullable; the room category or venue the photo shows, set with subject_type (D-200) |  | HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase) | Per the visibility field | Optional | — |
| `upload_started_at` | timestamp (UTC); nullable; upload claim that serialises concurrent uploads (slice 5c) |  | SYS (when the action happens) | Per the visibility field | System | — |

### `identity_documents`

Created at stage: **Guest operations (conditional)** · Default editor: RG (a) with explicit grant; GU for the own document; SA break-glass · Default visibility: INTERNAL · Whole table: **RESTRICTED-IDENTITY** · Assumptions: A-8 (Q8), P-5 (Q8), GP-41

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | RESTRICTED-IDENTITY | System | — |
| `guest_id` (FK) | references guests |  | RG (a) with explicit grant; GU for the own document; SA break-glass | RESTRICTED-IDENTITY | At creation | — |
| `project_id` (FK) | references wedding_projects |  | RG (a) with explicit grant; GU for the own document; SA break-glass | RESTRICTED-IDENTITY | At creation | — |
| `document_type` | passport, voter_id, driving_licence or other; aadhaar is rejected (A-8) | passport, voter_id, driving_licence, other | RG (a) with explicit grant; GU for the own document; SA break-glass | RESTRICTED-IDENTITY | At creation | — |
| `other_name` | up to 60 characters; never an Aadhaar card, however it is spelt |  | RG (a) with explicit grant; GU for the own document; SA break-glass | RESTRICTED-IDENTITY | When document_type is other | — |
| `masked_reference` | last 4 characters only; the full number is never stored |  | RG (a) with explicit grant; GU for the own document; SA break-glass | RESTRICTED-IDENTITY | At creation | — |
| `issuing_country` | string, up to 255 characters; nullable |  | RG (a) with explicit grant; GU for the own document; SA break-glass | RESTRICTED-IDENTITY | Optional | — |
| `expiry_date` | date; not in the past at collection |  | RG (a) with explicit grant; GU for the own document; SA break-glass | RESTRICTED-IDENTITY | Optional | — |
| `file_document_id` (FK) | references documents; nullable, unique; its file, in the restricted store |  | SYS | RESTRICTED-IDENTITY | Optional | Sealed in the restricted store; every read audited and told to the Super Admins |
| `purpose` | one of the listed options | hotel_checkin, visa, travel | RG (a) with explicit grant; GU for the own document; SA break-glass | RESTRICTED-IDENTITY | At creation | — |
| `consent_at` | timestamp (UTC) |  | SYS | RESTRICTED-IDENTITY | At creation | — |
| `consent_notice` | string, up to 255 characters; nullable; the version of the words the guest agreed to, null when the team wrote the yes down |  | SYS | RESTRICTED-IDENTITY | When the guest sent it | — |
| `received_at` | timestamp (UTC); nullable; when its file came, null while it is on its way |  | SYS | RESTRICTED-IDENTITY | Optional | Set when its file has come; the one kept before is taken out of reach |
| `collected_by` (FK) | references users; nullable, null when uploaded by the guest |  | SYS (acting user) | RESTRICTED-IDENTITY | System | — |
| `retention_until` | date; nullable; from this day its deletion may be proposed (Q8, Q17) |  | SYS: checkout plus 30 days | RESTRICTED-IDENTITY | System, when its file comes | From this day its deletion may be proposed; a Super Admin approves it (Q17) |
| `erased_at` | timestamp (UTC); nullable; its file is off the disk and its last characters read XXXX (D-394) |  | SYS when SA agrees that it goes | RESTRICTED-IDENTITY | System | Its file leaves the restricted store and the last characters read XXXX (AC-27.2, D-394) |
| `deletion_approved_by` (FK) | references users; nullable; who agreed that it goes, set with erased_at and never without (Q17) |  | SYS | RESTRICTED-IDENTITY | With erased_at, and never without it | Whoever agreed (Q17) |

### `document_access_links`

Created at stage: **System on share** · Default editor: SYS on share; the creator or SA may revoke · Default visibility: INTERNAL

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `document_id` (FK) | references see data model |  | SYS on share; the creator or SA may revoke | INTERNAL | At creation | — |
| `token_hash` | string, up to 255 characters |  | SYS | SECRET | At creation | — |
| `expires_at` | default 15 minutes; never more than 24 hours |  | SYS | INTERNAL | System | Refused after expiry |
| `max_downloads` | integer, 1 or more |  | SYS on share; the creator or SA may revoke | INTERNAL | Optional | — |
| `download_count` | system counter |  | SYS | INTERNAL | Optional | — |
| `created_by` (FK) | references users |  | SYS (acting user) | INTERNAL | At creation | — |
| `revoked_at` | timestamp (UTC) |  | Creator; SA | INTERNAL | System | — |

---

## 16. Module O — Checklists, closure and feedback

### `checklist_templates`

Created at stage: **Configuration** · Default editor: SA · Default visibility: INTERNAL · Assumptions: D-401

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `template_key` (unique) | lowercase snake_case; unique; function_readiness, project_closure |  | SA | INTERNAL | At creation | — |
| `entity_type` | one of the listed options | function, project | SA | INTERNAL | At creation | — |
| `name` | string, up to 255 characters |  | SA | INTERNAL | At creation | — |
| `items_json` | ordered items with title, isRequired, ownerName and minutesBefore; 60 at most, no two of one name |  | SA | INTERNAL | At creation | — |
| `is_active` | true or false |  | SA | INTERNAL | Optional | — |

### `checklists`

Created at stage: **Execution preparation** · Default editor: PM (a); HL (a); SA · Default visibility: INTERNAL · Assumptions: D-401

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects |  | PM (a); HL (a); SA | INTERNAL | At creation | — |
| `template_id` (FK) | references checklist_templates |  | SYS | INTERNAL | Optional | — |
| `entity_type` | one of the listed options | function, project | PM (a); HL (a); SA | INTERNAL | At creation | — |
| `function_id` (FK) | a function of the same wedding; one list each |  | PM (a); HL (a); SA | INTERNAL | When entity_type is function | — |

### `checklist_items`

Created at stage: **From the template, or added** · Default editor: PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) · Default visibility: INTERNAL · Assumptions: P-8 (Q10), D-401

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `checklist_id` (FK) | references checklists |  | PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) | INTERNAL | At creation | — |
| `item_key` | closing items only, one of core's closingKey, once on a list: what is checked against the data (data-model §17, D-427) |  | SYS | INTERNAL | Optional | — |
| `title` | string, up to 160 characters |  | PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) | INTERNAL | At creation | — |
| `position` | integer, 0 or more |  | PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) | INTERNAL | Optional | — |
| `is_required` | true or false |  | PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) | INTERNAL | At creation | Only SA makes a required check optional or takes it away |
| `owner_user_id` (FK) | on the wedding's team, with a role that reads checks; not with owner_name |  | PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) | INTERNAL | Optional | — |
| `owner_name` | string, up to 120 characters; not with owner_user_id |  | PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) | INTERNAL | Optional | — |
| `due_at` | timestamp (UTC); takes the place of minutes_before |  | PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) | INTERNAL | Optional | Past it and open, the check is late |
| `minutes_before` | minutes, 0 or more; from the template |  | System | INTERNAL | Optional | — |
| `status` | one of the listed options | pending, blocked, done, not_applicable | PM (a); HL (a); CD (a); VC (a); RG (a); SA | INTERNAL | At creation | Per §7; the function's readiness_status follows |
| `blocked_reason` | string, up to 1,000 characters |  | PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) | INTERNAL | When status is blocked | — |
| `completed_by` (FK) | references users; nullable |  | SYS | INTERNAL | When status is done | — |
| `completed_at` | when it really happened, never in the future |  | SYS | INTERNAL | When status is done | — |
| `version` | integer, 0 or more |  | SYS | INTERNAL | Optional | Goes up by one with each change |
| `exception_status` | string, up to 255 characters; nullable enum asked / allowed / refused / ended |  | PM (a), HL (a), CD (a), VC (a), RG (a), SA ask; SA answers; SYS ends it | INTERNAL | Optional | Per §7; allowed with time left, the check holds nothing up |
| `exception_reason` | string, up to 1,000 characters |  | Whoever asks | INTERNAL | With an exception | — |
| `exception_cover` | string, up to 1,000 characters |  | Whoever asks | INTERNAL | With an exception | — |
| `exception_until` | timestamp (UTC), in the future; null for a closing item (D-427) |  | Whoever asks; SA with the answer | INTERNAL | With an exception of a function's check | — |
| `exception_asked_by` (FK) | references users; nullable |  | SYS | INTERNAL | System | — |
| `exception_asked_at` | timestamp (UTC); nullable |  | SYS | INTERNAL | With an exception | — |
| `exception_answer` | string, up to 1,000 characters |  | SA | INTERNAL | Once it is answered | — |
| `exception_answered_by` (FK) | references users; nullable |  | SYS | INTERNAL | System | — |
| `exception_answered_at` | timestamp (UTC); nullable |  | SYS | INTERNAL | Once it is answered | — |
| `exception_open` | uuids; what of a closing item was open when somebody asked |  | PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15) | INTERNAL | Optional | — |
| `done_with_item_id` (FK) | only of a done check |  | SYS | INTERNAL | Optional | The production item whose test ticked it |

### `client_feedback`

Created at stage: **Closure (client)** · Default editor: CO, CA · Default visibility: CLIENT · Assumptions: A-24 (Q24), D-428 · one row per wedding and person, written once and never changed; each of the family reads their own, the team reads all of them

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects |  | CO, CA | CLIENT | At creation | — |
| `submitted_by_user_id` (FK) | references users |  | SYS | CLIENT | System | — |
| `overall_rating` | integer 1 to 5 |  | CO, CA | CLIENT | At creation | Tells the team of the wedding that they answered |
| `comments_text` | string, up to 2,000 characters |  | CO, CA | CLIENT | Optional | — |
| `consent_to_publish` | false unless they ticked it |  | CO, CA | CLIENT | Optional | AMPM may quote it, without their names |
| `submitted_at` | timestamp (UTC) |  | SYS | CLIENT | System | — |

### `wedding_galleries`

Created at stage: **Closure** · Default editor: PM (a); SA · Default visibility: CLIENT · Assumptions: D-428 · at most one row per wedding, changed only while it is in closure; AMPM stores none of the photos; the line beside the link has up to 200 characters

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `project_id` (FK) | references wedding_projects; unique |  | PM (a); SA | CLIENT | At creation | — |
| `url` | an https address without a name or password in it, up to 2,048 characters |  | PM (a); SA | CLIENT | At creation | The first one tells the family that their photos are ready |
| `note` | string, up to 255 characters; nullable |  | PM (a); SA | CLIENT | Optional | — |

### `wedding_archivings`

Created at stage: **Closure** · Default editor: SYS · Default visibility: INTERNAL · Assumptions: A-23 (Q23), D-429 · at most one row per wedding, written only once its family read it to the end; the last of each kind, whole or not at all

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | INTERNAL | System | — |
| `project_id` (FK) | references wedding_projects; unique |  | SYS | INTERNAL | At creation | — |
| `asked_by` (FK) | references users; nullable, who asked to archive it |  | SYS (acting user) | INTERNAL | System | The PM (a) or the SA; tells the Super Admins, once per asking |
| `asked_at` | timestamp (UTC); nullable |  | SYS (when the action happens) | INTERNAL | System | — |
| `refused_by` (FK) | references users; nullable, the Super Admin who said not yet |  | SYS (acting user) | INTERNAL | System | The SA; tells whoever asked, with why, and takes the asking away |
| `refused_at` | timestamp (UTC); nullable |  | SYS (when the action happens) | INTERNAL | System | — |
| `refused_reason` | string, 1 to 255 characters |  | SA | INTERNAL | Optional | — |
| `again_by` (FK) | references users; nullable, the Super Admin who let its family read it again |  | SYS (acting user) | INTERNAL | System | The SA; puts back those of the family whom archiving took off, moves client_access_until and tells them |
| `again_at` | timestamp (UTC); nullable |  | SYS (when the action happens) | INTERNAL | System | — |
| `again_reason` | string, 1 to 255 characters; never shown to the family |  | SA | INTERNAL | Optional | — |

---

## 17. Module P — Public website content (dormant)

### `cms_pages`

Created at stage: **Configuration** · Default editor: SA; SM · Default visibility: PUBLIC when published · Assumptions: A-12 (Q12)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | PUBLIC when published | System | — |
| `slug` (unique) | lowercase letters, digits and hyphens; unique; home, how_it_works, services, about, contact |  | SA; SM | PUBLIC when published | At creation | — |
| `title` | string, up to 255 characters |  | SA; SM | PUBLIC when published | At creation | — |
| `status` | one of the listed options | draft, published | SA; SM | PUBLIC when published | At creation | published renders on the website; audited |
| `sections_json` | valid JSON matching the page template schema |  | SA; SM | PUBLIC when published | At creation | — |
| `seo_title` | up to 60 characters |  | SA; SM | PUBLIC when published | Optional | — |
| `seo_description` | up to 160 characters |  | SA; SM | PUBLIC when published | Optional | — |
| `published_at` | timestamp (UTC) |  | SYS (when the action happens) | PUBLIC when published | System | — |

### `cms_showcase_items`

Created at stage: **Content** · Default editor: SA; SM · Default visibility: PUBLIC when is_published · Assumptions: A-12 (Q12), GP-20

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | PUBLIC when is_published | System | — |
| `title` | string, up to 255 characters |  | SA; SM | PUBLIC when is_published | At creation | — |
| `description` | text, up to 10,000 characters |  | SA; SM | PUBLIC when is_published | Optional | — |
| `media_asset_id` (FK) | references media_assets |  | SA; SM | PUBLIC when is_published | At creation | — |
| `destination_id` (FK) | references destinations; nullable |  | SA; SM | PUBLIC when is_published | Optional | — |
| `hotel_id` (FK) | references hotels; nullable |  | SA; SM | PUBLIC when is_published | Optional | — |
| `source_project_id` (FK) | references wedding_projects; nullable, consent (GP-20) |  | SA; SM | PUBLIC when is_published | Optional | Consent record for wedding media |
| `is_published` | true only when the media rights are owned, licensed or consent_obtained |  | SA; SM | PUBLIC when is_published | At creation | Audited |
| `sort_order` | integer, 0 or more; unique within its parent |  | SA; SM | PUBLIC when is_published | At creation | — |

---

## 18. Module Q — Live chat

### `conversations`

Created at stage: **Any (client or staff opens a chat)** · Default editor: CR opens; SM, PM (a), HT, RG (a), HL (a), SA handle · Default visibility: CLIENT · Assumptions: A-20 changed (Q20)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `account_id` (FK) | references client_accounts |  | CR opens; SM, PM (a), HT, RG (a), HL (a), SA handle | CLIENT | At creation | — |
| `project_id` (FK) | references wedding_projects; nullable, the wedding it is about; none for a client on no wedding |  | CR opens; SM, PM (a), HT, RG (a), HL (a), SA handle | CLIENT | Optional | — |
| `subject` | string, up to 255 characters |  | CR opens; SM, PM (a), HT, RG (a), HL (a), SA handle | CLIENT | At creation | — |
| `status` | one of the listed options | open, waiting_on_client, closed | CR opens; SM, PM (a), HT, RG (a), HL (a), SA handle | CLIENT | At creation | open and waiting_on_client surface on the team dashboard; closed after inactivity per configuration |
| `assigned_user_id` (FK) | references users; nullable |  | SA; the handling team | CLIENT | Optional | Assignee notified in real time |
| `last_message_at` | timestamp (UTC) |  | SYS | CLIENT | System | — |
| `closed_at` | timestamp (UTC) |  | SYS (when the action happens) | CLIENT | System | — |

### `messages`

Created at stage: **Any** · Default editor: Sender · Default visibility: CLIENT · Assumptions: A-20 changed (Q20)

| Field | Type and validation | Options | Edited by | Visibility | Required | Automation and report impact |
|---|---|---|---|---|---|---|
| `id` (PK) | UUID v7, generated |  | SYS | CLIENT | System | — |
| `conversation_id` (FK) | references see data model |  | Sender | CLIENT | At creation | — |
| `sender_type` | one of the listed options | client, staff, system | Sender | CLIENT | At creation | — |
| `sender_id` | references users or the client representative per sender_type |  | SYS (acting user) | CLIENT | System | — |
| `body` | text, up to 4,000 characters |  | Sender | CLIENT | At creation | — |
| `attachment_document_id` (FK) | references documents; nullable |  | Sender | CLIENT | Optional | — |
| `client_request_id` (FK) | only on a client's message; unique |  | Staff who may change the conversation, once | CLIENT | Optional | Creates the request with this message as its description, and a system line in the thread |
| `read_at` | timestamp (UTC) |  | SYS | CLIENT | System | Read receipts per side |

