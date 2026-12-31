// Every schema module is re-exported whole: each file exports only its public contracts (module-private
// helpers are plain `const`), and no name collides across modules, so `export *` is unambiguous.
export * from "./authenticator-code";
export * from "./common";
export * from "./audit-log";
export * from "./admin-roles";
export * from "./permission-sets";
export * from "./config";
export * from "./day-phone";
export * from "./dashboard";
export * from "./device";
export { clientNoticePath } from "./client-notice-emails";
export { noticeEmailPath } from "./notice-emails";
export { STAFF_NOTICES, type StaffNotice, type StaffNoticeSubject } from "./staff-notices";
export * from "./notification-templates";
export * from "./auth";
export * from "./sign-in";
export * from "./bot-check"; // AMPM's own check, when Turnstile fails (D-334)
export * from "./error-reports"; // errors the app and website tell the API (D-254)
export * from "./legal-consent"; // privacy and terms acceptance, the versions in force (D-231)
export * from "./legal-documents"; // the legal texts the Super Admin publishes (D-242)
export * from "./health";
export * from "./staff-users";
export * from "./identity";
export * from "./welcome"; // a new colleague's welcome, put away (D-476)
export * from "./notification";
export * from "./notification-preferences";
export * from "./push-device";
export * from "./leads";
export * from "./lead-questionnaire"; // the lead questionnaire template and its answers (D-234)
export * from "./lead-demo"; // a lead's demo access (TW-11 Grant demo, D-205)
export * from "./demo-request"; // asking for the demo on the website, which opens it (D-442)
export * from "./demo-contact"; // Talk to AMPM from the demo (DM-01, D-206)
export * from "./accounts";
export * from "./plans";
// Plan administration (plan-admin.ts, TW-92, D-219): the SA's list, create, edit, publish and retire.
export * from "./plan-admin";
// Live chat (chat.ts, Q20, module Q, D-220): conversations and messages, both sides.
export * from "./chat";
export * from "./chat-socket"; // the real-time channel (D-221)
export * from "./chat-console"; // the staff console: canned replies, the client panel (D-223)
export * from "./subscriptions";
// Payments (payments.ts): the finance ledger (`paymentFinanceView` + list/page), the client receipt and
// the manual-payment request.
export * from "./payments";
export * from "./client-booking-notices"; // when a client hears of visits and booking steps (D-265)
export * from "./payment-reconciliation"; // TW-80 settlement lines and what reconciliation found (D-239)
// The client's own plan and payment history (portal-plan.ts, CP-01 and CP-11, D-217).
export * from "./portal-plan";
// The client's "Your wedding" step before paying (portal-wedding.ts, CP-11, Q2, D-218).
export * from "./portal-wedding";
export * from "./subscription-report"; // §5.16 report, every name `subscriptionReport`-prefixed (D-127)
// Module C hotels: client discovery (hotels.ts) and the staff workspace (hotels-admin.ts, feature 9.1),
// whose hotel is one model per audience (hotel-staff-views.ts, D-171).
export * from "./hotels";
export * from "./public-destinations"; // PUB-04 public destinations and showcase hotels (D-241)
export * from "./hotel-detail-client"; // the client hotel detail, its rooms, venues, access and food (Slice 12)
export * from "./hotels-admin";
export * from "./hotel-demo-set"; // the demo set and its limits (TW-21, Q3, D-207)
export * from "./hotel-catalogue"; // the D-178 hotel fields (location, access, booking terms, food)
export * from "./hotel-rooms-venues"; // the D-178 room and venue fields (clients see them since Slice 12)
export * from "./hotel-import"; // the staff spreadsheet import (D-181): the kinds, the hotels template, results
export * from "./hotel-import-cells"; // how an import cell reads (lists, enums, layouts, capacities, money)
export * from "./hotel-import-rooms-venues"; // the Rooms and Venues templates (Slice 3)
export * from "./hotel-import-rates"; // the Rates template (Slice 4)
export * from "./hotel-import-compare"; // what each kind compares and hashes into its version token
export * from "./hotel-staff-views";
export * from "./saved-hotels-staff"; // staff read of clients' saved hotels, every name `savedHotelStaff`-prefixed
export * from "./hotel-rates";
export * from "./hotel-verification-queue";
export * from "./hotel-client-preview";
export * from "./reference-data";
export * from "./documents-admin";
export * from "./hotel-references";
export * from "./media";
// Module D consultancy (consultancy.ts), feature 10.1. The Module N documents/document_access_links
// TABLES land in 10.1 as forward schema; their contract + service arrive with feature 10.2 (first upload).
export * from "./consultancy";
// Module B paid-service agreements (service-agreements.ts), feature 10.2. GP-5: an active hotel-assistance
// agreement unblocks work beyond availability checking on its linked enquiry (the AC-05.7 gate).
export * from "./service-agreements";
export * from "./client-weddings"; // a wedding as its own family reads it: the home and its overview (CP-20, CP-21, D-315)
export * from "./function-types"; // the kinds of function a wedding may have, as AMPM keeps them (TW-93, slice 1f)
export * from "./wedding-functions"; // a wedding's functions and each one's programme (TW-34, TW-35, slice 1f)
export * from "./phone-changes"; // what a phone did without a signal (D-413)
export * from "./phone-clashes"; // what of it wasn't taken, for whoever runs the wedding (D-415)
export * from "./wedding-day"; // what the pages of the wedding day share (phase 4)
export * from "./production";
export * from "./run-of-show"; // what happens when at a function (TW-73, D-407)
export * from "./roster"; // who is where, and from when to when (TW-72, D-409)
export * from "./team-today"; // what is on today, and what of it is the reader's (TW-01, D-421)
export * from "./incidents"; // what goes wrong, and what fixed it (TW-75, D-411)
export * from "./check-ins"; // who is in the room at a function (TW-50, D-422)
export * from "./closing-list"; // what is settled before a wedding is closed (TW-45, D-427)
export * from "./afterwards"; // what a family has once its wedding is over (CP-40, CP-41, D-428)
export * from "./wedding-archiving"; // what becomes of a closed wedding after that (Q23, D-429)
export * from "./day-moves"; // a wedding and its functions going live, and back (D-419)
export * from "./readiness"; // what has to be right before a function goes live (TW-74, D-401)
export * from "./budget-categories"; // what a wedding's budget is sorted by, as AMPM keeps it (TW-36, slice 3a)
export * from "./budget-detail"; // one line's history, and lines from an accepted proposal (TW-37, D-323)
export * from "./budget"; // a wedding's budget: the family's, the team's and Finance's answers (TW-36, CP-24, D-322)
export * from "./contract-status"; // who a contract is with, and where it stands (D-324)
export * from "./contracts"; // a wedding's contracts: the client's, and the hotels' and vendors' (D-324)
export * from "./cost-entries"; // what AMPM spent on a line of the budget (TW-37, D-324)
export * from "./payment-standing"; // where a milestone, an invoice and a bill stand, and whether one is late (D-325)
export * from "./payment-entries"; // money written down by hand, and what is printed on an invoice (D-325)
export * from "./wedding-payments"; // what a wedding's client pays, milestone by milestone (TW-81, TW-82, D-325)
export * from "./wedding-bills"; // what hotels and vendors ask AMPM to pay (TW-81, D-325)
export * from "./family-payments"; // a wedding's payments as its own family reads them (CP-25, D-325)
export * from "./payment-lists"; // what is owed over every wedding (TW-82, D-325)
export * from "./payment-reminders"; // when a family is reminded of an invoice (D-325)
export * from "./bank-details"; // the account a wedding's family pays AMPM into (CP-25, D-326)
export * from "./family-budget-view"; // which amounts of its budget a family sees (CP-24, R7, D-326)
export * from "./large-changes"; // how far a change goes before everyone it touches looks again (R18, D-327)
export * from "./wedding-late"; // what is late on a wedding, and on every one (AC-29.4, D-340)
export * from "./team-calendar"; // what is on, day by day, and its link for a phone (TW-02, D-341)
export * from "./reports"; // the reports over the weddings, and the file of one (TW-83, D-342)
export * from "./report-costs"; // what the weddings cost AMPM and leave it: RESTRICTED-FINANCE (TW-83, D-342)
export * from "./report-suppliers"; // the reports on vendors and on what is asked of hotels (TW-83, D-342)
export * from "./report-guests"; // the report on how guests answered (TW-83, D-377)
export * from "./report-functions"; // the report on how functions are prepared and run (TW-83, D-430)
export * from "./report-closing"; // the report on what is still open; its margin is RESTRICTED-FINANCE (TW-83, D-430)
export * from "./books"; // AMPM's books over some days, for its accountant (D-343)
export * from "./vendor-categories"; // what a vendor does for a wedding: Décor, Photography and the rest (module H, D-328)
export * from "./vendor-availability"; // when a vendor is free, who asked and when (GP-21, D-328)
export * from "./vendor-private"; // a vendor's contact, its rating and notes, its bank details: each read alone (AC-08.5, D-328)
export * from "./vendors"; // AMPM's vendors as its team reads them (TW-60, TW-61, D-328)
export * from "./vendor-portfolio"; // a vendor's pictures, and what a family is shown of it (TW-61, D-329)
export * from "./vendor-options"; // the vendors AMPM offers a wedding, as the team works with them (TW-38, D-330)
export * from "./client-vendor-options"; // and as its family reads and answers them (CP-26, D-330)
export * from "./vendor-delivery"; // what a wedding's vendor brings, and when it is finished (TW-63, D-335)
export * from "./vendor-quotes"; // what vendors ask AMPM, never a client's to read (TW-62, D-332)
export * from "./vendor-proposals"; // what AMPM offers a family for a vendor's work, as the team works with it (TW-39, D-332)
export * from "./client-vendor-proposals"; // and as the family reads it (CP-27, D-332)
export * from "./guests"; // the people a wedding invites, one by one and in lists (TW-50, D-354)
export * from "./households"; // and the households they come in (TW-51, D-354)
export * from "./guest-headcount"; // how many come to each function (TW-52, D-359)
export * from "./client-guests"; // and as the wedding's own family reads it (CP-31 to CP-33, D-377)
export * from "./guest-import"; // guests from a family's own file (TW-58, AC-35.2, D-360)
export * from "./guest-links"; // the links guests answer from, as the team hands them out (TW-54, D-364)
export * from "./guest-help"; // whom the list does not know, for the RSVP team (TW-57, AC-10.12, D-364)
export * from "./rsvp"; // a guest's own page (GR-01, GR-02, GR-08, D-364)
export * from "./rsvp-refusals"; // and what it is refused with
export * from "./rsvp-notice"; // the privacy notice a guest is shown (AC-27.1, D-365)
export * from "./rsvp-identity"; // a grown-up's identity document, by their own hand (AC-10.9, D-393)
export * from "./rsvp-travel"; // how they come, go home and sleep, by their own word (GR-05, D-387)
export * from "./rsvp-reply"; // what a household sends once (GR-03, GR-04, GR-06, GR-09, D-365)
export * from "./guest-invites";
export * from "./guest-private"; // a guest's allergies and needs, and the team's notes: each read alone (AC-10.7, D-354)
export * from "./identity-documents"; // and what proves who a guest is, each opening on the record (AC-10.9, D-392)
export * from "./identity-draft"; // the same, as a form holds it before it is sent (D-393)
export * from "./guest-data"; // everything held of one guest, to hand over or to erase (AC-27.2, D-394)
export * from "./guest-replies"; // what a household answered, as the team writes it down (AC-10.2, D-359)
export * from "./guest-settings"; // how a wedding asks its guests, and the groups they are in (D-354)
export * from "./record-pictures"; // the pictures of what a family is shown version by version
export * from "./shown-versions"; // what every version of a design or an invitation says of itself
export * from "./designs"; // a wedding's designs, version by version, as the team works on them (TW-40, D-336)
export * from "./client-designs"; // and as its family reads them (CP-28, CP-29, D-337)
export * from "./invitations"; // what its guests will be sent, as the team prepares it (TW-41, D-338)
export * from "./guest-messages"; // and on its way to them, household by household (TW-41, TW-54, D-372)
export * from "./guest-reminders"; // the reminders that go out by themselves, and when (D-375)
export * from "./guest-calls"; // whom to call, and what came of each call (TW-53, D-375)
export * from "./guest-message-templates"; // in these words, around the family's own (D-372)
export * from "./client-invitations"; // and as its family reads it (CP-30, D-338)
export * from "./menus"; // what is served at its functions, as the team prepares it (TW-35, D-378)
export * from "./client-menus"; // and as its family reads it (CP-34, D-380)
export * from "./given-numbers"; // the numbers the hotel was given for each function (AC-09.6, D-381)
export * from "./room-blocks"; // the rooms its hotels hold for it (TW-55, D-382)
export * from "./rooming"; // who sleeps in which (TW-55, D-383)
export * from "./room-desk"; // the hotel's desk: that they have its key, and that they gave it back (TW-56, D-423)
export * from "./rooming-lists"; // the list each hotel gets of them, and who gave it (AC-30.4, D-385)
export * from "./rides"; // the cars of a wedding, and who rides in them (TW-56, D-388)
export * from "./arrivals"; // the day the guests come: who is here, and who is late (TW-56, D-390)
export * from "./departures"; // the days they go home: who has left, and who is still here (TW-55, D-424)
export * from "./lost-property"; // what was found, and who took it back (TW-45, D-425)
export * from "./final-account"; // what it came to in the end, prepared by one and approved by another (TW-84, D-426)
export * from "./travel"; // who comes and leaves when, and by what (TW-56, D-386)
export * from "./client-travel"; // how those of it travel, for its own family (CP-31, CP-32, D-391)
export * from "./client-rooms"; // and what the wedding's own family reads of its rooms (CP-31, CP-32, D-385)
export * from "./wedding-files"; // every file of a wedding, as its team reads them (TW-44, D-339)
export * from "./family-files"; // and those its family may open (CP-38, D-339)
export * from "./design-comments"; // what the two say of one version, some of it pinned to a picture (D-337)
export * from "./wedding-changes"; // a wedding's large changes and who still has to look (AC-25.2, AC-29.2, D-327)
export * from "./wedding-hotels"; // where a wedding happens: its hotels, and the venues outside them (TW-33, D-311)
export * from "./wedding-people"; // the people on a wedding: the team and the two representatives (TW-33, D-309)
export * from "./wedding-client-records"; // what a client has with AMPM on no wedding yet (TW-31, TW-32, D-347)
export * from "./wedding-projects"; // wedding projects: list, create, one wedding (TW-30 to TW-32, D-304)
// W5 slice 5c: the full CP-07 request, several hotels, services, drafts (assistance-requests.ts, D-227).
export * from "./assistance-requests";
// Module D hotel site visits (site-visits.ts), feature 10.3. Dual-audience: the client sees date/status
// + own feedback; attendees and the internal outcome never reach a client (AC-05.5).
export * from "./site-visits";
// Module D hotel proposals (hotel-proposals.ts), feature 10.4. Two response models: the client total +
// client-visible lines for the client; the internal total + derived margin only for read_internal_amount
// holders (AC-05.2). Versioned + immutable once shared (AC-09).
export * from "./hotel-proposals";
// The comment thread on a hotel proposal (proposal-comments.ts, CP-10, W5 slice 5d, D-228).
export * from "./proposal-comments";
export * from "./approvals"; // what a wedding's family is asked to decide on (CP-35, TW-43, D-317)
export * from "./staff-client-requests"; // the same as the team works on them, and what it keeps to itself (TW-42, slices 2d and 2e)
export * from "./client-requests"; // what a wedding's family asks of AMPM, and the thread about it (CP-36, CP-37, slice 2d)
export * from "./tasks"; // the team's tasks, their steps, files and the talk about each (TW-70, TW-71, slice 2c)
// Module D hotel booking milestones (booking-milestones.ts), feature 10.5. One `amount` column, absent
// from the client view unless the W-14 config flag is on; a done `confirmed` milestone + a signed
// contract are the enquiry→confirmed guard (AC-05.6).
export * from "./booking-milestones";
// Module N documents (documents.ts), D-132. The first slice: a signed contract on a booking milestone,
// reached only through a minted 15-minute access link (security.md); the storage key never leaves the API.
export * from "./documents";
// What the upload content checks decide a file is (content-kinds.ts), the document types and the kinds
// and caps each takes (document-types.ts), and a hotel's documents library (hotel-documents.ts); D-187.
export * from "./content-kinds";
export * from "./content-kind-words";
export * from "./document-types";
export * from "./hotel-documents";
// Hotel information requests (D-188): the words the tables, the §7 machine and the contracts share.
export * from "./hotel-info-requests";
// Their staff routes' bodies, queries and answers (D-188 §3).
export * from "./hotel-info-request-contracts";
export * from "./hotel-info-request-submission";
export * from "./hotel-info-request-views";
export * from "./hotel-info-request-refresh";
export * from "./hotel-intake-contributors";
export * from "./hotel-intake-retention";
export * from "./retention"; // what was kept long enough, for a Super Admin to decide on (AC-27.3, D-395)
export * from "./provider-keys"; // the keys a Super Admin pastes on the Developer page (D-436)
export * from "./failures"; // what failed lately, on the same page (D-452)
export * from "./server-report"; // what the server's helper found: what runs, what is on GitHub (D-437, D-440)
export * from "./server-updates"; // what is being put live, and the phones' apps (D-437)
// The hotel form's public routes (D-189 §4): the identity step's bodies, answers and refusals.
export * from "./hotel-form";
export * from "./hotel-form-refusals";
// The form itself (D-190 §2 and §3): the lists it offers, the seven section drafts with their fields and
// caps, what submit needs and what a revision holds, the declarations, and the draft's contracts.
export * from "./indian-states";
export * from "./hotel-form-options";
export * from "./hotel-form-fields";
export * from "./hotel-form-section-keys";
export * from "./hotel-form-sections";
export * from "./hotel-form-submit";
export * from "./hotel-form-submit-versions";
export * from "./hotel-form-revision";
export * from "./hotel-form-merge";
export * from "./hotel-form-declarations";
export * from "./hotel-form-draft";
export * from "./hotel-form-files";
export * from "./hotel-form-file-refusals";
