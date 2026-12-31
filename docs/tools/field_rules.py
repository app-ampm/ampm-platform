"""Field rules for docs/tools/field_matrix_build.py.

One entry per table in docs/data-model.md. Role codes follow permission-matrix.md §2; visibility classes follow
permission-matrix.md §4; assumption ids follow data-model.md §0 (A-n) and permission-matrix.md §0 (P-n), each of
which cites its audit question (Q-n).

T(stage, editor, default_class, required, required_label, assumptions, table_class, note, **field_overrides)
F(editor, required, validation, validation_extra, automation, visibility)
"""


def F(**kw):
    return {k: v for k, v in kw.items() if v is not None}


def T(stage, editor, default_class="INTERNAL", required=(), required_label="At creation", assumptions="",
      table_class=None, note="", **fields):
    return dict(stage=stage, editor=editor, default_class=default_class, required=list(required),
                required_label=required_label, assumptions=assumptions, table_class=table_class, note=note,
                fields=fields)


SYS = "SYS"
TABLES = {}

# ---------------------------------------------------------------- Module A — identity, access, administration
TABLES["users"] = T(
    "Account setup", "SA; SM and PM (a) for client logins", "INTERNAL",
    required=["user_type", "name", "email", "status"], assumptions="A-13 (Q13), P-6 (Q13)",
    user_type=F(validation="one of the listed options; fixed at creation"),
    email=F(validation="valid email address, stored lowercase; unique", automation="Invite or activation email on creation"),
    phone=F(validation="E.164 format, default +91; required when OTP is enabled"),
    status=F(automation="disabled or locked refuses sign-in at once and revokes sessions"),
    mfa_enabled=F(editor="SYS; must be true for staff before first sign-in", required="At creation for staff"),
    last_login_at=F(editor=SYS, automation="Inactive accounts reported for review"),
    # AMPM's own sign-in (D-142): credentials never leave the API.
    password_hash=F(editor=SYS, visibility="SECRET", validation="Argon2id PHC string; 12 to 128 character passwords"),
    totp_secret_enc=F(editor=SYS, visibility="SECRET", validation="AES-256-GCM under AUTH_ENCRYPTION_KEY",
                      automation="Sealed again with the new key after that one is changed (D-480)"),
    totp_pending_enc=F(editor=SYS, visibility="SECRET", automation="Cleared when the authenticator is confirmed"),
    failed_codes=F(editor=SYS, automation="Twenty wrong codes in a row lock the account; only a correct code clears it"),
    welcomed_at=F(editor=SYS, automation="The welcome on a new colleague's Home goes, on every device (D-476)"),
)
TABLES["roles"] = T("Configuration", "SA", required=["role_key", "name"],
                    is_system=F(automation="System roles cannot be deleted or renamed"))
TABLES["permissions"] = T("Configuration", "SA", required=["permission_key"],
                          permission_key=F(validation="module.resource.action with optional :assigned or :own suffix; unique"))
TABLES["role_permissions"] = T("Configuration", "SA", required=["role_id", "permission_id"], note="unique pair",
                               role_id=F(automation="Change recomputes effective permissions; audited"))
TABLES["user_roles"] = T("Configuration", "SA", required=["user_id", "role_id"], note="unique pair",
                         role_id=F(automation="Change recomputes effective permissions; audited"))
TABLES["grantable_capabilities"] = T(
    "Configuration", SYS, required=["capability_key", "module", "resource", "action", "scope", "label"],
    note="code-generated from packages/policy capabilities.json (D-036); not hand-edited",
    capability_key=F(validation="module.resource.action:scope, with #<condition-signature> when conditioned; unique"),
    is_escalation_locked=F(automation="Escalation-locked capabilities are never offered to a custom role"),
)
TABLES["permission_sets"] = T("Configuration", "SA", required=["set_key", "name"],
                              is_system=F(automation="System sets cannot be deleted or renamed"))
TABLES["role_grants"] = T("Configuration", "SA", required=["role_id", "grantable_capability_id"], note="unique pair",
                          role_id=F(automation="Change recomputes effective permissions; audited; revokes sessions"))
TABLES["permission_set_grants"] = T("Configuration", "SA",
                                    required=["permission_set_id", "grantable_capability_id"], note="unique pair")
TABLES["role_permission_sets"] = T("Configuration", "SA", required=["role_id", "permission_set_id"], note="unique pair",
                                   role_id=F(automation="Change recomputes effective permissions; audited; revokes sessions"))
TABLES["project_members"] = T(
    "Project setup", "SA; PM (a); SM for client members", "CLIENT",
    required=["project_id", "user_id", "project_role", "status"], assumptions="A-5 (Q5), P-2 (Q5)",
    note="unique on project_id and user_id",
    project_role=F(automation="Drives project-scoped permissions; change audited"),
    can_view_finance=F(automation="Gates the client finance serialisers (P-2)"),
    can_approve=F(automation="Gates approval decisions and vendor selections"),
    can_read_identity=F(editor="SA", visibility="INTERNAL", validation="only for a role that opens identity documents once it is let: RG (P-5)",
                        automation="Opens the guests' identity documents on this wedding from the next request; reset when they leave the team; audited (D-392)"),
    status=F(automation="removed revokes access at once, and ends a representative's sign-in unless it is the client's own "
                        "or another wedding needs it (D-309); set for the family as a Super Admin archives the wedding after client_access_until (A-23, D-429)"),
    archived_at=F(editor=SYS, visibility="INTERNAL", automation="Set as the wedding is archived, so that exactly those are put back when its family may read it again (D-429)"),
)
TABLES["auth_tokens"] = T(
    "System", SYS, required=["user_id", "purpose", "token_hash", "expires_at"], assumptions="A-13 (Q13)",
    expires_at=F(editor=SYS, validation="invite 7 days; password reset 1 hour; OTP 5 minutes; the website's way into a demo 10 minutes (D-442); "
                                         "calendar link 90 days after it was last asked for (D-341)", required="System"),
    used_at=F(automation="Single use; a used token is refused. A calendar link is used many times: set when it is ended (D-341)"),
)
TABLES["user_recovery_codes"] = T(
    "System", SYS, required=["user_id", "code_hash"], assumptions="A-13 (Q13), D-142",
    code_hash=F(visibility="SECRET",
                validation="HMAC-SHA256 of the normalised code; ten issued when the authenticator is confirmed"),
    key_number=F(editor=SYS, validation="1 or higher: the number of the encryption key the code is hashed with (D-480)"),
    used_at=F(automation="Single use; a used code is refused"),
)
TABLES["notifications"] = T(
    "System", SYS, "Recipient only", required=["recipient_type", "recipient_id", "channel", "template_key", "status"],
    assumptions="A-11 (Q11)",
    status=F(editor=SYS, automation="Delivery webhooks update the status; failed sends retry per channel policy"),
    provider_ref=F(validation="provider message identifier"),
    # D-188 §5: someone outside AMPM, such as a hotel's contact; the address lives only while the row is queued.
    recipient_id=F(validation="references users (user), the guest token (guest), or the record the message is "
                              "about, such as a hotel_info_requests row (external)"),
    recipient_address=F(editor=SYS, visibility="RESTRICTED-CONTACT", required="System, for recipient_type external",
                        validation="an email address for email, an E.164 mobile for SMS; set for, and only for, an "
                                   "external recipient",
                        automation="Cleared with data when the row leaves queued: sent, failed, or dead-lettered "
                                   "(failPermanently); never in a view, and no feed lists an external row"),
    reply_to=F(editor=SYS, visibility="INTERNAL", validation="valid email address",
               automation="The email's Reply-To (hotel-form email: configurations hotel_form.policy replyTo); "
                          "cleared with data when the row leaves queued"),
)
TABLES["notification_preferences"] = T("User self-service", "Owner user", "Owner only",
                                       required=["user_id", "event_type", "channel", "enabled"])
TABLES["audit_events"] = T(
    "System", "SYS (append-only; never updated or deleted)",
    required=["actor_type", "action", "entity_type", "entity_id", "occurred_at"],
    before_json=F(validation="valid JSON; restricted and secret fields masked before storage; a hotel-form "
                             "contributor's image keeps only ids, changed field names and masked values (D-189)"),
    after_json=F(validation="valid JSON; restricted and secret fields masked before storage; a hotel-form "
                            "contributor's image keeps only ids, changed field names and masked values (D-189)"),
    project_id=F(validation="references wedding_projects; denormalised", automation="Project-scoped history for PM (a)"),
    occurred_at=F(editor=SYS, required="System"),
    # D-189 §6: a hotel-form contributor is no users row, so their events say who acted here.
    actor_ref=F(editor=SYS, required="System, for a hotel-form contributor (actor_type guest_token)",
                validation="hir:<requestId>/person:<personId>, or hir:<requestId>/challenge:<challengeId> before a "
                           "person exists; record ids only",
                automation="Null for staff and the System (CHECK audit_events_actor_ref_guest_only); on every "
                           "monthly partition, and inherited by each one created later"),
)
TABLES["configurations"] = T(
    "Configuration", "SA", required=["config_key", "value_json", "scope"],
    value_json=F(validation="valid JSON matching the schema registered for config_key",
                 automation="Takes effect on the next job run or request; change audited"),
    scope_id=F(validation="references wedding_projects when scope is project"),
)
# D-181: a staff hotel import (hotels, rooms, venues or rates) keeps no file; its preview stores the planned rows, values
# included, in plan_json until it is imported by its job id, superseded or expired (24 hours).
TABLES["import_jobs"] = T(
    "Any (import)", "SA; HT (hotels, rooms, venues and rates); VC (vendors); RG and PM (a) (guests)",
    required=["import_type", "status"], assumptions="A-9 (Q9), GP-22, D-181, D-184",
    import_type=F(validation="one of the listed options; the staff hotel imports store their kind as hotels, "
                             "hotel_rooms, hotel_venues or hotel_rates"),
    file_document_id=F(required="At creation for guest and vendor imports; null for the staff hotel imports, which "
                                "keep no file (D-181)"),
    status=F(automation="Staff hotel imports (D-181): a preview is stored validating, or failed when no row is valid; "
                        "importing it by its id, by its uploader within 24 hours and once, makes it applied, and a "
                        "newer preview of the kind by the same uploader supersedes it. Guest and vendor imports "
                        "validate in a worker. applied writes rows plus audit events; failed keeps the error report"),
    row_count=F(editor=SYS),
    error_report_json=F(editor=SYS,
                        validation="valid JSON; for the staff hotel imports the report without values: counts, "
                                   "refusals, and each row's outcome with the names of the fields it changes"),
    plan_json=F(editor=SYS, required="System, on a hotel import preview with a valid row",
                visibility="RESTRICTED-NOTES (a hotel import preview's values, internal notes included; never returned)",
                validation="valid JSON: the preview's planned rows with their values, and each target's version token "
                           "(a SHA-256 of its compared values, never updated_at)",
                automation="Read only by the import of its preview, which refuses a row whose target's token moved "
                           "(changed since preview); cleared on import, when a newer preview supersedes it, when an "
                           "import finds it expired, and daily once older than 24 hours"),
    project_id=F(validation="references wedding_projects; required when import_type is guests", required="At creation for guest imports"),
)
TABLES["sessions"] = T(
    "System", SYS, required=["user_id", "token_id", "idle_timeout_minutes", "last_seen_at"],
    assumptions="D-033; security.md server-side sessions",
    token_id=F(editor=SYS, validation="the access token's jti; unique per session", required="System"),
    idle_timeout_minutes=F(editor=SYS, automation="Staff 720, client 43200, from configurations session.idle_timeouts"),
    last_seen_at=F(editor=SYS, automation="Advanced on each authenticated request"),
    revoked_at=F(editor=SYS, automation="Set on sign-out or a role or membership change; idle is enforced against last_seen_at, not written"),
)

TABLES["push_tokens"] = T(
    "System", SYS, "Not shown", required=["user_id", "token", "platform", "registered_at"],
    assumptions="D-245",
    token=F(editor=SYS, visibility="Not shown", validation="Expo's token of the phone app; unique; never logged, never in a view",
            automation="Moves to whoever registers the phone last; deleted when Expo says the app is gone"),
    session_id=F(automation="The session it was registered on; null once that row is reaped"),
    registered_at=F(automation="Set each time the phone registers"),
)
TABLES["push_tickets"] = T(
    "System", SYS, "Not shown", required=["ticket_ref", "push_token_id", "sent_at"],
    assumptions="D-245",
    note="deleted once its receipt is read",
    ticket_ref=F(validation="Expo's id of an accepted push; unique"),
)

TABLES["job_runs"] = T(
    "Operational", SYS, required=["job_name", "idempotency_key", "status"],
    note="append-only; the recorded outcome of a background job run (D-047)",
    idempotency_key=F(validation="unique within the job; correlates a retry to its attempts"),
    status=F(automation="running then succeeded or failed; alerts on failure or stale age"),
    finished_at=F(automation="Set when the run ends"),
)
TABLES["retention_proposals"] = T(
    "Operational", SYS, "INTERNAL", required=["kind", "status", "goes_on", "item_count"],
    assumptions="A-17 (Q8, Q17)",
    note="nothing kept long enough goes without a row here that says who agreed (D-395); read and answered by SA alone",
    project_id=F(required="With kind identity_documents or guests", validation="references wedding_projects"),
    lead_id=F(required="With kind leads", validation="references leads"),
    status=F(editor="SYS; SA approves or keeps", validation="open, kept, approved, lapsed; one open for each wedding and kind, or lead"),
    goes_on=F(automation="A reminder to SA once a week from the day after, while it is open"),
    decided_by=F(required="With status kept or approved", validation="the database refuses either without it"),
    decided_at=F(required="With decided_by"),
    kept_until=F(editor="SA", required="With status kept", validation="30, 90, 180 or 365 days from the answer", automation="Proposed again from this day"),
    kept_reason=F(editor="SA", required="With status kept", validation="up to 300 characters"),
    finished_at=F(automation="Set once all of it is gone; until then the daily job tries again"),
    erased_count=F(required="With finished_at"),
)
TABLES["provider_key_sets"] = T(
    "Configuration", SYS, "INTERNAL", required=["set_key", "sealed", "shown_json", "updated_by"],
    note="one row per provider, pasted by SA alone on the Developer page, tried first, and never answered (D-436)",
    set_key=F(validation="email, payments, sms, whatsapp or expo; unique"),
    sealed=F(visibility="SECRET", validation="AES-256-GCM under a key of its own, derived from AUTH_ENCRYPTION_KEY", automation="In use at once by the API and the worker, before the server's own settings"),
    shown_json=F(validation="a secret by its last four characters; anything else whole"),
)
TABLES["update_jobs"] = T(
    "Operational", SYS, "INTERNAL", required=["kind", "status", "requested_by"],
    note="asked for by SA alone on the Developer page and done by the helper on the server, one at a time (D-437)",
    kind=F(editor="SA", validation="release, roll_back, app_update, app_build"),
    commit=F(validation="40 characters of 0-9a-f; on the main branch, with its tests passed"),
    message=F(editor="SA", required="With kind app_update", validation="string, 1 to 200 characters"),
    platform=F(editor="SA", required="With kind app_build", validation="ios or android"),
    problem=F(required="With status failed", validation="string, up to 500 characters"),
    finished_at=F(required="With status done or failed"),
)
TABLES["server_reports"] = T(
    "Operational", SYS, "INTERNAL", required=["server_key"],
    note="one row, written by the helper on the server and read by SA alone (D-437)",
    asked_at=F(editor="SA", automation="The helper looks at once instead of within minutes"),
)

# ---------------------------------------------------------------- Module B — CRM, subscriptions, commercial
TABLES["lead_sources"] = T("Configuration", "SA", required=["source_key", "name"])
TABLES["leads"] = T(
    "Lead", "SM; SA; SYS from the public enquiry form", required=["source_id", "status", "name"],
    assumptions="A-12 (Q12), GP-39 consent (Q17)",
    email=F(validation="valid email address, stored lowercase", required="At creation from the website; by hand, email or phone"),
    phone=F(validation="E.164 format, default +91", required="At creation by hand, email or phone; optional from the website"),
    consent_marketing=F(required="At creation from the form", automation="Marketing messages suppressed when false"),
    requested_demo=F(automation="From the website's form, a code goes to the mobile and email, and the right one opens the demo (D-442)"),
    contact_confirmed_at=F(editor=SYS, automation="Set when the code sent to them comes back right; emptied when Sales changes the mobile or email (D-442)"),
    contact_confirmed_by=F(editor=SYS, required="System, with contact_confirmed_at", validation="one of the listed options"),
    owner_user_id=F(editor="SM; SA", required="Before status contacted, except where the demo opened by itself (D-442)",
                    automation="Owner receives follow-up reminders"),
    converted_account_id=F(editor=SYS, automation="Set on conversion; the lead becomes read-only"),
    status=F(automation="Lead funnel report (SPEC §9); converted creates the client account"),
    guest_estimate=F(automation="Carried into the account and project"),
    closed_reason=F(required="Before status closed"),
    consent_notice_version=F(editor=SYS, validation="string, up to 32 characters",
                             automation="Captured with consent; a notice change never alters a historical lead (AC-27.1)"),
    duplicate_of_lead_id=F(editor=SYS, validation="references leads",
                           automation="Set when an enquiry matches an existing lead or account; flagged for a Sales merge, never auto-merged (AC-01.6)"),
    closed_at=F(editor=SYS, required="System, with status closed", automation="Its keeping time counts from this day (AC-27.3, D-395)"),
    erased_at=F(editor="SYS when SA agrees that it goes", validation="the database refuses one that still says who it was from",
                automation="The name reads Erased, and contacts, wishes and calls are emptied; its source and days stay for the reports (AC-27.3, D-395)"),
)
TABLES["demo_requests"] = T(
    "Lead", SYS, required=["lead_id", "code_hmac", "code_expires_at"], assumptions="U-1 (Q3), D-442",
    phone=F(validation="E.164 format, any country", automation="Emptied once the code is typed, or an hour after the request"),
    email=F(validation="valid email address, stored lowercase", automation="Emptied once the code is typed, or an hour after the request"),
    code_hmac=F(visibility="SECRET", validation="HMAC-SHA256 of the request and its code; the code itself is kept nowhere"),
    attempts=F(automation="A fifth wrong try burns the code"),
    codes_sent=F(automation="Three codes at most; then the form is sent again"),
    confirmed_at=F(automation="Opens the demo and confirms the lead's contact"),
    sales_told_at=F(automation="Sales is told once, 15 minutes after a request whose demo has not opened"),
)
TABLES["lead_activities"] = T(
    "Lead", "SM; SA", required=["lead_id", "activity_type", "occurred_at", "user_id"], assumptions="AM-15",
    occurred_at=F(editor="SM; SA", required="At creation"),
    next_follow_up_at=F(editor="SM; SA", automation="Reminder to the lead owner at that time; cleared when a later activity answers it (D-268)"),
    follow_up_reminded_at=F(editor=SYS, visibility="INTERNAL", required="System", automation="Set when the reminder is sent (D-268)"),
    questionnaire_json=F(required="When activity_type is questionnaire"),
    user_id=F(editor="SYS (acting user)", required="System"),
)
TABLES["client_accounts"] = T(
    "Conversion", "SM; SA; FA (billing fields)", "CLIENT", required=["name", "status"], assumptions="A-28 (AM-8), P-3 (Q4)",
    is_demo=F(editor="SM; SA", visibility="INTERNAL", validation="true or false; fixed at creation",
              automation="Scopes every query for demo users (A-28); demo data reset on schedule"),
    billing_name=F(visibility="RESTRICTED-BANK", editor="FA; SA; CO (own)"),
    billing_address=F(visibility="RESTRICTED-BANK", editor="FA; SA; CO (own)"),
    gstin=F(visibility="RESTRICTED-BANK", editor="FA; SA; CO (own)", validation="15-character GSTIN format"),
    primary_contact_user_id=F(editor="SM; SA", required="Before subscription activation"),
    lead_id=F(editor=SYS),
    status=F(automation="suspended refuses sign-in for every user of the account"),
    bride_name=F(editor="SM; SA", validation="string, up to 120 characters",
                 automation="With groom_name given, renames name and couple_names to \"Bride & Groom\" (D-158)"),
    groom_name=F(editor="SM; SA", validation="string, up to 120 characters",
                 automation="With bride_name given, renames name and couple_names to \"Bride & Groom\" (D-158)"),
    bride_father_name=F(editor="SM; SA"),
    groom_father_name=F(editor="SM; SA"),
)
TABLES["account_contacts"] = T(
    "Conversion / project setup", "SM; SA; PM (a); CO", "CLIENT", required=["account_id", "name", "relation"],
    assumptions="A-5 (Q5)",
    is_decision_maker=F(automation="Decision makers are listed on the wedding overview"),
    user_id=F(editor=SYS, validation="references users; set when a login is created for the contact"),
)
TABLES["plans"] = T(
    "Configuration", "SA", "PUBLIC when status is active",
    required=["plan_key", "name", "plan_type", "billing_type", "currency", "status"], assumptions="A-3 (Q3)",
    price_amount=F(validation="numeric(14,2), 0 or more; value set by AMPM, never hard-coded (Q3)", required="Before status active",
                   automation="Shown on the subscription page; charged at purchase"),
    term_days=F(required="Before status active for one_time plans"),
    trial_days=F(automation="Sets trial_ends_at on trial subscriptions"),
    is_demo=F(automation="Demo plans never charge and never grant real data"),
    terms_version=F(required="Before status active"),
    status=F(automation="retired plans stay attached to existing subscriptions"),
)
TABLES["plan_modules"] = T("Configuration", "SA", "PUBLIC", required=["plan_id", "module_key", "access_level"],
                           module_key=F(automation="Resolved into entitlements per request (permission-matrix §3)"))
TABLES["subscriptions"] = T(
    "Subscription", "SM; SA; FA (status); SYS (activation and expiry)", "CLIENT",
    required=["account_id", "plan_id", "status"], assumptions="A-2 (Q2), A-3 (Q3), A-29 (AM-9), GP-1",
    status=F(automation="Activated on payment; expiring and expired by job; entitlements recomputed; records never deleted (GP-1)"),
    starts_at=F(editor="SYS on activation; SA override", required="Before status active"),
    ends_at=F(editor="SYS from the plan term; SA override", required="Before status active",
              automation="Expiry job and notice notifications"),
    trial_ends_at=F(editor="SYS from trial_days", automation="Trial expiry job"),
    auto_renew=F(editor="CO; SM", automation="Recurring billing only (A-3)"),
    activation_source=F(editor=SYS), activated_by_user_id=F(editor="SYS (acting user)"),
    cancel_reason=F(required="Before status cancelled"),
)
TABLES["service_types"] = T("Configuration", "SA", "CLIENT", required=["service_key", "name", "category"])
TABLES["service_agreements"] = T(
    "Engagement", "SM; SA; HT (hotel services); PM (a)", "CLIENT",
    required=["account_id", "service_type_id", "status", "currency"], assumptions="A-4 (Q4), GP-5, GP-27",
    scope_text=F(required="Before status sent"),
    fee_amount=F(validation="numeric(14,2), 0 or more; set by AMPM (Q4)", required="Before status sent",
                 automation="Feeds payment milestones and the client finance summary"),
    fee_structure=F(required="Before status sent"),
    terms_version=F(required="Before status sent"),
    status=F(automation="active grants the service module (permission-matrix §3); completed or cancelled removes it"),
    document_id=F(required="Before status active (signed agreement)"),
    project_id=F(automation="Back-filled when the project is created (GP-27)"),
    hotel_enquiry_id=F(automation="Unblocks paid consultancy work on that enquiry (GP-5)"),
)
TABLES["payment_milestones"] = T(
    "Engagement", "FA; SA", "CLIENT", required=["project_id", "name", "status"], assumptions="GP-6, D-325",
    amount=F(required="Before its invoice goes out", validation="numeric(14,2), above zero; null while it is only the rest",
             automation="Settled by its invoice as that goes out, and locked while it stands"),
    due_date=F(required="Before its invoice goes out", validation="date",
               automation="Settled by its invoice; late is worked out from it in India's day; the family is reminded before and after (SPEC §8)"),
    status=F(editor="SYS from its invoice and what is paid; FA and SA let it go or take that back",
             automation="invoiced when its invoice goes out; paid when what came in covers it"),
    waive_reason=F(visibility="INTERNAL", required="Before status waived"),
    reminded_at=F(editor=SYS, visibility="INTERNAL", automation="Written by each reminder; one by hand a day at most"),
    said_paid_at=F(editor="CR, on an invoice that waits", automation="Tells Finance and stops the reminders; no payment. Cleared by a payment and by the next reminder (D-326)"),
    said_paid_by=F(editor=SYS, visibility="INTERNAL", automation="Whoever of the family said it (D-326)"),
)
TABLES["payments"] = T(
    "Subscription / engagement / vendor payment", "FA; SA; SYS (gateway webhooks)",
    "CLIENT when client_visible; RESTRICTED-FINANCE for outbound rows",
    required=["account_id", "direction", "counterparty_type", "purpose", "amount", "currency", "method", "status"],
    assumptions="A-2 (Q2), A-4 (Q4), GP-17",
    direction=F(validation="inbound for client payments, outbound for vendor and hotel payments"),
    amount=F(validation="numeric(14,2), more than 0", automation="Finance reports; refunds reduce the net"),
    provider=F(editor=SYS, required="When method is gateway"),
    provider_ref=F(editor=SYS, validation="gateway transaction id; unique", required="When method is gateway"),
    reference=F(editor="FA; SA; SM", visibility="RESTRICTED-FINANCE", required="When recorded by hand",
                validation="the bank's reference (UTR, UPI id, cheque number), up to 255 characters; not unique (D-262)"),
    status=F(automation="succeeded activates only the purchased entitlement (SPEC §8) and settles the milestone or invoice it is for (D-325)"),
    paid_at=F(editor="SYS from the gateway; FA for manual records", required="Before status succeeded",
              validation="never a day still to come in India on a manual record (D-262)"),
    refund_of_payment_id=F(validation="references payments; a succeeded payment of a milestone; goes out; refunds together never exceed it (D-325)"),
    client_visible=F(automation="true only for inbound client payments (A-4)"),
)
TABLES["webhook_events"] = T(
    "Operational", SYS, required=["provider", "event_id", "event_type", "provider_ref", "payload", "status"],
    assumptions="feature 8.3", note="raw verified provider webhooks; append-only, no soft-delete, like job_runs",
    event_id=F(validation="the provider's event id; unique per provider"),
    status=F(editor=SYS, automation="received then processed, failed or ignored; a bad signature writes nothing"),
    error=F(editor=SYS, validation="nullable; sanitised"),
    processed_at=F(editor=SYS, validation="nullable until processed"),
)
# TW-80 reconciliation (D-239): the gateway's settlement report, line by line, and what did not agree.
TABLES["gateway_settlement_lines"] = T(
    "Reconciliation", SYS, "RESTRICTED-FINANCE",
    required=["provider", "entity_id", "line_type", "amount", "currency", "report_date"], assumptions="D-239",
    note="fetched by the daily reconciliation job; unique (provider, entity_id); never hard-deleted",
    entity_id=F(validation="the gateway's transaction id; unique per provider"),
    order_id=F(validation="nullable; matched against payments.provider_ref"),
    fee=F(validation="numeric(14,2), nullable; the gateway's charge"),
    tax=F(validation="numeric(14,2), nullable; tax on the fee"),
    report_date=F(validation="the settlement report's India calendar day"),
    payment_id=F(automation="Set when a gateway payment holds the line's order id"),
)
TABLES["reconciliation_items"] = T(
    "Reconciliation", "SYS; FA and SA resolve", "RESTRICTED-FINANCE",
    required=["kind", "status", "detected_at"], assumptions="D-239",
    note="one item per kind for a line and for a payment; never hard-deleted",
    kind=F(editor=SYS, validation="not_in_ampm, differs or not_settled"),
    status=F(automation="open until FA or SA resolves it with a note (audited); cleared when a later settlement answers a not_settled item"),
    resolution_note=F(editor="FA; SA", required="To resolve", validation="3 to 500 characters"),
    resolved_by=F(editor=SYS),
)

# ---------------------------------------------------------------- Module C — hotel intelligence
TABLES["destinations"] = T(
    "Hotel data entry", "HT; SA", "CLIENT", required=["name", "slug", "country", "status"], assumptions="A-12 (Q12)",
    name=F(visibility="CLIENT; PUBLIC when public_visible"), slug=F(visibility="CLIENT; PUBLIC when public_visible"),
    hero_media_id=F(visibility="CLIENT; PUBLIC when public_visible"),
    public_visible=F(automation="Publishes the destination page on the website; audited"),
    # W5 slice 5b: the client's About on CP-03.
    best_season=F(validation="text, up to 2,000 characters; when to go"),
    getting_there=F(validation="text, up to 2,000 characters; how to get there"),
)
# D-178: the hotel information form's fields. Booking terms and name variants are INTERNAL (every staff reader
# of the profile, no client view); the CLIENT ones reach client views only when those views add them (Slice 12).
BOOKING_TERMS = "INTERNAL (booking terms, D-178)"
STAFF_COORDINATES = "INTERNAL (staff-only coordinates, D-178)"
DISTANCE_KM = "numeric(4,1), 0 to 999.9 km, at most one decimal place"
DRIVE_MINUTES = "integer, 0 to 600"
NOT_STATED = "true or false; empty when the hotel has not said"
# D-178, Slice 3: the square feet a hotel publishes are kept and the square metres, canonical for filters, derived by
# one converter in packages/core (sqmFromSqft); every write, staff or import, follows its rule (areaWrite).
SQM_DERIVED = ("Derived when the sq ft is set: round(sq ft × 0.09290304), one converter in packages/core, replacing an "
               "m² sent with it; set alone on a row that stores sq ft, it becomes the published figure and clears the sq ft")
SQFT_DERIVES = "Setting it derives the m² (round(sq ft × 0.09290304)); clearing it leaves the stored m²"
CAPACITY = "integer, 0 to 100,000; one number: a stated range keeps its maximum here and the range in capacity_notes"
STAFF_UNTIL_SLICE_12 = "the D-178 columns reach only the staff views until Slice 12"
TABLES["hotels"] = T(
    "Hotel data entry", "HT; SA", "CLIENT", required=["destination_id", "name", "slug", "status"],
    assumptions="A-9 (Q9), A-28 (AM-8), RK-1, D-178",
    name=F(visibility="CLIENT; PUBLIC when public_showcase"),
    name_aliases_json=F(visibility="INTERNAL (name variants, D-178)",
                        validation="JSON array of up to 20 names, each up to 255 characters, none repeated ignoring case"),
    star_category=F(validation="string, up to 255 characters; a plain rating as its number (5), any other category in "
                               "its own words (5 star deluxe, Heritage) (D-270)"),
    postal_code=F(validation="up to 16 characters; when the destination's country is India, a PIN: 6 digits, "
                             "not starting with 0, spaces ignored"),
    description_client=F(required="Before status active"),
    latitude=F(validation="decimal between -90 and 90, stored to 6 decimal places", visibility=STAFF_COORDINATES),
    longitude=F(validation="decimal between -180 and 180, stored to 6 decimal places", visibility=STAFF_COORDINATES),
    street_view_ref=F(validation="an https Google Maps link, up to 2048 characters; checked like maps_url and never "
                                 "fetched by the server (D-248)"),
    maps_url=F(validation="https Google Maps link (google.com/maps or google.co.in/maps, with or without www; "
                          "maps.google.com or maps.google.co.in, at the root or under /maps; maps.app.goo.gl; "
                          "goo.gl/maps), up to 2,048 characters; no '..' path segment or backslash",
               automation="Stored as given; never fetched or resolved by the server"),
    airport_distance_km=F(validation=DISTANCE_KM), airport_drive_minutes=F(validation=DRIVE_MINUTES),
    railway_distance_km=F(validation=DISTANCE_KM), railway_drive_minutes=F(validation=DRIVE_MINUTES),
    city_centre_distance_km=F(validation=DISTANCE_KM), city_centre_drive_minutes=F(validation=DRIVE_MINUTES),
    status=F(automation="inactive hotels leave search results but stay on existing enquiries and projects"),
    demo_visible=F(automation="Scopes demo search (A-28)"),
    public_showcase=F(automation="Exposes name, destination and hero media on the website only"),
    internal_rating=F(validation="integer 1 to 5"),
    total_rooms=F(validation="integer, 0 to 100,000"),
    total_event_space_sqm=F(validation="integer, 0 to 1,000,000; canonical for the filters", automation=SQM_DERIVED),
    total_event_space_sqft=F(validation="integer, 0 to 10,000,000; as the hotel published it", automation=SQFT_DERIVES),
    wedding_buyout_policy=F(visibility=BOOKING_TERMS, validation="one of the listed options"),
    min_rooms_without_buyout=F(visibility=BOOKING_TERMS, validation="integer, 0 to 10,000"),
    min_nights=F(visibility=BOOKING_TERMS, validation="integer, 1 to 60"),
    parallel_functions=F(visibility=BOOKING_TERMS, validation="one of the listed options"),
    booking_notes=F(visibility=BOOKING_TERMS, validation="text, up to 10,000 characters"),
    cuisines_json=F(validation="JSON array of up to 30 labels, each up to 60 characters, none repeated: options from "
                               "configurations hotel.cuisine_options, or Other"),
    is_pure_vegetarian=F(validation=NOT_STATED), has_separate_veg_kitchen=F(validation=NOT_STATED),
    serves_alcohol=F(validation=NOT_STATED),
    last_verified_at=F(editor=SYS, automation="Recomputed when a verification is recorded, in the same transaction, and "
                                              "by the daily freshness job; drives the freshness label"),
)
TABLES["hotel_contacts"] = T(
    "Hotel data entry", "HT; SA", table_class="RESTRICTED-CONTACT", required=["hotel_id", "name"],
    assumptions="P-3 contact tier, D-178",
    phone=F(validation="E.164 (a + and 8 to 15 digits), stored normalised by core normaliseHotelPhone: spaces, hyphens, "
                       "dots and brackets dropped; a leading 00 read as +; digits alone read as Indian (one leading 0 "
                       "dropped, then 10 digits gain +91, 12 starting 91 gain +, an 11-digit 1800 number gains +91); "
                       "an extension is refused and goes in role_title; a phone equal to the stored one is accepted "
                       "unchanged, so a free-text phone saved before Slice 3 never blocks another edit"),
    is_primary=F(automation="At most one live primary per hotel: making a contact primary, on create or update, demotes "
                            "the current one in the same transaction, audited as its update, and needs the contacts "
                            "update key; the partial unique index hotel_contacts_hotel_live_primary_key backs it, a "
                            "write that loses a race getting 409"),
)
TABLES["hotel_room_categories"] = T(
    "Hotel data entry", "HT; SA", "CLIENT", required=["hotel_id", "name"],
    assumptions="A-27 (AM-5), D-178", note=STAFF_UNTIL_SLICE_12,
    room_count=F(validation="integer, 0 to 100,000; inventory in this category (A-27)",
                 automation="Upper bound for room blocks at this hotel"),
    unit_type=F(validation="one of the listed options; empty when not stated"),
    max_occupancy=F(validation="integer, 1 to 100 per room (A-27) when stated; a database CHECK "
                               "(hotel_room_categories_max_occupancy_at_least_one) refuses 0 or less",
                    automation="Upper bound for occupants per allocation"),
    size_sqm=F(validation="integer, 0 to 100,000; canonical for the filters", automation=SQM_DERIVED),
    size_sqft=F(validation="integer, 0 to 1,000,000; as the hotel published it", automation=SQFT_DERIVES),
)
TABLES["hotel_venues"] = T(
    "Hotel data entry", "HT; SA", "CLIENT", required=["hotel_id", "name", "venue_type", "setting"],
    assumptions="D-178; decision 11 of the hotel information form plan (capacity meanings)",
    note=STAFF_UNTIL_SLICE_12 + "; venue_type's five new values reach clients now",
    venue_type=F(automation="The client views carry it: a new value is a client contract change, so the API and the "
                            "web bundle deploy back to back; pickers order the types themselves, Other last"),
    setting=F(required="At creation (through the API; a venue written without one, by the previous image or a direct "
                       "insert, or with one its is_indoor contradicts, reads it from is_indoor)",
              automation="Sets is_indoor in the same write: true only for indoor, so a semi-open venue reads as "
                         "outdoor to clients until Slice 12"),
    is_indoor=F(editor=SYS, required="System",
                automation="Set from setting on every write, true only for indoor; no request carries it; the client "
                           "views read it until Slice 12"),
    area_sqm=F(validation="integer, 0 to 1,000,000; canonical for the filters", automation=SQM_DERIVED),
    area_sqft=F(validation="integer, 0 to 10,000,000; as the hotel published it", automation=SQFT_DERIVES),
    length_m=F(validation="numeric(6,2), 0 to 2,000 metres, at most two decimal places"),
    width_m=F(validation="numeric(6,2), 0 to 2,000 metres, at most two decimal places"),
    ceiling_height_m=F(validation="numeric(6,2), 0 to 100 metres, at most two decimal places"),
    capacity_banquet=F(validation=CAPACITY, validation_extra='labelled "Seated (dinner at round tables)" (decision 11)',
                       automation="Compared with function guest_estimate; mismatch flagged"),
    capacity_theatre=F(validation=CAPACITY, validation_extra='labelled "Theatre (rows of chairs)" (decision 11)',
                       automation="Compared with function guest_estimate; mismatch flagged"),
    capacity_reception=F(validation=CAPACITY,
                         validation_extra='labelled "Floating (standing reception or cocktails)" (decision 11)',
                         automation="Compared with function guest_estimate; mismatch flagged"),
    other_layouts_json=F(validation="JSON array of up to 12 layouts, each a name of 1 to 60 characters (none repeated, "
                                    "ignoring case), a maximum (integer, 1 to 100,000) and an optional minimum "
                                    "(1 or more, not above the maximum)"),
    prefunction_area_sqm=F(validation="integer, 0 to 1,000,000", automation=SQM_DERIVED),
    prefunction_area_sqft=F(validation="integer, 0 to 10,000,000; as the hotel published it", automation=SQFT_DERIVES),
    capacity_notes=F(validation="text, up to 1,000 characters; a stated range, such as 600 to 700, whose maximum the "
                                "capacity keeps"),
)
TABLES["hotel_rate_cards"] = T(
    "Hotel data entry", "HT; SA", "CLIENT", required=["hotel_id", "name", "valid_from", "valid_to", "currency", "status"],
    assumptions="A-9 (Q9), GP-8",
    status=F(automation="verified requires a verification row; stale set by job after the configured age; stale cards are never shown as confirmed (SPEC §12)"),
    verification_id=F(visibility="INTERNAL", required="Before status verified"),
)
TABLES["hotel_rate_items"] = T(
    "Hotel data entry", "HT; SA", "CLIENT when client_visible and the card is verified",
    required=["rate_card_id", "item_type", "amount", "unit"], assumptions="A-9 (Q9), GP-8",
    amount=F(validation="numeric(14,2), 0 or more", automation="Client sees it with the card's freshness label"),
    min_quantity=F(validation="integer, 0 or more; for example minimum plates"),
    client_visible=F(automation="Hidden items are internal references only"),
)
TABLES["hotel_verifications"] = T(
    "Verification", "HT; SA", "INTERNAL",
    required=["hotel_id", "field_group", "verified_at", "verified_by", "source", "status"],
    assumptions="SPEC §8 stale rule, D-178",
    field_group=F(visibility="CLIENT (freshness label)"),
    verified_at=F(editor="SYS when recorded; HT may backdate with a note", visibility="CLIENT (freshness label)", required="At creation",
                  automation="Recording one recomputes hotels.last_verified_at in the same transaction; the daily job "
                             "compares it with the configured age and sets the freshness label"),
    status=F(visibility="CLIENT (freshness label)", automation="stale set by the daily job; shown as a label"),
    next_due_at=F(editor=SYS, required="System",
                  automation="Set by the server when the verification is recorded: verified_at plus configurations "
                             "hotel.verification_policy maxAgeDays; a request cannot set it"),
)
TABLES["hotel_wedding_references"] = T(
    "Hotel data entry", "HT; SA", "CLIENT when client_visible", required=["hotel_id", "event_year"], assumptions="GP-20 (Q9)",
    client_visible=F(validation="true only when consent_document_id is set", automation="Sharing audited"),
    consent_document_id=F(required="Before client_visible"),
    event_year=F(validation="four-digit year; this year or earlier, in India (D-264)"),
)
TABLES["saved_hotels"] = T(
    "Discovery (client)", "CO, CA, CV (own account); DP (demo); SYS back-fills project_id", "CLIENT",
    required=["account_id", "hotel_id", "saved_by_user_id"], assumptions="GP-10, GP-27", note="unique on account_id and hotel_id",
    project_id=F(automation="Back-filled when a project is created (GP-27)"),
)

# D-188 (Slice 7a): the hotel information form's requests, their links and their history; retention class
# hotel_intake. SM and PM read a request's summary only (permission-matrix §5.3 note).
LIVE_REQUEST = "live means open, submitted, in_review or changes_requested; a soft-deleted request frees it"
TABLES["hotel_info_requests"] = T(
    "Hotel intake", "SA; HT", "INTERNAL",
    required=["reference", "kind", "target", "status", "expires_at", "token_hash", "token_generation",
              "link_issued_at"],
    assumptions="D-188, D-172, D-173",
    note="SM and PM read the summary response model, without the recipient or the events (permission-matrix §5.3)",
    reference=F(editor=SYS, required="System",
                validation="HIR-<year>-<n>: the creation year (UTC) and a number from the sequence "
                           "hotel_info_request_ref_seq, four digits at least; unique",
                automation="Drawn when the request is created; the sequence never resets"),
    kind=F(editor="SA; HT, at creation"),
    target=F(editor="SA; HT, at creation"),
    hotel_id=F(required="At creation for target existing (CHECK hotel_info_requests_existing_has_hotel); set at "
                        "the merge for target new",
               automation="One live request per hotel: partial unique index hotel_info_requests_hotel_live_key; "
                          + LIVE_REQUEST),
    proposed_name=F(required="At creation for target new (CHECK hotel_info_requests_new_has_name)",
                    validation="string, up to 255 characters"),
    proposed_destination_id=F(required="Optional (D-281): when staff do not choose one, the reviewer chooses or "
                                       "adds it at the merge, which refuses a new hotel without one",
                              validation="references destinations"),
    proposed_web_address=F(required="Optional (D-192): staff may not know the hotel's website when they invite it",
                           validation="an http or https address, up to 255 characters, as staff typed it"),
    proposed_web_address_key=F(editor=SYS, required="System, for target new when a website is given; null otherwise",
                               validation="core normaliseWebAddress of proposed_web_address, up to 2,048 characters",
                               automation="One live new-hotel request per key: partial unique index "
                                          "hotel_info_requests_web_address_live_key; " + LIVE_REQUEST),
    switchboard_phone=F(validation="E.164 format, default +91"),
    is_test=F(editor="SA only, at creation",
              automation="Left out of the queue unless asked for, and out of the measures; a test request targets "
                         "a draft hotel or a new hotel only"),
    status=F(automation="Per permission-matrix §7 Hotel information request; each change writes an event and is "
                        "audited; expiry is worked out from expires_at, never stored as a status"),
    expires_at=F(editor="SYS at creation; SA, HT extend it", required="At creation",
                 validation="creation plus linkValidityDays (configurations hotel_form.policy); extended by up to "
                            "maxExtensionDays past the first expiry",
                 automation="The link stops working after it; the queue and the expiry sweeps read it with status"),
    status_only_until=F(editor=SYS, automation="Set at the merge: merged_at plus statusOnlyDays"),
    token_hash=F(validation="SHA-256 of the link's secret (hfl_ and the base64url of 32 random bytes); unique; the "
                            "secret itself is never stored, logged or audited",
                 automation="Replaced at each reissue"),
    token_generation=F(editor=SYS, required="System", validation="integer, 1 or more",
                       automation="Plus 1 at each reissue; sessions opened with an older generation end"),
    link_issued_at=F(editor=SYS, required="System", automation="Set at creation and at each reissue"),
    link_emailed_at=F(editor=SYS, automation="Set when the link email is queued to recipient_email"),
    recipient_name=F(visibility="RESTRICTED-CONTACT", validation="string, up to 255 characters, as AMPM entered it"),
    recipient_email=F(visibility="RESTRICTED-CONTACT",
                      automation="The only address the link and the hotel's later emails go to"),
    prefill_mode=F(editor=SYS, automation="none in version 1: the form shows nothing from the catalogue"),
    revision=F(editor=SYS, required="System", automation="Plus 1 at each submit"),
    submitted_by_person_id=F(editor=SYS, validation="references hotel_info_request_people (foreign key from Slice 7b)"),
    reviewer_user_id=F(editor="SYS (acting user)", validation="references users",
                       automation="The reviewer holding the claim while in_review"),
    reject_reason=F(visibility="RESTRICTED-NOTES", editor="SA; HT, when rejecting"),
    revoke_reason=F(editor="SA; HT, when revoking; SYS when the hotel is deleted"),
    merge_plan_hash=F(editor=SYS, validation="SHA-256 of the merge plan"),
    retention_class=F(editor=SYS, required="System", validation="hotel_intake",
                      automation="Retention candidates are proposed for a Super Admin to approve (A-17)"),
)
TABLES["hotel_info_request_events"] = T(
    "Hotel intake", SYS, "INTERNAL", required=["request_id", "event_type", "actor_kind", "occurred_at"],
    assumptions="D-188",
    note="append-only by convention: written in the transaction that makes the change; the Hotel team's history "
         "of a request (the audit log stays the Super Admin's)",
    request_id=F(validation="references hotel_info_requests"),
    actor_user_id=F(required="When actor_kind is staff"),
    actor_person_id=F(editor=SYS, required="When actor_kind is hotel_person, except code_requested (no person yet)",
                      validation="references hotel_info_request_people (foreign key from Slice 7b)"),
    event_type=F(automation="A section's autosave writes no event (D-190): a request's last activity comes from "
                            "its sections"),
    detail_json=F(validation="valid JSON; personal data masked before storage; never the link's secret, and "
                             "never text a hotel typed (a correction's message stays in its own row)"),
    occurred_at=F(editor=SYS, required="System"),
)

# D-189 (Slice 7b): the hotel form's identity step. A person exists only after a correct code and is never a users
# row; a challenge holds its claimant's details until the code is entered or it is retired, and carries the session
# a correct code opens. Retention class hotel_intake, following the request (D-180).
FORM_PERSON = "The person, inside a form session (PATCH /hotel-form/me)"
CLAIMANT = "The claimant, at a code request"
CLAIM_CLEARED = "Cleared when the code is entered or the challenge is retired (CHECK hotel_info_request_challenges_claim_cleared)"
TABLES["hotel_info_request_people"] = T(
    "Hotel intake", SYS, "INTERNAL",
    required=["request_id", "full_name", "designation", "phone", "code_entered_at", "code_delivery"],
    assumptions="D-189, D-172, D-180",
    note="created only when a correct code is entered; one live person per request and phone (partial unique index "
         "hotel_info_request_people_request_phone_live_key, while neither removed nor deleted)",
    request_id=F(validation="references hotel_info_requests"),
    full_name=F(editor=FORM_PERSON, visibility="RESTRICTED-CONTACT", validation="string, up to 255 characters",
                automation="Taken from the claim when a new person's code is entered; a returning person keeps theirs"),
    designation=F(editor=FORM_PERSON, visibility="RESTRICTED-CONTACT",
                  validation="one of the core designations, or Other; up to 255 characters"),
    phone=F(editor=SYS, visibility="RESTRICTED-CONTACT",
            validation="E.164 format (CHECK hotel_info_request_people_phone_e164)",
            automation="A returning person is found by request and phone; a new mobile needs a new code"),
    code_entered_at=F(editor=SYS, required="System", automation="Set by each correct code, the latest kept"),
    phone_verified_at=F(editor=SYS, required="When an SMS code is entered",
                        automation="Set only by an SMS code: the review shows Mobile checked by SMS, otherwise Mobile "
                                   "not checked"),
    code_delivery=F(editor=SYS, required="System", automation="How the latest correct code reached the person"),
    removed_at=F(editor="SA; HT", required="When AMPM removes the person",
                 automation="Ends the person's sessions and frees their place among maxPeople"),
    removed_by=F(editor="SYS (acting user)", required="With removed_at", validation="references users"),
    last_seen_at=F(editor=SYS, required="Optional", automation="Written at most once a minute"),
    masked_at=F(editor="SA", required="When the Super Admin masks the person",
                validation="CHECK hotel_info_request_people_masked_cleared",
                automation="Empties the name, designation and phone, removes the person and clears their codes', "
                           "consents' and change log's personal values; cannot be undone"),
    masked_by=F(editor="SYS (acting user)", required="With masked_at", validation="references users"),
)
TABLES["hotel_info_request_challenges"] = T(
    "Hotel intake", SYS, "INTERNAL",
    required=["request_id", "link_generation", "delivery", "destination_hash", "code_hmac", "code_expires_at",
              "attempts"],
    assumptions="D-189, D-174, D-180",
    note="one per code; a verified challenge carries the session it opens; never a users row or an auth token",
    request_id=F(validation="references hotel_info_requests"),
    link_generation=F(editor=SYS, required="System",
                      validation="integer, 1 or more: the request's token_generation when the code was issued",
                      automation="A reissued link ends the challenge and its session; a code SMS names it for the "
                                 "send gate"),
    claimed_full_name=F(editor=CLAIMANT, visibility="RESTRICTED-CONTACT", validation="string, up to 255 characters",
                        automation=CLAIM_CLEARED),
    claimed_designation=F(editor=CLAIMANT, visibility="RESTRICTED-CONTACT",
                          validation="one of the core designations, or Other; up to 255 characters",
                          automation=CLAIM_CLEARED),
    claimed_phone=F(editor=CLAIMANT, visibility="RESTRICTED-CONTACT",
                    validation="E.164 format (CHECK hotel_info_request_challenges_claimed_phone_e164)",
                    automation=CLAIM_CLEARED),
    claimed_notice_version=F(editor=CLAIMANT, validation="the current privacy notice version (core); a stale one is "
                                                         "refused with the form was updated",
                             automation="Recorded on the privacy notice consent when the code is entered; "
                                        + CLAIM_CLEARED),
    delivery=F(editor=SYS, required="System",
               automation="sms exactly while an SMS provider is configured and SMS_HOTEL_FORM_TEMPLATE is set; "
                          "otherwise the code is shown on screen and no SMS is queued"),
    destination_hash=F(editor=SYS, visibility="SECRET", required="System",
                       validation="HMAC-SHA256 of the E.164 mobile under HKDF ampm/hotel-form-address, 64 hex "
                                  "characters",
                       automation="Keys the per-mobile limits; after 3 burned challenges for a mobile and request "
                                  "within an hour, that mobile is locked for an hour"),
    code_hmac=F(editor=SYS, visibility="SECRET", required="System",
                validation="HMAC-SHA256 of the code bound to the challenge's id under HKDF ampm/hotel-form-code, 64 "
                           "hex characters; the code is never logged, is returned only in on-screen mode, and is "
                           "stored nowhere else, except that in SMS mode its queued SMS notification holds it in "
                           "its render data until the SMS is sent or fails, when that data is cleared, as for a "
                           "client sign-in code (D-044)"),
    code_expires_at=F(editor=SYS, required="System", validation="5 minutes after issue",
                      automation="Refused after expiry"),
    attempts=F(editor=SYS, required="System",
               validation="integer, 0 to 5 (CHECK hotel_info_request_challenges_attempts_range)",
               automation="Each try is reserved by an atomic increment while the challenge is unused, unretired, "
                          "unexpired and under 5"),
    used_at=F(editor=SYS, required="When the code is entered", automation="Single use: a used code is refused"),
    retired_at=F(editor=SYS, required="When the challenge is retired",
                 automation="Set when a newer code for the same request and mobile is issued"),
    person_id=F(editor=SYS, validation="references hotel_info_request_people; set only when the code is entered "
                                       "(CHECK hotel_info_request_challenges_person_on_use)"),
    session_token_hash=F(editor=SYS, visibility="SECRET",
                         validation="SHA-256 of the form session's token (hfs_ and the base64url of 32 random "
                                    "bytes); unique; the token itself is never stored",
                         automation="Only on a challenge that verified a person (CHECK "
                                    "hotel_info_request_challenges_session_on_verified)"),
    session_started_at=F(editor=SYS, required="With session_token_hash",
                         automation="A session ends 12 hours after it starts"),
    session_last_seen_at=F(editor=SYS, required="Optional",
                           automation="Written at most once a minute; a session ends after 2 hours idle"),
    session_ended_at=F(editor=SYS, required="When the session ends",
                       automation="Set at sign-out, when a person's fourth session ends the oldest, or when the person "
                                  "is removed"),
    ip_address=F(editor=SYS, visibility="RESTRICTED-CONTACT", validation="the caller's address"),
    user_agent=F(editor=SYS, visibility="RESTRICTED-CONTACT", validation="string, up to 512 characters"),
)
TABLES["hotel_info_request_consents"] = T(
    "Hotel intake", SYS, "INTERNAL", required=["person_id", "kind", "text_version", "granted", "recorded_at"],
    assumptions="D-189, D-190, D-180",
    note="append-only by convention: created, then only withdrawn",
    person_id=F(validation="references hotel_info_request_people"),
    kind=F(automation="privacy_notice is recorded when a person's code is entered; accuracy_attestation (7.4) and "
                      "display_authorisation (7.5) at each submit, bound to its revision (D-190)"),
    text_version=F(validation="the version of the text consented to (core constants), up to 64 characters; a stale "
                              "one is refused with the form was updated"),
    granted=F(automation="7.5's Yes or No; always true for the notice and for 7.4, which submit refuses without"),
    revision_hash=F(editor=SYS, required="For accuracy_attestation and display_authorisation",
                    validation="the answers_hash of the submitted revision a declaration binds to, 64 hex characters; "
                               "null for the privacy notice (CHECK hotel_info_request_consents_revision_hash_by_kind)"),
    recorded_at=F(editor=SYS, required="System"),
    ip_address=F(editor=SYS, visibility="RESTRICTED-CONTACT", validation="the caller's address"),
    withdrawn_at=F(editor="The person, inside a form session; SA", required="When the consent is withdrawn",
                   automation="Withdrawing is as easy as consenting; a Super Admin review follows"),
    withdrawal_source=F(editor=SYS, required="With withdrawn_at"),
    withdrawn_by_user_id=F(editor="SYS (acting user)", validation="references users; set for a staff withdrawal"),
)

# D-190 (Slice 8a): the hotel form's sections, the revisions each submit snapshots, and the corrections asked for
# after a submit. Written only through the form's session routes, as the hotel person; retention class hotel_intake,
# following the request (D-180).
FORM_SAVE = "The hotel person, inside a form session (PUT /hotel-form/draft/sections/:sectionKey)"
TABLES["hotel_info_request_sections"] = T(
    "Hotel intake", FORM_SAVE, "INTERNAL",
    required=["request_id", "section_key", "schema_version", "answers_json", "content_hash", "version",
              "is_complete", "no_changes", "last_editor_person_id", "last_edited_at"],
    assumptions="D-190, D-180",
    note="one row per request and section (unique key hotel_info_request_sections_request_id_section_key_key), made "
         "at the section's first save; a save that changes nothing writes nothing",
    request_id=F(validation="references hotel_info_requests"),
    section_key=F(editor=SYS, validation="one of core HOTEL_FORM_SECTION_KEYS"),
    schema_version=F(editor=SYS, validation="integer, 1 or more: core HOTEL_FORM_SCHEMA_VERSIONS for the section "
                                            "(CHECK hotel_info_request_sections_version_from_one)"),
    answers_json=F(visibility="RESTRICTED-CONTACT",
                   validation="one JSON object (CHECK hotel_info_request_sections_answers_object) that the section's "
                              "core draft schema reads: unknown keys refused, every field optional, the catalogue's "
                              "bounds, a Google Maps link, an https website, a PIN, phones in E.164, areas with their "
                              "unit; at most 32 KB of canonical JSON, 96 KB for rooms and venues; at most 60 room rows, "
                              "40 venue rows, 3 contacts and 12 other layouts a venue",
                   automation="Refused over a cap with 400 naming it"),
    content_hash=F(editor=SYS, validation="SHA-256 of the answers' canonical JSON (core canonicalJson), 64 hex "
                                          "characters (CHECK hotel_info_request_sections_content_hash_sha256)",
                   automation="A save with the same hash and the same no_changes writes nothing"),
    version=F(editor=SYS, validation="integer, 1 or more (CHECK hotel_info_request_sections_version_from_one)",
              automation="1 at the first save, plus 1 at every change; a save based on an older version is refused "
                         "with 409, which carries the newer version, its answers, and who saved it when"),
    is_complete=F(editor=SYS, automation="Recomputed at every save (core isHotelFormSectionComplete): every question "
                                         "of AMPM's PDF in the section answered, or no_changes"),
    no_changes=F(editor="The hotel person, on a refresh request",
                 automation="No changes since last time: the section counts as complete and submit does not read it"),
    last_editor_person_id=F(editor=SYS, validation="references hotel_info_request_people"),
    last_edited_at=F(editor=SYS, automation="Shown on the hub, in a conflict and in the colleague warning before submit"),
)
TABLES["hotel_info_request_revisions"] = T(
    "Hotel intake", SYS, "INTERNAL",
    required=["request_id", "revision", "answers_json", "answers_hash", "files_json", "submitted_by_person_id",
              "submitted_at"],
    assumptions="D-190, D-180",
    note="immutable: created at each submit and only read after (by repository convention); one per request and "
         "revision (unique key hotel_info_request_revisions_request_id_revision_key)",
    request_id=F(validation="references hotel_info_requests"),
    revision=F(validation="integer, 1 or more (CHECK hotel_info_request_revisions_revision_from_one)",
               automation="The request's revision plus 1 at each submit"),
    answers_json=F(visibility="RESTRICTED-CONTACT",
                   validation="one JSON object holding every section (CHECK hotel_info_request_revisions_answers_shape)"),
    answers_hash=F(validation="SHA-256 of the answers' canonical JSON, 64 hex characters (CHECK "
                              "hotel_info_request_revisions_answers_hash_sha256)",
                   automation="Both declarations bind to it; a repeated submit with the same hash answers the same"),
    files_json=F(validation="a JSON list of each kept file: id, slot, row, kind, size, SHA-256 and caption (CHECK "
                            "hotel_info_request_revisions_answers_shape; core hotelFormRevisionFile)",
                 automation="The hash covers the files with the answers once any is kept (D-197 §4)"),
    submitted_by_person_id=F(validation="references hotel_info_request_people"),
    submitted_at=F(automation="Also set on the request, with submitted_by_person_id"),
)
TABLES["hotel_info_request_corrections"] = T(
    "Hotel intake", "The hotel person, inside a form session (POST /hotel-form/corrections)", "INTERNAL",
    required=["request_id", "person_id", "message"],
    assumptions="D-190, D-180",
    note="staff read it and mark it done, or put it back to do (D-272); at most 5 a day per request",
    request_id=F(validation="references hotel_info_requests"),
    person_id=F(editor=SYS, validation="references hotel_info_request_people"),
    message=F(visibility="RESTRICTED-CONTACT",
              validation="1 to 2,000 characters, not blank (CHECK hotel_info_request_corrections_message_not_blank)",
              automation="Never in an event, a notice or a log; staff are told a correction arrived, not what it says"),
    handled_at=F(editor="SA; HT (PATCH corrections, D-272)", required="With handled_by",
                 validation="set with handled_by (CHECK hotel_info_request_corrections_handled_together)"),
    handled_by=F(editor="SYS (acting user)", required="With handled_at", validation="the staff user who handled it"),
)

TABLES["hotel_info_request_files"] = T(
    "Hotel intake", "The hotel person, inside a form session (POST /hotel-form/files)", "INTERNAL",
    required=["id", "request_id", "slot", "original_name", "declared_size_bytes", "status",
              "uploaded_by_person_id", "registered_until", "retention_class"],
    assumptions="D-197, D-187, D-180",
    note="registered, then its bytes sent once and checked as every upload (D-187); never deleted automatically: "
         "a file never sent is marked expired by the hourly sweep, a removal keeps the bytes",
    id=F(editor="The page (a UUID it makes, so a retried register answers the same file)"),
    request_id=F(validation="references hotel_info_requests"),
    slot=F(validation="one of core HOTEL_FORM_FILE_SLOTS; its kinds, caps and live count from HOTEL_FORM_FILE_SLOT_RULES"),
    row_id=F(required="For a room's or a venue's photos only", validation="a room or venue row of the draft"),
    original_name=F(visibility="RESTRICTED-CONTACT", validation="printable, 1 to 255 characters"),
    declared_size_bytes=F(validation="positive, at most the slot's largest cap; the bytes sent must match it exactly"),
    declared_type=F(validation="kept as the browser declared it, never trusted"),
    status=F(editor=SYS, validation="enum registered / stored / rejected / removed / expired",
             automation="stored once the checks pass; rejected with its reason; removed by a removal or a "
                        "replacement; expired by hotel_form.files.expire"),
    rejection_reason=F(editor=SYS, required="When rejected", validation="a content check's reason, infected or over_cap"),
    detected_type=F(editor=SYS, validation="the kind the bytes were found to be"),
    size_bytes=F(editor=SYS, required="When stored"),
    sha256=F(editor=SYS, required="When stored", validation="64 hex characters"),
    replaces_file_id=F(validation="a stored file of the same slot and row", automation="Retired once this file is kept"),
    document_id=F(editor=SYS, automation="The documents row kept for a document slot's file"),
    media_id=F(editor=SYS, automation="The media_assets row kept for a photo slot's file"),
    caption=F(visibility="RESTRICTED-CONTACT", validation="at most 255 characters"),
    uploaded_by_person_id=F(editor=SYS, validation="references hotel_info_request_people"),
    registered_until=F(editor=SYS, automation="The register's time plus the configured minutes"),
    content_started_at=F(editor=SYS, automation="The claim of the send in flight; a stale claim is taken over after 2 minutes"),
    storage_key=F(visibility="SECRET", editor=SYS, validation="hotel_info_request/<request>/files/<file>; never answered"),
    stored_at=F(editor=SYS),
    removed_at=F(editor=SYS, automation="Set by a removal or a replacement; the bytes are kept"),
    removed_by_person_id=F(editor=SYS, validation="references hotel_info_request_people"),
    retention_class=F(editor=SYS, validation="hotel_intake"),
)

# ---------------------------------------------------------------- Module D — hotel consultancy
TABLES["hotel_enquiries"] = T(
    "Discovery (client request)", "CO, CA (client fields at creation); HT; SA; PM (a)", "CLIENT",
    required=["account_id", "hotel_id", "requested_by_user_id", "status", "date_from", "date_to", "guest_estimate"],
    assumptions="A-9 (Q9), GP-5, GP-27",
    assigned_user_id=F(visibility="INTERNAL", editor="HT; SA", required="Before status awaiting_hotel", automation="Assignee notified"),
    service_agreement_id=F(visibility="INTERNAL", automation="Paid work beyond availability checks waits for an active agreement (GP-5)"),
    status=F(automation="Per §7; confirmed requires a confirmed booking milestone and a signed contract; client notified on each change"),
    outcome=F(required="Before status closed", automation="Hotel conversion report"),
    notes_client=F(editor="CO, CA; HT"),
    date_from=F(validation_extra="today or later in India when asked or saved as a draft (D-264)"),
    requested_services=F(editor="CO, CA", validation="hotel_assistance service keys offered (active service_types); default empty", automation="Shown on the CP-07 review and the staff detail; chargeable ones need an agreement before work (U-3)"),
    project_id=F(automation="Back-filled when the project is created (GP-27)"),
    rooms_required=F(automation="Starting point for room blocks"),
)
TABLES["hotel_enquiry_events"] = T(
    "Consultancy", "HT; SA; PM (a); SYS for status changes", "CLIENT unless internal_only",
    required=["enquiry_id", "event_type", "occurred_at", "user_id"], assumptions="SPEC §12 negotiation test",
    internal_only=F(automation="Hidden from the client serialiser; always true for sent_to_hotel, hotel_response and negotiation_note, whatever is sent (D-261)"),
    occurred_at=F(editor="HT; SA", required="At creation"),
    user_id=F(editor="SYS (acting user)", required="System"),
)
TABLES["site_visits"] = T(
    "Consultancy", "HT; SA; PM (a); CO, CA for client_feedback", "CLIENT", required=["enquiry_id", "hotel_id", "scheduled_at", "status"],
    scheduled_at=F(editor="HT; PM (a)", automation="The client is told of a new day and reminded before it (D-265); enquiry status visit_scheduled"),
    client_feedback=F(editor="CO, CA"),
    client_reminded_at=F(editor=SYS, visibility="INTERNAL", required="System", automation="Set when the reminder is sent; cleared when the day moves (D-265)"),
)
TABLES["hotel_proposals"] = T(
    "Consultancy", "HT; SA; PM (a)", "CLIENT when shared", required=["enquiry_id", "hotel_id", "version_number", "status", "currency"],
    assumptions="A-4 (Q4), P-3 (Q4)",
    client_total_amount=F(required="Before status shared", automation="Client decision and budget line"),
    internal_total_amount=F(automation="Hotel margin report"),
    valid_until=F(validation_extra="today or later in India when drafted, edited or shared (D-264); the client can accept or decline until that day ends in India (D-282)", automation="Expired proposals flagged on the enquiry"),
    status=F(automation="shared notifies client approvers; accepted locks the version; a new version supersedes"),
    document_id=F(required="Before status shared"),
    approval_id=F(editor=SYS), supersedes_proposal_id=F(editor=SYS),
)
TABLES["hotel_proposal_lines"] = T(
    "Consultancy", "HT; SA; PM (a)", "CLIENT when client_visible",
    required=["proposal_id", "item_type", "description", "quantity", "unit_amount", "total_amount"],
    quantity=F(validation="numeric, more than 0"), unit_amount=F(validation="numeric(14,2), 0 or more"),
    total_amount=F(validation="quantity multiplied by unit_amount"),
)
TABLES["booking_milestones"] = T(
    "Consultancy / booking", "HT; SA; PM (a); FA for amounts and paid milestones", "CLIENT",
    required=["enquiry_id", "milestone_type", "status"], assumptions="A-4 (Q4) for amounts",
    due_at=F(editor="HT; PM (a)", automation="The client is reminded before a step of theirs; overdue once the day is over in India (D-265)"),
    client_reminded_at=F(editor=SYS, visibility="INTERNAL", required="System", automation="Set when the reminder is sent; cleared when the due date moves (D-265)"),
    amount=F(visibility="CLIENT when the client pays the hotel directly; confirm (Q4)"),
    status=F(automation="done on the confirmed milestone enables enquiry status confirmed"),
    contract_id=F(editor=SYS, visibility="INTERNAL", required="Before the confirmed milestone is done, on a wedding's enquiry",
                  validation="references contracts; written only as the wedding's contract with that hotel is signed or ended",
                  automation="Marks the contract_signed step done; ending the contract takes it back (D-324)"),
    document_id=F(validation="references documents; the signed copy of an enquiry on no wedding (D-132)"),
)

# ---------------------------------------------------------------- Module E — wedding project
TABLES["wedding_projects"] = T(
    "Project setup", "SA; SM (create); PM (a)", "CLIENT",
    required=["code", "account_id", "name", "status", "date_from", "date_to", "project_lead_user_id", "timezone", "currency"],
    assumptions="A-16 (Q16), A-18 (Q18), A-23 (Q23), A-28 (AM-8), SPEC §5 example rows",
    code=F(editor=SYS, validation="generated AMPM-YYYY-NNN; unique", required="System"),
    date_from=F(validation="date; tentative allowed early (SPEC §5)", automation="Milestones, countdown and function date checks"),
    date_to=F(validation="date; not before date_from", automation="Milestones, countdown and function date checks"),
    dates_tentative=F(automation="Tentative flag on the dashboard; cleared when confirmed"),
    guest_estimate=F(automation="Capacity checks and planning; replaced by confirmed attendance later"),
    timezone=F(validation="IANA time zone name; default Asia/Kolkata"),
    primary_service_agreement_id=F(visibility="INTERNAL"),
    project_lead_user_id=F(editor="SA; SM; PM (a)", required="At creation", automation="Lead receives all project notifications"),
    is_demo=F(visibility="INTERNAL", validation="true or false; fixed at creation"),
    on_hold_reason=F(visibility="INTERNAL", required="Before status on_hold", automation="Cleared when the wedding is resumed"),
    on_hold_client_message=F(visibility="CLIENT", validation="Only while status is on_hold", automation="Shown on the family's pages; cleared when the wedding is resumed"),
    status_before_hold=F(editor=SYS, visibility="INTERNAL", required="System", validation="Never on_hold or closed", automation="Set by a hold; the status a resume goes back to, then cleared"),
    archived_at=F(editor=SYS, visibility="INTERNAL"),
    client_access_until=F(editor="SYS at closure: the end, in India, of the day so many months later as wedding_day.closing says (D-427)", required="System",
                          automation="Client memberships removed after this date (A-23)"),
    status=F(automation="closed requires the closure checklist complete and final accounts approved (permission-matrix §7)"),
)
TABLES["project_hotels"] = T("Project setup", "PM (a); HT; SA", "CLIENT", required=["project_id", "hotel_id", "hotel_role"],
                             assumptions="A-18 (Q18)", note="unique on project_id and hotel_id; one live primary hotel for a wedding (D-311)",
    hotel_role=F(automation="A new primary leaves the earlier one as overflow; wedding_projects.primary_hotel_id follows (D-311)"),
    notes=F(visibility="INTERNAL", automation="The team's own: left out of the family's page (CP-21, D-311)"),
)
TABLES["external_venues"] = T("Planning", "PM (a); SA; HL (a)", "CLIENT", required=["project_id", "name"], assumptions="A-18 (Q18)",
    note="added and taken off by PM (a) and SA; HT too (permission-matrix §5.5)",
    capacity=F(validation="whole number, 1 to 100,000"),
    notes=F(visibility="INTERNAL", automation="The team's own: left out of the family's page (CP-21, D-311)"),
)
TABLES["wedding_changes"] = T("Planning", SYS, "INTERNAL", required=["project_id", "kind", "facts_json", "changed_by_user_id"],
    assumptions="A-25 (Q25), R18, D-327", note="written in the transaction that makes the change; no family route reads it",
    kind=F(automation="Decides which records it reaches, and so whose tasks it makes"),
    function_id=F(validation="a function of the same wedding"),
    budget_line_id=F(validation="a line of the same wedding"),
    client_request_id=F(validation="a request of the same wedding"),
    facts_json=F(validation="by its kind, how it stood and how it stands; amounts are the family's, never AMPM's costs", automation="Takes in an earlier change of the same thing nobody had begun to look at"),
    changed_by_user_id=F(automation="Asked to look again only at their own records"),
    given_out_at=F(automation="Set as its tasks are made: one a person, important, due in weddings.large_changes.reviewDays"),
    withdrawn_at=F(automation="Set when it is put back or taken into a later one, or its wedding is closed"),
    agreed_at=F(automation="Set when the family agrees to an amount on the line; the line's page then stops saying what was promised"),
)

# ---------------------------------------------------------------- Module F — functions, programme, run-of-show
TABLES["function_types"] = T("Configuration", "SA", "CLIENT", required=["type_key", "name"],
    type_key=F(automation="Made from the name when a type is added, and never changes (D-313)"),
    is_active=F(automation="A retired type stays on the functions that have it and is offered for no new one (D-313)"),
)
TABLES["functions"] = T(
    "Planning", "PM (a); SA; CD (a) for theme and dress code; HL (a) for logistics", "CLIENT",
    required=["project_id", "function_type_id", "name", "function_date", "venue_kind", "status", "readiness_status"],
    assumptions="A-26 (AM-3), AM-2, P-8 (Q10)",
    function_date=F(validation="date within the project range unless dates_tentative", automation="Countdown, programme, attendance invites, capacity checks"),
    end_time=F(validation="time; needs start_time; earlier than it is the next morning, up to 16 hours after (D-313)"),
    venue_kind=F(validation="hotel_venue requires hotel_venue_id; external_venue requires external_venue_id"),
    hotel_venue_id=F(validation="a venue in one of the wedding's hotels (D-313)", automation="That hotel stays on the wedding while the function stands"),
    external_venue_id=F(validation="a venue on the wedding's own list (D-313)", automation="That venue stays on the wedding while the function stands"),
    status=F(editor="PM (a) confirms; PM (a) and SA cancel", automation="Cancelled is final and keeps the record, its date and its programme (AC-07.4)"),
    cancelled_at=F(editor=SYS, required="System", automation="Set when it is cancelled; the family sees it (D-313)"),
    logistics_notes=F(visibility="INTERNAL", editor="PM (a); SA; HL (a)", automation="How it is run: left out of the family's page (CP-23, D-313)"),
    guest_estimate=F(automation="Compared with venue capacity; replaced by confirmed attendance"),
    readiness_status=F(editor="SYS from the readiness checklist; live by PM (a), HL (a) and SA; completed by PM (a) and SA",
                       required="System", automation="ready needs every required item done or excepted (A-26)"),
    went_live_at=F(editor=SYS, required="System", automation="Set when it goes live; taken back with it (D-419)"),
    ended_at=F(editor=SYS, required="System", automation="Set when it is over; taken back with it (D-419)"),
    readiness_exception_note=F(visibility="INTERNAL", required="When an exception is authorised"),
    readiness_exception_by=F(visibility="INTERNAL", editor="SYS (authorising user)"),
)
TABLES["function_programme_items"] = T(
    "Planning", "PM (a); SA; HL (a)", "CLIENT when client_visible", required=["function_id", "start_time", "title"],
    client_visible=F(editor="PM (a); SA (the share right)", validation="true or false; default true for one who may share, false for HL (a) (D-313)", automation="Shared programme for the client and guests; sharing is audited"),
    end_time=F(validation="time; earlier than start_time is past midnight, up to 16 hours after (D-313)"),
)
TABLES["run_of_show_items"] = T(
    "Pre-production", "PM (a); HL (a); SA; VC (a) for vendor cues", "INTERNAL",
    required=["project_id", "function_id", "sequence", "planned_start", "cue", "status"], assumptions="A-1 (Q1) offline read cache",
    sequence=F(editor=SYS, automation="Settles two at the same minute; the clock settles the rest (D-407)"),
    planned_end=F(validation="timestamp (UTC); not before planned_start"),
    owner_user_id=F(validation="one of AMPM's who reads the wedding's run of show; never with owner_name", automation="Whoever calls the cue says where it is, whatever their role (D-407)"),
    owner_name=F(validation="up to 120 characters; never with owner_user_id", automation="Somebody who is not AMPM's, such as the hotel's kitchen"),
    vendor_assignment_id=F(validation="a vendor the family has chosen, of the same wedding", automation="Opens the cue to the Vendor Coordinator"),
    programme_item_id=F(editor=SYS, automation="The line of the programme it was taken from, which is taken once"),
    actual_start=F(editor="SYS from the move to in_progress", automation="Live timeline and post-event report"),
    actual_end=F(editor="SYS from the move to done or skipped", automation="Live timeline and post-event report"),
    status=F(editor="Whoever calls it; PM (a); HL (a); SA; VC (a) for vendor cues", automation="Live execution view; skipped cues reported"),
    skip_reason=F(required="When skipped"),
    version=F(editor=SYS, automation="Counts up with each change; a phone that saw an older one is refused"),
)
TABLES["run_of_show_versions"] = T(
    "Pre-production", SYS, "INTERNAL",
    required=["project_id", "function_id", "version", "cues", "sent_at"], note="Written when the run of show is sent to the crew; never changed after (D-407)",
    version=F(validation="integer from 1; unique within the function"),
    cues=F(validation="the cues as they were read when it was sent", automation="What Creative and the RSVP team read until the function begins; what is new since is worked out from it"),
)

# ---------------------------------------------------------------- Module G — budget and finance
TABLES["budget_categories"] = T("Configuration", "SA; FA", "CLIENT", required=["category_key", "name", "sort_order"],
                                category_key=F(editor=SYS, validation="unique; made from the name and never changed"),
                                is_active=F(automation="A retired category stays on the lines that have it; no other line can take it"))
TABLES["budget_lines"] = T(
    "Planning", "PM (a); FA; SA; VC (a) for vendor lines; HT for hotel lines", "CLIENT when client_visible",
    required=["project_id", "category_id", "title", "status"], assumptions="A-4 (Q4), P-3 (Q4), A-25 (Q25)",
    function_id=F(validation="a function of the same wedding"),
    estimate_amount=F(required="Before status proposed", validation="0 or more; fixed while the family decides on it", automation="Client budget summary; PM (a) cannot ask the family for amounts that move the whole budget beyond seniorPercent, SA can (D-327)"),
    approved_amount=F(editor="SYS from the approval that locked it, or the hotel proposal the family accepted; FA correction with a reason is audited as an override", required="Before status approved",
                      automation="Locked by approval; a new amount goes to the family again, and this one stands until they agree"),
    actual_amount=F(editor="FA; SA", automation="Client variance = actual minus approved (SPEC §9)"),
    reviewed_amount=F(editor=SYS, visibility="INTERNAL", automation="The agreed amount the team last planned around; a new one beyond the limits of it is a large change (D-327)"),
    internal_cost_estimate=F(editor="PM (a); VC (a) for vendor lines; HT for hotel lines; FA; SA", validation="0 or more", automation="Internal variance and margin"),
    side=F(visibility="INTERNAL", validation="hotel or vendor", automation="Decides whether HT or VC works on the line; neither can move it out of their own reach"),
    status=F(editor=SYS, automation="proposed when the family is asked; approved needs an approval row, or the hotel proposal the family accepted; committed when a contract is signed; invoiced and paid follow invoices and payments"),
    approval_id=F(editor=SYS),
    vendor_assignment_id=F(editor=SYS, visibility="INTERNAL", automation="The vendor whose price the family agreed to for the line (D-332)"),
    contract_id=F(editor="Whoever may change the contract", visibility="RESTRICTED-FINANCE", validation="a contract of the same wedding, with the line's own side; one at a time",
                  automation="Signing the contract commits the line; ending it frees it (D-324)"),
    hotel_proposal_id=F(editor=SYS, visibility="INTERNAL", validation="an accepted proposal on the same wedding; one line for each", automation="Makes the line, shared and approved at the proposal's price; opens its enquiry"),
    client_visible=F(editor="PM (a); FA; SA", automation="Sharing audited; asking the family shares the line; one they are asked about or approved cannot be hidden; hidden lines are excluded from the client summary"),
)
TABLES["budget_line_versions"] = T(
    "Planning", SYS, "CLIENT", required=["budget_line_id", "version_number", "title", "amount"],
    assumptions="A-5 (Q5), SPEC §12 version lock", note="Written when the family is asked about a line; never changed after",
    version_number=F(validation="integer from 1; unique within the line"),
    amount=F(validation="0 or more; the line's planned amount as it then stood", automation="Becomes budget_lines.approved_amount with the family's yes"),
)
TABLES["cost_entries"] = T(
    "Planning onwards", "FA and SA; PM (a), VC (a) for vendor lines and HT for hotel lines write one down and change none", table_class="RESTRICTED-FINANCE",
    required=["project_id", "budget_line_id", "description", "amount", "incurred_at"], assumptions="A-4 (Q4)",
    amount=F(validation="numeric(14,2), above zero", automation="Added up as what was spent on the line, and into the final accounts"),
    incurred_at=F(required="At creation", validation="date; not ahead of today in India"),
    invoice_id=F(editor=SYS, validation="a received invoice of the same wedding; one standing cost each",
                 automation="Written, changed and taken off with that invoice, never alone (D-325)"),
)
TABLES["contracts"] = T(
    "Approvals", "SA; FA; HT for hotel contracts; VC for vendor contracts; PM (a) for client contracts",
    "CLIENT when client_visible (client contracts); RESTRICTED-FINANCE for vendor and hotel contracts",
    required=["project_id", "party_type", "title", "amount", "status"], assumptions="A-4 (Q4), P-3 (Q4)",
    party_type=F(editor="Set as it is written, never changed"),
    hotel_id=F(required="For a hotel contract", validation="one of the wedding's hotels; null for any other contract"),
    vendor_name=F(required="For a vendor contract", validation="string, up to 255 characters; null for any other contract"),
    vendor_assignment_id=F(validation="a vendor of the same wedding the family chose; null for a hotel, and for a vendor named by hand", automation="Signing moves the vendor to contracted, and ending the last signed one back to selected (D-335)"),
    hotel_enquiry_id=F(editor=SYS, visibility="INTERNAL", validation="the wedding's open enquiry with that hotel", automation="Its contract_signed step is done once this is signed (D-324)"),
    amount=F(validation="numeric(14,2), 0 or more; settled once signed"),
    end_date=F(validation="date; not before start_date"),
    document_id=F(required="Before status signed", automation="Each new paper is the next version of the document"),
    signed_at=F(required="Before status signed", validation="date; not ahead of today in India"),
    end_reason=F(visibility="RESTRICTED-FINANCE", required="Before status terminated"),
    status=F(automation="signed moves the budget lines it pays for to committed, each approved first, and vendor assignments to contracted; terminated frees them; audited"),
    client_visible=F(validation="true only when party_type is client", automation="Sharing audited"),
)
TABLES["invoices"] = T(
    "Planning onwards", "FA; SA; VC (a) and HT write down received invoices of their own side",
    "CLIENT when direction is issued_to_client and it is sent; RESTRICTED-FINANCE otherwise",
    required=["project_id", "direction", "invoice_number", "issue_date", "due_date", "total_amount", "status"],
    assumptions="A-16 (Q16), GP-17, GP-18, D-325",
    direction=F(editor="Set as it is written, never changed"),
    payment_milestone_id=F(required="For an invoice to the client", validation="a milestone of the same wedding with no other standing invoice; null for a received one"),
    hotel_id=F(required="For a hotel's invoice", validation="one of the wedding's hotels; null for any other"),
    vendor_name=F(required="For a vendor's invoice", validation="string, up to 255 characters; null for any other"),
    vendor_assignment_id=F(validation="a vendor of the same wedding the family chose; null for any other, and for a vendor named by hand (D-335)"),
    invoice_number=F(validation="from AMPM's accounts software, or the supplier's own; AMPM's are each used once, a supplier's once on a wedding; a cancelled one leaves its number"),
    due_date=F(validation="date; not before issue_date", automation="Late is worked out from it, never stored"),
    total_amount=F(validation="numeric(14,2), above zero, tax included"),
    status=F(editor="FA and SA send and cancel; SYS from what is paid",
             automation="issued tells the client and sets the milestone invoiced; partially_paid and paid follow the money; cancelled lets the milestone go back"),
    sent_at=F(editor=SYS, automation="Written as it goes to the family; null on a received one"),
    document_id=F(required="Before it goes to the family", validation="references documents; a PDF, or a picture of a received one", automation="Each new file is the next version of the document"),
    cancel_reason=F(visibility="RESTRICTED-FINANCE", required="Before status cancelled"),
    internal_notes=F(visibility="RESTRICTED-FINANCE"),
)
TABLES["project_final_accounts"] = T(
    "Closure", "FA; SA; PM (a) prepares", "RESTRICTED-FINANCE", required=["project_id", "status"], assumptions="A-4 (Q4), P-3 (Q4), D-426",
    note="one row per wedding, made as its account is first prepared; a family reads its own closing statement, never this",
    total_client_billed=F(editor=SYS, required="Unless it is a draft", automation="Kept as it is prepared: the client's standing invoices"),
    total_client_paid=F(editor=SYS, required="Unless it is a draft", automation="Kept as it is prepared: what arrived, less what was given back"),
    total_hotel_cost=F(editor=SYS, required="Unless it is a draft", automation="Kept as it is prepared: the cost entries of the lines bought from a hotel"),
    total_vendor_cost=F(editor=SYS, required="Unless it is a draft", automation="Kept as it is prepared: the cost entries of the lines bought from a vendor"),
    total_other_cost=F(editor=SYS, required="Unless it is a draft", automation="Kept as it is prepared: the cost entries of every other line"),
    status=F(editor="PM (a), FA and SA prepare; FA and SA approve and send back", validation="whoever prepared it does not approve it, unless finance.final_account says so or they are SA",
             automation="reconciled tells Finance and the Super Admins; approved opens the family's closing statement and is required before the wedding can close (permission-matrix §7)"),
    reconciled_by=F(editor=SYS, automation="Set as it is prepared"),
    reconciled_at=F(editor=SYS, automation="Set as it is prepared"),
    approved_by=F(editor=SYS, automation="Set as it is approved, emptied as that is taken back"),
    approved_at=F(editor=SYS, automation="Set as it is approved, emptied as that is taken back"),
    returned_by=F(editor=SYS, automation="Set as it goes back, emptied as it is prepared again"),
    returned_at=F(editor=SYS, automation="Set as it goes back, emptied as it is prepared again"),
    return_reason=F(required="Before it goes back to draft", validation="string, up to 300 characters"),
)

# ---------------------------------------------------------------- Module H — vendors, artists, production
TABLES["vendor_categories"] = T("Configuration", "SA; VC", "CLIENT", required=["category_key", "name"],
                                category_key=F(editor=SYS, automation="Made from the name when it is added; never changes"),
                                is_active=F(automation="A retired one keeps its vendors and is offered to no other"))
TABLES["vendors"] = T(
    "Vendor onboarding", "VC; SA", "CLIENT", required=["name", "primary_category_id", "status"],
    assumptions="A-22 (Q22), P-11 (Q22), P-3 contact tier",
    description_client=F(required="Before the vendor is presented to a client"),
    status=F(visibility="INTERNAL", automation="blacklisted and inactive vendors cannot be assigned"),
    internal_rating=F(validation="integer 1 to 5"),
    gstin=F(visibility="INTERNAL", validation="15-character GSTIN format"),
    onboarded_at=F(editor=SYS, visibility="INTERNAL", automation="Set the first time the vendor turns active or preferred"),
    name=F(validation="the only one of its name in its city, whatever the capitals"),
    bank_details_document_id=F(editor="FA", visibility="RESTRICTED-BANK", validation="references documents; a PDF or a picture",
                               automation="Each new paper is the next version of the document"),
    website=F(validation="valid URL"), instagram_handle=F(validation="handle without the at sign"),
    is_demo=F(editor=SYS, visibility="INTERNAL", validation="true or false; fixed at creation", automation="The invented vendors of the demo's sample wedding; on no list of AMPM's (D-333)"),
)
TABLES["vendor_category_links"] = T("Vendor onboarding", "VC; SA", "CLIENT", required=["vendor_id", "category_id"], note="unique pair")
TABLES["vendor_availability"] = T(
    "Vendor onboarding / planning", "VC; SA", "INTERNAL", required=["vendor_id", "date_from", "date_to", "status"], assumptions="GP-21",
    verified_at=F(editor=SYS, automation="When the days or the answer were last heard or said to be still so; old after vendors.availability.maxAgeDays (D-328)"),
    verified_by=F(editor=SYS, automation="Whoever wrote it down or said it is still so"),
    date_to=F(validation="on or after date_from; not over yet when it is written down"),
    status=F(automation="booked windows warn when the vendor is assigned to an overlapping function"),
)
TABLES["vendor_assignments"] = T(
    "Planning (presenting options)", "VC; PM (a); SA; client decision by CO, CA", "CLIENT once presented_at is set",
    required=["project_id", "vendor_id", "category_id", "status", "client_decision"], assumptions="A-4 (Q4), SPEC §5 vendor decision",
    scope_text=F(required="Before presented"),
    status=F(automation="Per §7; selected links the vendor to the project; completed needs every deliverable accepted"),
    client_decision=F(editor="CO, CA; VC, PM (a) or SA recording the decision, a yes by PM (a) or SA alone", automation="selected moves status to selected; declined closes the option"),
    client_decision_recorded_by=F(editor=SYS, visibility="INTERNAL"),
    client_decision_evidence_document_id=F(visibility="INTERNAL", validation="A recorded decision has a comment or this (P-9)"),
    client_decision_comment=F(validation="Up to 2,000 characters: their words, or how the answer came"),
    presented_by=F(editor=SYS, visibility="INTERNAL"),
    cancel_reason=F(editor="VC; PM (a); SA", visibility="INTERNAL", required="When cancelled", validation="Up to 1,000 characters"),
    presented_at=F(editor="SYS when the option is shared", automation="Makes the option client-visible"),
    is_pick=F(editor="VC; PM (a); SA", validation="One at most for the same work", automation="Marking one takes the mark off the other"),
    reminded_at=F(editor=SYS, visibility="INTERNAL", validation="Only once presented", automation="Set on every option still to choose when the family is reminded; once a day at most (D-333)"),
    completion_confirmed_at=F(editor="PM (a)", visibility="INTERNAL", validation="Everything the vendor was to bring is accepted, and a contract is signed", automation="Closure checklist vendor completion item (D-335)"),
    completion_confirmed_by=F(editor=SYS, visibility="INTERNAL"),
    share_contact=F(editor="VC; SA", visibility="INTERNAL", validation="Only for a vendor the family chose, with a phone or an email", automation="The family reads the vendor's contact on its page of that vendor; ends when the vendor comes off the wedding (D-335)"),
)
TABLES["vendor_quotes"] = T(
    "Planning", "VC; SA", table_class="RESTRICTED-FINANCE",
    required=["project_id", "vendor_assignment_id", "version_number", "amount", "received_on"], assumptions="A-4 (Q4), P-3 (Q4)",
    note="The latest of an option counts; one behind a price the family was shown never changes",
    amount=F(validation="0 or more"),
    received_on=F(required="At creation", validation="Not a day to come"),
    valid_until=F(validation="On or after received_on", automation="Past it, the quote says it is no longer good"),
)
TABLES["vendor_proposals"] = T(
    "Planning", "VC; PM (a); SA", "CLIENT when shared", required=["project_id", "vendor_assignment_id", "version_number", "title", "client_amount", "status"],
    assumptions="A-4 (Q4), P-3 (Q4)", note="Changed only while a draft",
    inclusions=F(validation="At most 30, up to 300 characters each"),
    client_amount=F(validation="0 or more", automation="The budget line's approved amount with the family's yes"),
    internal_cost=F(editor="VC; SA", validation="0 or more", automation="The budget line's cost with the family's yes; the margin"),
    quote_id=F(editor="VC; SA", visibility="RESTRICTED-FINANCE", validation="A quote of the same option"),
    valid_until=F(validation="Not over when it is shared; no answer is asked for after it"),
    status=F(editor=SYS, automation="shared asks the family; accepted locks the version, chooses the vendor and approves the budget line; superseded by a newer version, or by another vendor's price for the same line"),
    budget_line_id=F(editor="VC; PM (a); SA", required="When shared", visibility="INTERNAL", validation="A line of the same wedding that no other vendor was agreed for; a new one is planned for it"),
    approval_id=F(editor=SYS), shared_by=F(editor=SYS, visibility="INTERNAL"), shared_at=F(editor=SYS), decided_at=F(editor=SYS), decided_by=F(editor=SYS),
)
TABLES["vendor_deliverables"] = T(
    "Approvals", "VC; PM (a); SA; HL (a) marks delivered", "INTERNAL", required=["vendor_assignment_id", "title", "status"],
    note="Only for a vendor the family chose; at most 100 on one",
    due_date=F(validation="date; may be a day that has gone", automation="Late is worked out from it, never stored"),
    due_time=F(validation="Only with a day; India's time"),
    status=F(automation="Per §7; accepted and sent back by PM (a) alone; the first under way moves a contracted vendor to delivering (D-335)"),
    delivered_at=F(editor=SYS), delivered_by=F(editor=SYS), accepted_at=F(editor=SYS), accepted_by=F(editor=SYS),
    to_put_right=F(editor="PM (a)", required="When sent back", validation="Up to 2,000 characters"),
)
TABLES["artist_bookings"] = T(
    "Pre-production", "VC; PM (a); SA", "INTERNAL", required=["function_id", "performance", "status"],
    assumptions="A-4 (Q4) for the fee, D-405",
    vendor_assignment_id=F(validation="a vendor of the same wedding the family has chosen"),
    performance=F(validation="string, up to 160 characters"),
    artist_name=F(validation="string, up to 160 characters", required="When held, confirmed or performed, unless a vendor is named"),
    ends_at=F(validation="timestamp (UTC); after starts_at"),
    status=F(automation="Per §7"),
    fee_internal=F(editor="VC; SA", validation="0 to 100 crore rupees; routes of its own"),
    version=F(editor=SYS, automation="Goes up by one with each change"),
)

TABLES["production_items"] = T(
    "Pre-production", "VC; HL (a); PM (a); SA", "INTERNAL",
    required=["function_id", "category", "description", "quantity", "status"], assumptions="D-405",
    vendor_assignment_id=F(validation="a vendor of the same wedding the family has chosen"),
    description=F(validation="string, up to 160 characters"),
    quantity=F(validation="integer, 1 to 9,999"),
    owner_user_id=F(validation="on the wedding's team, with a role that reads production items"),
    status=F(automation="Per §7; once everything linked to a check is tested, the check is done"),
    checklist_item_id=F(validation="a check of the same function"),
    version=F(editor=SYS, automation="Goes up by one with each change"),
)

# ---------------------------------------------------------------- Module I — creative, approvals, client requests
TABLES["design_items"] = T(
    "Planning", "CD (a); PM (a); SA", "CLIENT when client_visible", required=["project_id", "category", "title", "status", "owner_user_id"],
    brief_text=F(visibility="INTERNAL"),
    owner_user_id=F(editor="PM (a); CD (a)", required="At creation"),
    status=F(editor="System; CD (a), PM (a) and SA put it away and bring it back", automation="Worked out from its versions (D-336)"),
    client_visible=F(editor=SYS, automation="True while the family may see a version of it and it is not put away (D-336)"),
)
TABLES["design_versions"] = T(
    "Planning", "CD (a); PM (a); SA", "CLIENT when shared", required=["design_item_id", "version_number", "status"], assumptions="SPEC §12 version lock",
    status=F(automation="shared asks the approvers; immutable once shared; superseded by the next version, an approved one only once a newer one is approved; withdrawn when AMPM takes it back (D-336)"),
    shared_at=F(editor=SYS, visibility="INTERNAL"),
    shared_by=F(editor=SYS, visibility="INTERNAL", validation="set exactly with shared_at"),
    approval_id=F(editor=SYS, visibility="INTERNAL", validation="one approval for each version"),
    decided_at=F(editor=SYS, automation="Set with the family's answer"),
    decided_by=F(editor=SYS, visibility="INTERNAL", automation="Whose answer settled it, whoever wrote it down"),
)
TABLES["comments"] = T(
    "Any", "Author; SA may delete", "CLIENT unless is_internal", required=["entity_type", "entity_id", "author_user_id", "body"],
    is_internal=F(editor="Author at creation; cannot be changed later", automation="Internal comments never reach client serialisers"),
    annotation_json=F(editor="Author at creation; cannot be changed later", validation="pictureId, a picture of the version the comment is on; x and y between 0 and 1 of it; never on an answer to a comment (D-337)"),
    parent_comment_id=F(validation="references comments on the same entity"),
    entity_id=F(validation="must exist and be reachable by the author"),
)
TABLES["client_requests"] = T(
    "Any (client)", "Either CR creates; assigned staff respond; PM (a) and SA decide", "CLIENT",
    required=["project_id", "number", "request_type", "requested_by_user_id", "title", "description", "status"],
    assumptions="A-20 (Q20), A-21 (Q21)",
    number=F(editor=SYS, automation="The next one of the wedding, given when it is sent"),
    request_type=F(validation="support only once the wedding is over or called off"),
    topic=F(editor="Requester; whoever has it, PM (a) and SA may put it right while it is open", validation="nothing when function_id is set", automation="hotel opens it to the Hotel team"),
    function_id=F(editor="Requester; as topic", validation="a function of the same wedding"),
    title=F(editor="SYS; whoever has it, PM (a) and SA may put it right while it is open", validation="string, up to 255 characters", automation="Made from the description: its first sentence, cut at a word at 90 characters"),
    description=F(editor="Requester; PM (a) and SA write one down for them", validation="text, 1 to 5,000 characters; never changed afterwards", automation="The message itself, when it comes from the chat"),
    requested_by_user_id=F(editor=SYS, validation="one of the wedding's family", automation="The sender, when it comes from the chat"),
    written_by=F(editor=SYS, visibility="INTERNAL", automation="Set when AMPM writes one down after a call or from the chat; the family reads only that AMPM did"),
    assigned_user_id=F(editor="Staff who may answer it, by taking it; whoever has it, PM (a) and SA by giving it", validation="somebody who may answer this request", required="Before status under_review", automation="Set with the taking"),
    status=F(automation="Per §7; submitted notifies the project lead; the family is told of every step AMPM takes; a family that writes back returns it to under_review"),
    status_since=F(editor=SYS, automation="Set with every change of status"),
    outcome=F(editor=SYS, automation="Set when it is answered, accepted or rejected, with a line of the thread; cleared when it goes back to review; kept when it is done or closed"),
    responded_by=F(editor=SYS, automation="Set and cleared with outcome"),
    responded_at=F(editor=SYS, automation="Set and cleared with outcome"),
    budget_line_id=F(editor="Whoever has it, PM (a) and SA, if they also work on the budget", visibility="INTERNAL", validation="a line of the same wedding; only on a change request", automation="Set and cleared with cost_amount, until it is answered (D-327)"),
    cost_amount=F(editor="As budget_line_id", visibility="INTERNAL", validation="numeric(14,2), not zero; below zero is less", automation="A yes beyond the limits is a large change; beyond seniorPercent only SA says it (D-327)"),
)
TABLES["approvals"] = T(
    "Approvals", "Requester per permission-matrix §5.9; SYS supersedes", "CLIENT",
    required=["project_id", "record_type", "record_id", "version_number", "requested_by_user_id", "answer_by", "required_decisions", "status"],
    assumptions="A-5 (Q5), AM-7, SPEC §12 version lock",
    answer_by=F(editor="Requester; PM (a); SA", validation="today or later; for a hotel proposal, not after its valid_until", automation="Defaults from configuration approvals.policy; a reminder goes before it; nothing closes when it passes"),
    reminded_at=F(editor=SYS, automation="Set by the reminder job, or when the team reminds them (at most once a day, D-318); cleared when answer_by moves"),
    version_number=F(validation="integer; must equal the record's version at submission", automation="Locks that exact version"),
    required_decisions=F(validation="integer, 1 or more; default 1; configurable per record_type", automation="Approval completes when approved decisions reach it"),
    status=F(automation="approved at the required count; one rejection or revision request moves it at once; superseded when a new version is created; requester notified"),
    superseded_by_approval_id=F(editor=SYS),
)
TABLES["approval_decisions"] = T(
    "Approvals", "CO, CA with can_approve; PM (a) and SA on behalf with a note or a document", "CLIENT",
    required=["approval_id", "approver_user_id", "decision", "decided_at"], assumptions="P-9 (Q5)",
    comment=F(required="When decision is revision_requested or rejected; when recorded on behalf with no document"),
    recorded_on_behalf_by=F(editor="SYS (acting staff user)", automation="Audit shows the decision was recorded by staff"),
    evidence_document_id=F(required="When recorded on behalf with no comment (Q5: a note or a document)", validation="A document kept with this approval"),
)

# ---------------------------------------------------------------- Module J — invitations, guests, RSVP
TABLES["invitations"] = T(
    "Planning", "CD (a); PM (a); RG (a); SA", "CLIENT", required=["project_id", "invitation_type", "title", "channels", "status"], assumptions="AM-12",
    channels=F(validation="At least one of whatsapp, email, sms, print"),
    design_item_id=F(validation="A design of the same wedding (D-338)"),
    scheduled_at=F(editor="RG (a)", automation="Send job at the scheduled time (Phase 3)"),
    status=F(editor="System; CD (a), PM (a) and SA put it away and bring it back", automation="Worked out from its versions; approved sends nothing (AC-09.7, D-338); sending creates recipients and tokens (Phase 3)"),
    client_visible=F(editor=SYS, automation="True while the family may see a version of it and it is not put away (D-338)"),
)
TABLES["invitation_versions"] = T(
    "Planning", "CD (a); PM (a); RG (a), the words of a draft; SA", "CLIENT when shared", required=["invitation_id", "version_number", "status"],
    message_text=F(required="Before it is shared, unless each side has its own words", validation="Never together with the words for a side (D-338)"),
    message_text_bride=F(required="Before it is shared, when each side has its own words", validation="Together with the groom's side's"),
    message_text_groom=F(required="Before it is shared, when each side has its own words", validation="Together with the bride's side's"),
    status=F(editor=SYS, automation="shared asks the approvers; immutable once shared; superseded by the next version, an approved one only once a newer one is approved; withdrawn when AMPM takes it back (D-338)"),
    shared_at=F(editor=SYS, visibility="INTERNAL"),
    shared_by=F(editor=SYS, visibility="INTERNAL", validation="set exactly with shared_at"),
    approval_id=F(editor=SYS, visibility="INTERNAL", validation="one approval for each version"),
    decided_at=F(editor=SYS, automation="Set with the family's answer"),
    decided_by=F(editor=SYS, visibility="INTERNAL", automation="Whose answer settled it, whoever wrote it down"),
)
TABLES["invitation_batches"] = T(
    "Guest operations", "RG (a); SA", "INTERNAL",
    required=["project_id", "invitation_id", "invitation_version_id", "channel", "send_at"], assumptions="A-7 (Q7), A-11 (Q11)",
    note="one sending of a version the family agreed to (D-372)",
    invitation_version_id=F(editor=SYS, automation="The version the family agreed to, when it is sent"),
    channel=F(validation="one the invitation may go out by; one it cannot reach a household by gives way to another"),
    others_read=F(required="When each side has its own words and a household is of both sides or of neither"),
    send_at=F(validation="Between 09:00 and 21:00 in India, not past, not after the wedding; at once unless said", automation="What is asked for at night goes at nine in the morning"),
    asked_by=F(editor=SYS, automation="Nobody for AMPM's own schedule"),
    cancelled_at=F(editor=SYS, automation="Set when it is called off, with who did"),
    cancelled_by=F(editor=SYS),
)
TABLES["invitation_recipients"] = T(
    "Guest operations", "SYS; RG (a) and SA for one sent by hand", "INTERNAL",
    required=["project_id", "batch_id", "family_group_id", "channel", "status"], assumptions="A-7 (Q7), A-11 (Q11)",
    note="one message for each household of a batch; no words and no address are kept (D-372)",
    guest_id=F(editor=SYS, automation="The main contact, or the first adult who can be reached, when its time comes"),
    channel=F(editor=SYS, automation="How it really goes"),
    status=F(editor="SYS; RG (a), SA by hand", automation="The mail server or the provider moves it on, and the team one sent by hand"),
    reason=F(editor=SYS, required="When it failed or was called off", validation="set exactly then"),
    rsvp_token_id=F(editor=SYS, automation="The household's link, made when the message goes; none for a save the date"),
    handed_at=F(editor=SYS),
    sent_at=F(editor=SYS),
    sent_by=F(editor=SYS, automation="Who sent it by hand"),
    delivered_at=F(editor=SYS, automation="From the provider's report"),
)
TABLES["family_groups"] = T(
    "Guest operations", "RG (a); PM (a); HL (a) to correct; SA; import", "INTERNAL",
    required=["project_id", "name", "side", "language", "source"],
    assumptions="A-7 (Q7), GP-13",
    max_additional_guests=F(editor="RG (a); PM (a); SA", validation="integer, 0 to 20; default 0", automation="Caps self-added members through the RSVP portal"),
    tier=F(validation="one of configuration guests.tiers when it is chosen; kept when AMPM drops that group"),
    language=F(validation="en or hi; default en", automation="What AMPM writes to the household in"),
    invited_by_contact_id=F(validation="a contact of the wedding's own client"),
    whatsapp_opt_in_at=F(required="Before a provider writes to it on WhatsApp", automation="Set when the household says yes with its reply, or the RSVP team writes a yes down; cleared when it says no (U-10, D-373)"),
    internal_notes=F(editor="RG (a); SA", visibility="RESTRICTED-NOTES", validation="up to 10,000 characters"),
    source=F(editor=SYS),
    erased_at=F(editor="SYS when SA erases the last guest held of it", validation="the database refuses one that still says who they were", automation="The name reads Erased, and tier, notes and who asked for them are emptied (AC-27.2, D-394)"),
)
TABLES["guests"] = T(
    "Guest operations", "RG (a); PM (a); HL (a) to correct; GU for the own row; SA; import", "INTERNAL",
    required=["project_id", "family_group_id", "first_name", "age_band", "status", "source"],
    assumptions="A-7 (Q7), A-17 (Q17), GP-24, GP-25",
    email=F(validation="valid email address", required="At least one way to reach the main contact, before anything is sent"),
    phone=F(validation="E.164 format, default +91", required="At least one way to reach the main contact, before anything is sent"),
    whatsapp_number=F(validation="E.164 format, default +91"),
    age=F(validation="1 to 17, and only when age_band is child", automation="Cleared when the guest is no longer a child"),
    dietary_preference=F(automation="Counted into the numbers of each function the guest comes to (D-359, D-378)"),
    allergies_text=F(editor="RG (a); GU for the own row", visibility="SENSITIVE-GUEST", validation="up to 2,000 characters from the team; a guest adds up to 500", automation="Hospitality dietary request; never exported, never in the history"),
    accessibility_needs=F(editor="RG (a); GU for the own row", visibility="SENSITIVE-GUEST", validation="up to 2,000 characters from the team; a guest adds up to 500", automation="Hospitality support request; never exported, never in the history"),
    internal_notes=F(editor="RG (a); SA", visibility="RESTRICTED-NOTES", validation="up to 10,000 characters"),
    status=F(editor=SYS, automation="removed keeps the row, in no list and no count"),
    source=F(editor=SYS, validation="self_added only through a token within the group allowance"),
    is_group_primary=F(validation="exactly one per household; passed on, never only taken away"),
    age_band=F(automation="Child and infant counts for menus and rooming"),
    erased_at=F(editor="SYS when SA erases them", validation="the database refuses one that still says who they were", automation="The name reads Erased and every other detail is emptied; what they answered stays counted (AC-27.2, D-394)"),
)
TABLES["guest_function_attendance"] = T(
    "Guest operations (on invite)", "RG (a); PM (a); GU for the own group; SA; SYS for imports", "INTERNAL",
    required=["project_id", "guest_id", "function_id", "is_invited", "status"], assumptions="A-7 (Q7), GP-13", note="unique on guest_id and function_id",
    status=F(automation="Moves the function's numbers, and its menu's, at the next read; flags room allocations and transfers for the guest (SPEC §8)"),
    is_invited=F(automation="Only invited functions appear in the RSVP portal"),
    response_source=F(editor=SYS, required="System"),
)
TABLES["function_check_ins"] = T(
    "Live", "RG (a); HL (a); PM (a); SA", "INTERNAL",
    required=["project_id", "guest_id", "function_id", "came_at", "checked_in_by"], assumptions="A-7 (Q7), T-11",
    note="unique on guest_id and function_id while not taken back; changes no reply (D-422)",
    guest_id=F(validation="on this wedding's guest list"),
    function_id=F(validation="goes ahead, and its own day has begun"),
    came_at=F(editor=SYS, automation="When it was pressed, though a phone sent it later; pressed twice, the first stands"),
    checked_in_by=F(editor=SYS),
    deleted_at=F(automation="Set when it is taken back"),
)
TABLES["wedding_guest_settings"] = T(
    "Guest operations", "RG (a); PM (a); SA", "INTERNAL", required=["project_id"], assumptions="A-7 (Q7)",
    note="one for each wedding that has set anything",
    reply_by=F(validation="no later than the wedding's first day"),
    rsvp_phone=F(validation="E.164 format, default +91"),
    asks_travel=F(automation="Shows the guest the travel page"),
    asks_rooms=F(automation="Asks the guest about a room"),
    asks_identity=F(editor="SA; RG (a) and PM (a) may only turn it off", validation="only where the restricted store is set up (D-392)",
                    automation="Lets a guest's identity document be taken (AC-10.9)"),
    shown_to_family_at=F(automation="Set the first time the team shows the family who is coming; the family reads its guests only while it is set (D-377)"),
    reminder_invitation_id=F(editor="RG (a); SA", validation="A reminder the family agreed to; empty while no reminder goes by itself (D-375)", automation="Sent to the homes that have not answered, on the days of configuration guests.reminders"),
    reminder_hindi_invitation_id=F(editor="RG (a); SA", validation="Only beside a reminder for everybody"),
    reminder_others_read=F(editor="RG (a); SA", required="When the reminder has words for each side and a household is of both or of neither", validation="bride or groom"),
)
TABLES["guest_calls"] = T(
    "Guest operations", "RG (a); PM (a); SA", "INTERNAL",
    required=["project_id", "family_group_id", "outcome", "called_at", "called_by"], assumptions="A-7 (Q7), U-5",
    note="one call to a household, written down once and never changed (D-375)",
    outcome=F(automation="Decides why and when the household is on the list to call again"),
    call_again_on=F(required="When they asked for a call", validation="today or later; none for a wrong number"),
    called_at=F(editor=SYS),
    called_by=F(editor=SYS),
    rsvp_response_id=F(editor=SYS, automation="The answers they gave, kept as a phone reply in the same transaction"),
)
# A column called note, as the table's own line is.
TABLES["guest_calls"]["fields"]["note"] = F(visibility="RESTRICTED-NOTES", validation="up to 500 characters")
TABLES["rsvp_tokens"] = T(
    "Guest operations (on send)", "RG (a); PM (a); SA", "INTERNAL",
    required=["project_id", "link_scope", "token_hash"], assumptions="A-7 (Q7), P-4 (Q7)",
    note="one at a time that is not stopped for each household, side and wedding (D-364)",
    link_scope=F(automation="A household's link opens its household; the others ask the guest who they are"),
    side=F(required="On a side's link"),
    family_group_id=F(required="On a household's link"),
    last_day=F(validation="from today to the wedding's last day", automation="Link refused after it; without one, after the wedding's last day"),
    last_accessed_at=F(editor=SYS), access_count=F(editor=SYS, validation="system counter"),
    revoked_at=F(automation="Link refused at once, and every session on it at its next request; a new link is another row"),
)
TABLES["guest_sessions"] = T(
    "RSVP", "SYS on a guest's link", "INTERNAL",
    required=["project_id", "rsvp_token_id", "family_group_id", "session_token_hash", "started_at", "last_seen_at"],
    assumptions="A-7 (Q7), P-4 (Q7)", note="of one household and one link (D-364)",
    confirmed_at=F(editor="GU", automation="Nothing of the household is read before it"),
    last_seen_at=F(editor=SYS, automation="Over two hours later"),
)
TABLES["rsvp_responses"] = T(
    "RSVP", "SYS for self-service; RG (a) for assisted responses", "INTERNAL",
    required=["project_id", "family_group_id", "channel", "submitted_at", "payload_json"], assumptions="A-7 (Q7), SPEC §12 duplicate test",
    payload_json=F(editor=SYS, validation="valid JSON; immutable after insert", automation="Audit of what was submitted"),
    submitted_at=F(editor=SYS, required="System"),
    rsvp_token_id=F(editor=SYS, required="From a link", automation="One reply from a link for each household; from then on its page is locked"),
    send_id=F(editor=SYS, required="From a link", automation="The same one sent twice is one reply"),
    notice_version=F(editor=SYS, required="From a link", validation="the version on the page; refused when the notice is newer"),
)
TABLES["guest_support_requests"] = T(
    "RSVP / live", "GU asks; RG (a); HL (a); PM (a); SA settle", "INTERNAL; SENSITIVE-GUEST for dietary, accessibility and complaint types",
    required=["project_id", "request_type", "status", "rsvp_token_id"],
    assumptions="A-7 (Q7)", note="whom the list does not know, who needs a new link, and what a household asks (D-364, D-365)",
    claimed_name=F(editor="GU", required="On match and new_link", validation="up to 120 characters"),
    claimed_phone=F(editor="GU", required="On match and new_link", validation="E.164 format, default +91"),
    message=F(editor="GU", required="On correction and question", visibility="INTERNAL", validation="up to 1,000 characters", automation="May hold what somebody is allergic to: never in a notice or the history"),
    answer_by=F(editor="GU", required="On correction and question"),
    times_asked=F(editor=SYS, validation="system counter"),
    status=F(automation="open notifies the RSVP team, at most once an hour for a wedding"),
    family_group_id=F(required="When resolved; on correction and question always", automation="On match and new_link the same name and number then opens it"),
    resolution_text=F(required="When closed", validation="up to 1,000 characters"),
)

# ---------------------------------------------------------------- Module K — rooms, travel, transport
TABLES["room_blocks"] = T(
    "Planning", "HT; PM (a); SA", "CLIENT",
    required=["project_id", "hotel_id", "room_category_id", "date_from", "date_to", "rooms_blocked", "status"],
    assumptions="A-19 (Q19), GP-11, A-4 (Q4), D-382",
    hotel_id=F(editor="System", automation="The hotel its category is of, one of the wedding's"),
    room_category_id=F(validation="a live category of one of the wedding's hotels"),
    date_from=F(validation="date; the first night"),
    date_to=F(validation="date; after date_from, 60 nights at most"),
    rooms_blocked=F(validation="integer, 1 to 2,000; the page says how many the hotel has"),
    rooms_released=F(validation="integer, 0 or more; not more than rooms_blocked", automation="Allocations validated against blocked minus released"),
    release_deadline=F(validation="date; not after date_from", automation="The lead of the wedding and HT are told once, rooms.release days before"),
    release_reminded_at=F(editor="System", visibility="INTERNAL", automation="When they were told; emptied when the deadline changes"),
    internal_rate_amount=F(editor="HT; SA", validation="rupees, 0 or more; read and written on its own"),
    client_rate_amount=F(validation="rupees a room a night, 0 or more"),
    status=F(automation="Per §7; what went back is read from the numbers"),
    internal_notes=F(validation="string, up to 2,000 characters"),
)
TABLES["room_allocations"] = T(
    "Guest operations", "HL (a); RG (a); PM (a); SA", "CLIENT for the client's own guests",
    required=["project_id", "hotel_id", "room_category_id", "check_in_date", "check_out_date", "status", "allocated_by"],
    assumptions="A-19 (Q19), GP-11, D-383",
    hotel_id=F(editor="System", automation="The hotel its category is of, one of the wedding's"),
    room_category_id=F(validation="a live category of one of the wedding's hotels; no more rooms on a night than are held, unless is_apart"),
    wing=F(validation="string, up to 60 characters"),
    floor=F(validation="string, up to 60 characters"),
    room_number=F(validation="string, up to 20 characters; once in its wing of the hotel for the same nights"),
    check_in_date=F(validation="date; the first night"),
    check_out_date=F(validation="date; after check_in_date, 60 nights at most"),
    extra_beds=F(validation="integer, 0 to 4"),
    is_apart=F(automation="Not counted against the rooms held; the page of the hotel's list says how many"),
    kept_for=F(validation="string, up to 100 characters; none while somebody is in the room", automation="Nobody is put in it while it is set"),
    notes=F(validation="string, up to 1,000 characters"),
    allocated_by=F(editor="System", automation="Who changed it last; they look again when the wedding's day or place changes"),
    checked_in_at=F(editor="HL (a); SA", validation="from check_in_date to check_out_date, by India's calendar; there exactly while checked_in or checked_out", automation="When the hotel's desk gave them the key; emptied when it is taken back (D-423)"),
    checked_out_at=F(editor="HL (a); SA", validation="not before checked_in_at; there exactly while checked_out", automation="When they gave it back; emptied when that is taken back (D-423)"),
    status=F(editor="HL (a) confirms, checks in and out; HL (a), PM (a), SA take off", automation="Per §7; every change audited (SPEC §7); a change by somebody else after it was confirmed takes it back to proposed and tells hospitality"),
)
TABLES["room_allocation_occupants"] = T(
    "Guest operations", "HL (a); RG (a); SA", "CLIENT for the client's own guests", required=["project_id", "room_allocation_id", "guest_id"],
    note="a bed for everybody but an infant: the category's max_occupancy and the extra beds (D-383)",
    guest_id=F(validation="a guest of the same wedding, in one room a night"),
    is_primary_occupant=F(validation="one per room at most", automation="The first of those put in it"),
    dropped_told_at=F(editor="System", visibility="INTERNAL", automation="When hospitality was told that they no longer come; emptied when they do"),
)
TABLES["rooming_lists"] = T(
    "Guest operations", "HL (a); SA", "INTERNAL", required=["project_id", "hotel_id", "rooms_json", "room_count", "guest_count", "taken_at", "taken_by"],
    assumptions="SPEC §9, D-385", note="made by the download itself, never changed but for who has it; one row a download",
    rooms_json=F(editor="System", automation="The confirmed rooms with somebody in them: kind, nights and the ids of the guests who may still come, never a name"),
    room_count=F(editor="System", validation="integer, 1 or more"),
    guest_count=F(editor="System", validation="integer, room_count or more"),
    taken_at=F(editor="System"),
    taken_by=F(editor="System", automation="Who downloaded it; audited with how many rows it had"),
    given_to=F(validation="string, 1 to 120 characters; written once", automation="With given_at and given_by, all or none"),
    given_at=F(editor="System"),
    given_by=F(editor="System"),
)
TABLES["household_stays"] = T(
    "Guest operations", "HL (a); RG (a); PM (a); SA", "CLIENT for the client's own guests", required=["project_id", "family_group_id", "needs_room"],
    assumptions="A-19 (Q19), D-383", note="one row a household",
    needs_room=F(validation="unknown, yes or no", automation="No takes the household off the list of those without a room"),
    wishes=F(validation="string, up to 500 characters"),
)
TABLES["travel_segments"] = T(
    "Guest operations", "RG (a); HL (a); SA", "CLIENT for the client's own guests",
    required=["project_id", "family_group_id", "direction", "mode", "travel_date", "needs_pickup", "status"],
    assumptions="D-386", note="one journey of one household, with those of it who are on it",
    family_group_id=F(editor="System", validation="a household of the same wedding", automation="Whose journey it is; fixed once it is written down"),
    direction=F(validation="arrival or departure", automation="Fixed once it is written down"),
    mode=F(validation="flight, train or road"),
    number=F(validation="string, up to 20 characters; the form asks for none by road", automation="Kept in capitals; households with one number, day and time are on one flight"),
    from_place=F(validation="string, up to 80 characters"),
    to_place=F(validation="string, up to 80 characters"),
    travel_date=F(required="At creation", validation="date", automation="The day it stands under on the travel page"),
    travel_time=F(validation="a time of the day, HH:MM, on the wedding's clock"),
    late_minutes=F(editor="RG (a), HL (a), SA", validation="from 120 minutes early, below nothing, to less than a day late; only with a time", automation="Written to every household on the same flight or train that is not here yet; emptied when the day or time changes"),
    arrived_at=F(editor="RG (a), HL (a), SA", validation="on their day or after it; only an arrival that stands", automation="The moment of the press; the first one stands. While it is there, the journey is not changed"),
    arrived_by=F(editor="System", automation="Whoever said that they are here"),
    needs_pickup=F(automation="How many seats to plan for, once there are pickups"),
    notes=F(validation="string, up to 500 characters", visibility="INTERNAL"),
    status=F(editor="System", automation="cancelled when somebody calls it off, or nobody is on it any more; never deleted"),
)
TABLES["travel_segment_guests"] = T(
    "Guest operations", "RG (a); HL (a); SA", "CLIENT for the client's own guests", required=["project_id", "travel_segment_id", "guest_id"],
    note="a guest is on one arrival and one departure that stand; put on another, they leave the first (D-386)",
    guest_id=F(validation="a guest of the same household, not taken off the list"),
)
TABLES["vehicles"] = T(
    "Guest operations", "HL (a); PM (a); SA", "INTERNAL", required=["project_id", "name", "seat_capacity"],
    assumptions="D-388", note="marked deleted once it has no ride left",
    name=F(validation="string, 1 to 40 characters, no other car of the wedding with that name"),
    seat_capacity=F(validation="integer, 1 to 60, for guests; never fewer than the people of one of its rides"),
    registration_number=F(validation="string, up to 20 characters", automation="Kept in capitals"),
    driver_name=F(validation="string, up to 80 characters"),
    driver_phone=F(validation="a full phone number, kept in E.164", visibility="RESTRICTED-CONTACT", automation="Sent only to those who may change the cars; the audit log keeps only that there is one"),
)
TABLES["transfers"] = T(
    "Guest operations", "HL (a); PM (a); SA", "INTERNAL", required=["project_id", "vehicle_id", "direction", "transfer_date", "transfer_time", "duration_minutes"],
    assumptions="D-388", note="one time a car goes out; called off, or with nobody in it any more, it is marked deleted",
    vehicle_id=F(validation="a car of the same wedding, not out on another ride then"),
    direction=F(validation="arrival or departure"),
    transfer_date=F(validation="date"),
    transfer_time=F(validation="a time of the day, HH:MM, on the wedding's clock", automation="When the car is there for its guests"),
    duration_minutes=F(validation="integer, 15 to 720", automation="How long the car is away, so that it is not planned twice"),
    notes=F(validation="string, up to 300 characters", automation="The audit log keeps only that there is one"),
)
TABLES["transfer_passengers"] = T(
    "Guest operations", "HL (a); PM (a); SA", "INTERNAL", required=["project_id", "transfer_id", "guest_id"],
    assumptions="D-388", note="never more than the car has seats, a baby taking none; a guest is in one car each way",
    guest_id=F(validation="a guest of the same wedding, not taken off the list when the ride is saved"),
    planned_date=F(editor="System", automation="The day of their journey when the ride was saved; another one now flags the seat"),
    planned_time=F(editor="System", automation="The same for its time"),
    change_told_at=F(editor="System", automation="When the hospitality team was told that they no longer come or travel otherwise; empty again once that is settled"),
)
TABLES["guest_departures"] = T(
    "Live / closure", "HL (a); RG (a); SA", "INTERNAL", required=["project_id", "guest_id", "outcome", "noted_at", "noted_by"],
    assumptions="D-424", note="one of each guest that stands; taking it back marks it deleted",
    guest_id=F(validation="a guest of the same wedding; refused before the wedding's first day, or that of a room given before it"),
    outcome=F(validation="left or never_came", automation="Nobody who is still here completes the closing list's departures"),
    noted_at=F(editor="System"),
)
TABLES["lost_and_found_items"] = T(
    "Live", "HL (a); PM (a); SA", "INTERNAL", required=["project_id", "description", "found_on", "found_location", "found_by_user_id", "status"],
    assumptions="D-425", note="up to three photos each, kept by the media module; the photos of a wedding share one limit",
    function_id=F(validation="a function of the same wedding"),
    description=F(validation="string, 1 to 200 characters"),
    found_location=F(validation="string, 1 to 120 characters"),
    found_on=F(validation="date, today at the latest"),
    kept_at=F(validation="string, up to 120 characters"),
    status=F(automation="logged or claimed items block the closing list's lost and found until they are returned or disposed"),
    claimed_by_guest_id=F(visibility="SENSITIVE-GUEST", validation="a guest of the same wedding", automation="Emptied when the guest is erased; the item stays"),
    claimed_by_name=F(visibility="SENSITIVE-GUEST", validation="string, up to 120 characters; only without a guest"),
    outcome=F(required="Before status disposed", validation="string, 1 to 300 characters"),
    settled_at=F(editor="System", automation="When it was given back or went elsewhere; empty again once that is taken back"),
)

# ---------------------------------------------------------------- Module L — menus
TABLES["menus"] = T(
    "Planning", "PM (a); VC (a); SA", "CLIENT when client_visible", required=["project_id", "function_id", "title", "service_style", "status"],
    note="one menu of one function; a wedding keeps 60 at most (D-378)",
    function_id=F(validation="a function of the same wedding that goes ahead; fixed once the family was shown the menu"),
    title=F(validation="up to 255 characters"),
    caterer_assignment_id=F(visibility="INTERNAL", validation="a vendor of the same wedding who was neither declined nor taken off", automation="Empty when the hotel cooks"),
    plate_price=F(editor="Whoever changes the wedding's budget", visibility="INTERNAL", validation="numeric(14,2), not below zero"),
    budget_line_id=F(editor="Whoever changes the wedding's budget", visibility="INTERNAL", validation="a line of the same wedding that the editor may read"),
    status=F(editor="System; PM (a) and SA put it away and bring it back", automation="Worked out from its versions (D-378)"),
    client_visible=F(editor=SYS, automation="True while the family may see a version of it and it is not put away"),
)
TABLES["menu_versions"] = T(
    "Planning", "PM (a); VC (a); SA", "CLIENT when shared", required=["menu_id", "version_number", "status"],
    summary=F(validation="up to 2,000 characters"),
    status=F(editor=SYS, automation="shared asks the approvers, until the function's own day at the latest; immutable once shared; superseded by the next version, an approved one only once a newer one is approved; withdrawn when AMPM takes it back (D-378)"),
    shared_at=F(editor=SYS, visibility="INTERNAL"),
    shared_by=F(editor=SYS, visibility="INTERNAL", validation="set exactly with shared_at"),
    approval_id=F(editor=SYS, visibility="INTERNAL", validation="one approval for each version"),
    decided_at=F(editor=SYS, automation="Set with the family's answer"),
    decided_by=F(editor=SYS, visibility="INTERNAL", automation="Whose answer settled it, whoever wrote it down"),
)
TABLES["menu_items"] = T(
    "Planning", "PM (a); VC (a); SA", "CLIENT", required=["menu_version_id", "course", "name", "food"],
    note="one dish; a draft's are written anew when it changes, 150 at most over 20 courses",
    sort_order=F(editor=SYS, automation="The place in the menu as it was sent, through all its courses"),
    course=F(validation="up to 80 characters; each course once"),
    name=F(validation="up to 120 characters"),
    description=F(validation="up to 200 characters"),
    food=F(validation="veg or non_veg; a dish with egg in it is non_veg"),
    marks=F(validation="subset of jain, vegan, gluten_free, contains_nuts, each once; no jain or vegan on a dish that is not vegetarian"),
)
TABLES["menu_headcounts"] = T(
    "Planning", "PM (a); SA", "INTERNAL",
    required=["project_id", "function_id", "guaranteed_count", "veg", "non_veg", "jain", "vegan", "eggetarian", "other_food", "food_unknown", "children", "infants", "given_to", "given_at", "given_by"],
    assumptions="A-7 (Q7), GP-24",
    note="what was told, as it was told, and never changed; new numbers are a new row (D-381). The expected numbers are counted from the guests' answers and stored nowhere (D-378)",
    project_id=F(editor=SYS),
    function_id=F(validation="a function of the same wedding; for one that is off only zeros, and only when it had numbers"),
    guaranteed_count=F(editor=SYS, validation="the sum of what they eat", automation="Never moved by an answer; the difference since is worked out at each read"),
    veg=F(validation="integer, 0 or more; without the Jain and the vegan"),
    non_veg=F(validation="integer, 0 or more"),
    jain=F(validation="integer, 0 or more"),
    vegan=F(validation="integer, 0 or more"),
    eggetarian=F(validation="integer, 0 or more"),
    other_food=F(validation="integer, 0 or more"),
    food_unknown=F(validation="integer, 0 or more: nobody has asked what they eat"),
    children=F(validation="integer, 0 or more; with the infants no more than the guests"),
    infants=F(validation="integer, 0 or more"),
    given_to=F(validation="string, 1 to 120 characters: who was told"),
    given_at=F(editor=SYS), given_by=F(editor=SYS),
)

# ---------------------------------------------------------------- Module M — tasks, staffing, incidents
TABLES["tasks"] = T(
    "Any", "Creator; owner; PM (a); SA", "INTERNAL", required=["title", "owner_user_id", "status", "priority"],
    project_id=F(validation="a wedding the creator may read, still open; never changed afterwards", automation="Null for AMPM's own work"),
    function_id=F(validation="a function of the same wedding"),
    title=F(validation="string, 1 to 255 characters"),
    description=F(validation="text, up to 10,000 characters"),
    owner_user_id=F(editor="Creator; PM (a); SA", required="At creation", validation="active staff who can reach the task", automation="Owner told of it, unless they gave it to themselves"),
    due_date=F(validation="today or later when set or moved", automation="Late from the next day in India; counted on the home page and the menu"),
    due_time=F(validation="only with due_date"),
    status=F(automation="Per §7; blocked requires blocked_reason; not started or completed while a task it waits for is open; finishing one tells whoever was waiting"),
    blocked_reason=F(required="Before status blocked", validation="string, up to 1,000 characters", automation="Cleared when it moves again; the giver and the wedding's PM are told"),
    closed_at=F(editor=SYS, automation="Set on completed or cancelled; cleared when it is opened again"),
    change_id=F(editor=SYS, validation="a large change of the same wedding", automation="Set on the tasks a large change gives out; the change is open while one of them is (D-327)"),
)
TABLES["task_steps"] = T(
    "Any", "Whoever may edit the task", "INTERNAL", required=["task_id", "title", "sort_order"],
    title=F(validation="string, 1 to 255 characters; at most 50 steps on a task"),
    due_date=F(validation="today or later when set or moved"),
    done_at=F(automation="Set when ticked, cleared when the tick is taken off"),
    sort_order=F(editor=SYS, automation="In the order they were added"),
)
TABLES["task_dependencies"] = T(
    "Any", "PM (a); SA; task creator", "INTERNAL", required=["task_id", "depends_on_task_id"],
    depends_on_task_id=F(validation="references tasks in the same project; no cycles", automation="Dependent task cannot start before the prerequisite completes"),
)
TABLES["staff_assignments"] = T(
    "Pre-production", "PM (a); HL (a); SA", "INTERNAL", required=["project_id", "user_id", "on_site_role", "shift_start", "shift_end", "status"],
    assumptions="GP-30", note="Whoever is on it reads it once its times were sent (D-409)",
    function_id=F(validation="a function of the same wedding; none for somebody who is there for all of it"),
    user_id=F(validation="on the wedding's team, with a role that reads its own shifts", automation="Given to somebody else once it was told, it is taken off the first and written anew"),
    on_site_role=F(validation="one of function_lead, hospitality_desk, guests, vendor_liaison, production, design, transport, floater"),
    shift_end=F(validation="timestamp (UTC); after shift_start, by 24 hours at most; two at once are warned of, never refused"),
    status=F(editor="SYS for confirmed and back to planned; PM (a); HL (a); SA; whoever is on it for on_duty and off_duty", automation="Sending the times makes it confirmed; a change makes it planned again"),
    told_at=F(editor=SYS, automation="When whoever is on it was last told; empty once they were told that they are off it"),
    on_duty_at=F(editor="SYS from the move to on_duty"),
    off_duty_at=F(editor="SYS from the move to off_duty"),
    version=F(editor=SYS, automation="Counts up with each change; a phone that saw an older one is refused"),
)
TABLES["incidents"] = T(
    "Live", "Reporter; assignee; PM (a); HL (a); SA", "RESTRICTED-NOTES; title and status CLIENT when client_visible",
    required=["project_id", "reported_by", "reported_at", "title", "category", "severity", "status"], assumptions="SPEC §7 critical rule",
    note="Whoever reads incidents may report one; whoever runs the wedding changes it (D-411)",
    function_id=F(validation="a function of the same wedding; none for one at no function"),
    category=F(validation="one of guest, vendor, venue, safety, transport, other"),
    severity=F(automation="high and critical go up by themselves when nobody has them (configuration wedding_day.incidents)"),
    status=F(editor="Per permission-matrix §7; SYS for going up by itself", automation="resolved requires resolution_notes when critical"),
    reported_at=F(validation="timestamp (UTC); never later than when it is sent"),
    open_since=F(editor=SYS, automation="When the server heard of it, or when it came back with nobody on it"),
    assigned_user_id=F(editor="PM (a); HL (a); SA; the reporter at first", validation="on the wedding's team with a role that reads incidents, or a Super Admin", automation="Assignee notified"),
    assigned_name=F(editor="PM (a); HL (a); SA; the reporter at first", validation="for somebody who is not AMPM's; never with an assigned user"),
    assigned_phone=F(editor="PM (a); HL (a); SA; the reporter at first", validation="only beside a name"),
    next_check_at=F(editor="PM (a); HL (a); SA; the assignee", automation="Empty again once it is fixed"),
    escalated_at=F(editor="SYS from the move to escalated"),
    resolved_at=F(editor="SYS from the move to resolved"),
    resolved_by=F(editor="SYS from the move to resolved"),
    resolution_notes=F(required="Before status resolved when severity is critical"),
    closed_at=F(editor="SYS from the move to closed"),
    client_visible=F(editor="PM (a); HL (a); SA", validation="true or false; default false"),
    version=F(editor=SYS, automation="Counts up with each change; a phone that saw an older one is refused"),
)
TABLES["incident_updates"] = T(
    "Live", "SYS with each step; anybody who reads incidents for a note", "RESTRICTED-NOTES",
    required=["incident_id", "kind", "happened_at"], assumptions="SPEC §7 critical rule", note="Written once and never changed (D-411)",
    kind=F(validation="one of reported, given, started, went_up, note, fixed, closed, reopened"),
    happened_at=F(validation="timestamp (UTC); never later than when it is sent"),
    author_user_id=F(editor=SYS, automation="Empty for what the system did"),
    to_name=F(editor=SYS, automation="The name it was given to, as it was then"),
    body=F(required="For a note, and for the fix of a critical one")
)

TABLES["incident_photos"] = T(
    "Live", "Anybody who may write about an incident adds one; whoever took it, or PM (a), HL (a), SA takes it off", "INTERNAL",
    required=["id", "incident_id", "taken_at", "taken_by"], assumptions="T-11, AC-14.5", note="At most ten an incident; the picture is the media asset with the same id (D-416)",
    id=F(editor="Whoever takes it", validation="a UUID made where it is taken; the same one twice is one photo"),
    taken_at=F(automation="By the phone's clock, put right by the server's when it is sent; never later than that"),
    taken_by=F(editor=SYS, automation="Whoever is signed in; a photo that says it is somebody else's is not taken"),
    deleted_at=F(editor="Whoever took it; PM (a); HL (a); SA", automation="Set when it is taken off; it doesn't come back by being sent again")
)

TABLES["phone_changes"] = T(
    "Live", "SYS, once a change sent by a phone is decided", "RESTRICTED-NOTES",
    required=["project_id", "user_id", "kind", "record_id", "happened_at", "outcome"], assumptions="T-11, AC-33.3", note="Written once; only whoever runs the wedding lets a clash go (D-413)",
    kind=F(validation="one of check_mark, cue_move, cues_shift, shift_move, incident_report, incident_note, incident_move, incident_give, task_move, arrival_mark, guests_in"),
    record_id=F(validation="a record of the wedding, of the table its kind names"),
    happened_at=F(automation="By the phone's clock, put right by the server's when it is sent"),
    outcome=F(validation="one of applied, clashed, refused"),
    stands=F(required="Where it clashed", automation="Where the record stood, or who had it"),
    message=F(automation="What whoever made it was told"),
    request=F(required="Unless it was applied", automation="Emptied never: an applied change is not written here at all"),
    looked_at=F(editor="SA; PM (a)", automation="When whoever runs the wedding let the clash go"),
    looked_by=F(editor=SYS)
)

# ---------------------------------------------------------------- Module N — documents, media, identity
TABLES["documents"] = T(
    "Any", "Uploader; PM (a); SA; sharing per permission-matrix §5.14; a hotel's documents per §5.3 (SA, HT)", "Per the visibility field",
    required=["owner_type", "owner_id", "title", "document_type", "storage_key", "mime_type", "size_bytes", "checksum", "version_number", "visibility", "uploaded_by", "retention_class"],
    assumptions="A-17 (Q17), A-14 (Q14)",
    owner_id=F(validation="must exist; access follows the owning record; of a file kept with a wedding itself, the wedding (owner_type wedding_file, D-339)"),
    mime_type=F(editor=SYS, validation="the kind detected from the bytes (D-187 §2), one the document_type takes in DOCUMENT_TYPE_RULES; file scanned on upload"),
    size_bytes=F(editor=SYS, validation="integer; within the cap DOCUMENT_TYPE_RULES gives the kind for the document_type (D-187 §3: 10, 20 or 25 MiB)"),
    checksum=F(editor=SYS, validation="SHA-256 hex"),
    version_number=F(editor=SYS, automation="A new upload with previous_version_id increments it"),
    visibility=F(automation="Sharing audited; guest and public need explicit permission; a wedding's own file starts internal, and one the family sent is client from the start (D-339)"),
    retention_class=F(editor="SYS from document_type; SA override"),
    retention_until=F(editor=SYS, automation="Retention job deletes the file after this date (A-17)"),
)
TABLES["media_assets"] = T(
    "Any", "HT (hotels); VC (vendors); CD (a) (designs); SA; SM (rights, showcase)", "Per the visibility field",
    required=["owner_type", "owner_id", "kind", "storage_key", "mime_type", "size_bytes", "visibility", "rights_status", "uploaded_by"], assumptions="GP-20 (Q9)",
    thumbnail_key=F(editor=SYS, automation="Generated by the media worker; video transcoded for controlled delivery"),
    web_key=F(editor=SYS, automation="Web-size derivative generated by the media worker with image metadata stripped; the client is served this, never the original (AC-24.1)"),
    mime_type=F(editor=SYS, validation="detected by content, not extension; allowed list per kind (AC-20.2)"),
    size_bytes=F(editor=SYS, validation="integer; within the configured media limit (AC-20.2)"),
    scan_status=F(editor=SYS, automation="Antivirus scan on upload; only clean is downloadable, pending and rejected are quarantined (AC-20.3, fail-closed)"),
    rights_status=F(editor="HT; VC; SM; SA", validation="client, demo or public visibility requires owned, licensed or consent_obtained"),
    consent_source_project_id=F(required="When rights_status is consent_obtained for wedding media"),
    consent_document_id=F(required="When rights_status is consent_obtained"),
    caption=F(visibility="Same class as the asset"),
)
TABLES["identity_documents"] = T(
    "Guest operations (conditional)", "RG (a) with explicit grant; GU for the own document; SA break-glass", table_class="RESTRICTED-IDENTITY",
    required=["guest_id", "project_id", "document_type", "masked_reference", "purpose", "consent_at"],
    assumptions="A-8 (Q8), P-5 (Q8), GP-41",
    document_type=F(validation="passport, voter_id, driving_licence or other; aadhaar is rejected (A-8)"),
    other_name=F(required="When document_type is other", validation="up to 60 characters; never an Aadhaar card, however it is spelt"),
    masked_reference=F(validation="last 4 characters only; the full number is never stored"),
    file_document_id=F(editor=SYS, automation="Sealed in the restricted store; every read audited and told to the Super Admins"),
    consent_notice=F(editor=SYS, required="When the guest sent it"),
    received_at=F(editor=SYS, automation="Set when its file has come; the one kept before is taken out of reach"),
    consent_at=F(editor=SYS, required="At creation"),
    retention_until=F(editor="SYS: checkout plus 30 days", required="System, when its file comes", automation="From this day its deletion may be proposed; a Super Admin approves it (Q17)"),
    expiry_date=F(validation="date; not in the past at collection"),
    erased_at=F(editor="SYS when SA agrees that it goes", automation="Its file leaves the restricted store and the last characters read XXXX (AC-27.2, D-394)"),
    deletion_approved_by=F(editor=SYS, required="With erased_at, and never without it", automation="Whoever agreed (Q17)"),
)
TABLES["document_access_links"] = T(
    "System on share", "SYS on share; the creator or SA may revoke", "INTERNAL",
    required=["document_id", "token_hash", "expires_at", "created_by"],
    expires_at=F(editor=SYS, validation="default 15 minutes; never more than 24 hours", required="System"),
    max_downloads=F(validation="integer, 1 or more"), download_count=F(editor=SYS, validation="system counter"),
    revoked_at=F(editor="Creator; SA"),
)

# ---------------------------------------------------------------- Module O — checklists, closure, feedback
TABLES["checklist_templates"] = T(
    "Configuration", "SA", "INTERNAL", required=["template_key", "entity_type", "name", "items_json"],
    assumptions="D-401",
    items_json=F(validation="ordered items with title, isRequired, ownerName and minutesBefore; 60 at most, no two of one name"),
)
TABLES["checklists"] = T(
    "Execution preparation", "PM (a); HL (a); SA", "INTERNAL", required=["project_id", "entity_type"], assumptions="D-401",
    template_id=F(editor=SYS),
    function_id=F(validation="a function of the same wedding; one list each", required="When entity_type is function"),
)
TABLES["checklist_items"] = T(
    "From the template, or added", "PM (a); HL (a); SA; the closing list per item (permission-matrix §5.15)", "INTERNAL",
    required=["checklist_id", "title", "is_required", "status"], assumptions="P-8 (Q10), D-401",
    item_key=F(editor=SYS, validation="closing items only, one of core's closingKey, once on a list: what is checked against the data (data-model §17, D-427)"),
    title=F(validation="string, up to 160 characters"),
    is_required=F(automation="Only SA makes a required check optional or takes it away"),
    owner_user_id=F(validation="on the wedding's team, with a role that reads checks; not with owner_name"),
    owner_name=F(validation="string, up to 120 characters; not with owner_user_id"),
    due_at=F(validation="timestamp (UTC); takes the place of minutes_before", automation="Past it and open, the check is late"),
    minutes_before=F(editor="System", validation="minutes, 0 or more; from the template"),
    status=F(editor="PM (a); HL (a); CD (a); VC (a); RG (a); SA", automation="Per §7; the function's readiness_status follows"),
    blocked_reason=F(validation="string, up to 1,000 characters", required="When status is blocked"),
    completed_by=F(editor=SYS, required="When status is done"),
    completed_at=F(editor=SYS, required="When status is done", validation="when it really happened, never in the future"),
    version=F(editor=SYS, automation="Goes up by one with each change"),
    exception_status=F(editor="PM (a), HL (a), CD (a), VC (a), RG (a), SA ask; SA answers; SYS ends it", automation="Per §7; allowed with time left, the check holds nothing up"),
    exception_reason=F(editor="Whoever asks", validation="string, up to 1,000 characters", required="With an exception"),
    exception_cover=F(editor="Whoever asks", validation="string, up to 1,000 characters", required="With an exception"),
    exception_until=F(editor="Whoever asks; SA with the answer", validation="timestamp (UTC), in the future; null for a closing item (D-427)", required="With an exception of a function's check"),
    exception_asked_by=F(editor=SYS),
    exception_asked_at=F(editor=SYS, required="With an exception"),
    exception_answer=F(editor="SA", validation="string, up to 1,000 characters", required="Once it is answered"),
    exception_answered_by=F(editor=SYS),
    exception_answered_at=F(editor=SYS, required="Once it is answered"),
    done_with_item_id=F(editor=SYS, validation="only of a done check", automation="The production item whose test ticked it"),
)
TABLES["client_feedback"] = T(
    "Closure (client)", "CO, CA", "CLIENT", required=["project_id", "submitted_by_user_id", "overall_rating"], assumptions="A-24 (Q24), D-428",
    note="one row per wedding and person, written once and never changed; each of the family reads their own, the team reads all of them",
    overall_rating=F(validation="integer 1 to 5", automation="Tells the team of the wedding that they answered"),
    comments_text=F(validation="string, up to 2,000 characters"),
    consent_to_publish=F(validation="false unless they ticked it", automation="AMPM may quote it, without their names"),
    submitted_by_user_id=F(editor=SYS, required="System"),
    submitted_at=F(editor=SYS, required="System"),
)
TABLES["wedding_galleries"] = T(
    "Closure", "PM (a); SA", "CLIENT", required=["project_id", "url"], assumptions="D-428",
    note="at most one row per wedding, changed only while it is in closure; AMPM stores none of the photos; the line beside the link has up to 200 characters",
    url=F(validation="an https address without a name or password in it, up to 2,048 characters", automation="The first one tells the family that their photos are ready"),
)
TABLES["wedding_archivings"] = T(
    "Closure", SYS, "INTERNAL", required=["project_id"], assumptions="A-23 (Q23), D-429",
    note="at most one row per wedding, written only once its family read it to the end; the last of each kind, whole or not at all",
    asked_by=F(automation="The PM (a) or the SA; tells the Super Admins, once per asking"),
    refused_by=F(automation="The SA; tells whoever asked, with why, and takes the asking away"),
    refused_reason=F(editor="SA", validation="string, 1 to 255 characters"),
    again_by=F(automation="The SA; puts back those of the family whom archiving took off, moves client_access_until and tells them"),
    again_reason=F(editor="SA", validation="string, 1 to 255 characters; never shown to the family"),
)

# ---------------------------------------------------------------- Module P — public website content
TABLES["cms_pages"] = T(
    "Configuration", "SA; SM", "PUBLIC when published", required=["slug", "title", "status", "sections_json"], assumptions="A-12 (Q12)",
    sections_json=F(validation="valid JSON matching the page template schema"),
    status=F(automation="published renders on the website; audited"),
    seo_title=F(validation="up to 60 characters"), seo_description=F(validation="up to 160 characters"),
)
TABLES["cms_showcase_items"] = T(
    "Content", "SA; SM", "PUBLIC when is_published", required=["title", "media_asset_id", "is_published", "sort_order"],
    assumptions="A-12 (Q12), GP-20",
    is_published=F(validation="true only when the media rights are owned, licensed or consent_obtained", automation="Audited"),
    source_project_id=F(automation="Consent record for wedding media"),
)

# ---------------------------------------------------------------- Module Q — live chat (added 25 Oct 2026, Q20)
TABLES["conversations"] = T(
    "Any (client or staff opens a chat)", "CR opens; SM, PM (a), HT, RG (a), HL (a), SA handle", "CLIENT",
    required=["account_id", "subject", "status"], assumptions="A-20 changed (Q20)",
    status=F(automation="open and waiting_on_client surface on the team dashboard; closed after inactivity per configuration"),
    assigned_user_id=F(editor="SA; the handling team", automation="Assignee notified in real time"),
    last_message_at=F(editor=SYS, required="System"),
)
TABLES["messages"] = T(
    "Any", "Sender", "CLIENT", required=["conversation_id", "sender_type", "sender_id", "body"], assumptions="A-20 changed (Q20)",
    sender_id=F(validation="references users or the client representative per sender_type", editor="SYS (acting user)", required="System"),
    body=F(validation="text, up to 4,000 characters"),
    client_request_id=F(editor="Staff who may change the conversation, once", validation="only on a client's message; unique", automation="Creates the request with this message as its description, and a system line in the thread"),
    read_at=F(editor=SYS, automation="Read receipts per side"),
)
