/*
 * Golden table of §5.1 to §5.7 (docs/permission-matrix.md lines 142-228), written by hand from the
 * document, line by line: every role's letters, scope and note (src/staff.golden.test.ts).
 */
import { all, assigned, own, row, type GoldenRow } from "./staff";

const EVERYONE_READS = { SM: "R", HT: "R", PM: "R", CD: "R", VC: "R", RG: "R", HL: "R", FA: "R" };

/**
 * The rows of §5.1 to §5.7, in the document's order.
 *
 * @example
 * STAFF_ROWS_5_1_TO_5_7.find((golden) => golden.line === 142)?.label;
 */
export const STAFF_ROWS_5_1_TO_5_7: readonly GoldenRow[] = [
  // §5.1 Administration
  row(142, "5.1", "Staff users and global roles", { ...EVERYONE_READS, SA: "CRUD" }),
  row(143, "5.1", "Client user logins (invite, reset, disable)", {
    SA: "CRUD",
    SM: "CRU",
    PM: assigned("CRU"),
  }),
  row(144, "5.1", "Roles and permissions", { ...EVERYONE_READS, SA: "CRUD" }),
  row(145, "5.1", "Configurations (thresholds, labels, templates, escalation rules)", {
    SA: "CRU",
    FA: "R",
  }),
  row(146, "5.1", "Audit log", {
    SA: "RX",
    PM: assigned("R"),
    FA: all("R", { subjects: ["finance_entity"] }),
  }),
  row(147, "5.1", "Import jobs", {
    SA: "CR",
    HT: all("CR", { subjects: ["hotel"] }),
    PM: assigned("CR", { subjects: ["guest"] }),
    VC: all("CR", { subjects: ["vendor"] }),
    RG: assigned("CR", { subjects: ["guest"] }),
  }),
  row(148, "5.1", "Notifications log", {
    SA: "R",
    SM: own("R"),
    HT: own("R"),
    PM: own("R"),
    CD: own("R"),
    VC: own("R"),
    RG: own("R"),
    HL: own("R"),
    FA: own("R"),
  }),
  row(149, "5.1", "Hotel form contributors (find, export, correct, mask)", { SA: "RUX" }),
  row(150, "5.1", "Developer page (updates, provider keys)", { SA: "RU" }),
  // §5.2 CRM and commercial
  row(155, "5.2", "Leads and lead activities", { SA: "CRUD", SM: "CRUD", HT: "R", PM: "R" }),
  row(156, "5.2", "Client accounts and contacts", {
    SA: "CRUD",
    SM: "CRUD",
    HT: "R",
    PM: assigned("RU"),
    RG: assigned("R"),
    HL: assigned("R"),
    FA: all("RU", { fields: ["billing"] }),
  }),
  row(157, "5.2", "Plans and plan modules", { SA: "CRUD", SM: "R", FA: "R" }),
  row(158, "5.2", "Subscriptions", {
    SA: "CRUD",
    SM: "CRU",
    HT: "R",
    FA: all("RU", { fields: ["status"] }),
  }),
  row(159, "5.2", "Service agreements", {
    SA: "CRUD",
    SM: "CRU",
    HT: all("CRU", { subjects: ["hotel"] }),
    PM: assigned("RU"),
    FA: "R",
  }),
  row(160, "5.2", "Payment milestones", { SA: "CRUD", SM: "R", PM: assigned("R"), FA: "CRUD" }),
  row(161, "5.2", "Payments inbound from clients", {
    SA: "CRUD",
    SM: "R",
    PM: assigned("R"),
    FA: "CRUD",
  }),
  row(162, "5.2", "Payments outbound to vendors and hotels", {
    SA: "CRUD",
    HT: "R",
    PM: assigned("R"),
    VC: assigned("R"),
    FA: "CRUD",
  }),
  row(163, "5.2", "Payment ledger", { SA: "R", FA: "R" }),
  // §5.3 Hotels
  row(169, "5.3", "Destinations", { ...EVERYONE_READS, SA: "CRUD", HT: "CRUD" }),
  row(170, "5.3", "Hotel profiles, client fields", { ...EVERYONE_READS, SA: "CRUD", HT: "CRUD" }),
  row(171, "5.3", "Hotel internal rating and notes", { SA: "RU", SM: "R", HT: "RU", PM: "R" }),
  row(172, "5.3", "Hotel contacts", {
    SA: "CRUD",
    SM: "R",
    HT: "CRUD",
    PM: "R",
    HL: assigned("R"),
  }),
  row(173, "5.3", "Room categories and venues", { ...EVERYONE_READS, SA: "CRUD", HT: "CRUD" }),
  row(174, "5.3", "Rate cards and rate items", {
    SA: "CRUD",
    SM: "R",
    HT: "CRUD",
    PM: "R",
    FA: "R",
  }),
  row(175, "5.3", "Verifications", { ...EVERYONE_READS, SA: "CRU", HT: "CRU" }),
  row(176, "5.3", "Hotel media and rights status", {
    SA: "CRUDS",
    SM: all("RU", { fields: ["rights"] }),
    HT: "CRUDS",
    PM: "R",
    CD: "R",
    VC: "R",
  }),
  row(177, "5.3", "Wedding references", { SA: "CRUD", SM: "R", HT: "CRUD", PM: "R" }),
  row(178, "5.3", "Saved hotels (created by clients)", {
    SA: "R",
    SM: "R",
    HT: "R",
    PM: assigned("R"),
  }),
  // The hotel documents library (D-187 §6): every one of its documents is internal.
  row(179, "5.3", "Hotel documents", { SA: "CRUD", SM: "R", HT: "CRUD", PM: "R" }),
  // D-188 §2: SM and PM read the summary response model (the §5.3 note); the generator needs no condition.
  row(180, "5.3", "Hotel information requests", { SA: "CRUA", SM: "R", HT: "CRUA", PM: "R" }),
  // §5.4 Hotel consultancy
  row(188, "5.4", "Hotel enquiries, client fields", {
    SA: "CRUD",
    SM: "CR",
    HT: "CRU",
    PM: assigned("CRU"),
    FA: "R",
  }),
  row(189, "5.4", "Enquiry internal notes and internal-only events", {
    SA: "CRU",
    SM: "R",
    HT: "CRU",
    PM: assigned("CR"),
  }),
  row(190, "5.4", "Site visits", { SA: "CRU", SM: "R", HT: "CRU", PM: assigned("CRU") }),
  row(191, "5.4", "Hotel proposals, client amounts", {
    SA: "CRUS",
    SM: "R",
    HT: "CRUS",
    PM: assigned("RUS"),
    FA: "R",
  }),
  row(192, "5.4", "Hotel proposals, internal amounts", {
    SA: "RU",
    HT: "RU",
    PM: assigned("R"),
    FA: "R",
  }),
  row(193, "5.4", "Booking milestones", {
    SA: "CRU",
    SM: "R",
    HT: "CRU",
    PM: assigned("CRU"),
    FA: "RU",
  }),
  // §5.5 Wedding projects
  row(199, "5.5", "Wedding projects (create, edit, status)", {
    SA: "CRUD",
    SM: "CR",
    HT: "R",
    PM: assigned("CRU"),
    CD: assigned("R"),
    VC: assigned("R"),
    RG: assigned("R"),
    HL: assigned("R"),
    FA: "R",
  }),
  row(200, "5.5", "Project internal notes", { SA: "RU", PM: assigned("RU"), FA: "R" }),
  row(201, "5.5", "Project hotels and external venues", {
    SA: "CRU",
    HT: "CRU",
    PM: assigned("CRU"),
    CD: assigned("R"),
    VC: assigned("R"),
    RG: assigned("R"),
    HL: assigned("RU"),
  }),
  row(202, "5.5", "Project members, staff", {
    SA: "CRUD",
    PM: assigned("CRUD"),
    CD: assigned("R"),
    VC: assigned("R"),
    RG: assigned("R"),
    HL: assigned("R"),
  }),
  row(203, "5.5", "Project members, client users and their flags", {
    SA: "CRUD",
    SM: "CRU",
    PM: assigned("CRUD"),
  }),
  // §5.6 Functions, programme and run-of-show
  // CD and HL read the function whole; their note is on what they edit (notes.ts READINGS, slice 1f).
  row(209, "5.6", "Functions", {
    SA: "CRUD",
    SM: "R",
    HT: assigned("R"),
    PM: assigned("CRUD"),
    CD: [assigned("R"), assigned("U", { fields: ["theme", "dress_code"] })],
    VC: assigned("R"),
    RG: assigned("R"),
    HL: [assigned("R"), assigned("U", { fields: ["logistics_notes"] })],
    FA: "R",
  }),
  row(210, "5.6", "Programme items (shared schedule)", {
    SA: "CRUDS",
    PM: assigned("CRUDS"),
    CD: assigned("R"),
    VC: assigned("R"),
    RG: assigned("R"),
    HL: assigned("CRU"),
  }),
  row(211, "5.6", "Run-of-show items", {
    SA: "CRUD",
    PM: assigned("CRUD"),
    CD: assigned("R"),
    VC: assigned("RU", { fields: ["vendor_cues"] }),
    RG: assigned("R"),
    HL: assigned("CRU"),
  }),
  row(212, "5.6", "Readiness checklist items", {
    SA: "CRU",
    PM: assigned("CRU"),
    CD: assigned("RU"),
    VC: assigned("RU"),
    // Ritu of the RSVP team sends the headcount, so she ticks it (D-401).
    RG: assigned("RU"),
    HL: assigned("CRU"),
  }),
  // "request only" (Q10): whoever works on the checks asks, which is no grant (D-402).
  row(213, "5.6", "Readiness exceptions (Q10: Eva's authorised personnel only)", { SA: "A" }),
  row(214, "5.6", "Function status (planned, confirmed, cancelled)", {
    SA: "U",
    PM: assigned("U"),
  }),
  // §5.7 Budget and finance
  row(220, "5.7", "Budget categories", { ...EVERYONE_READS, SA: "CRUD", FA: "CRUD" }),
  row(221, "5.7", "Budget lines, client-facing amounts", {
    SA: "CRUDS",
    HT: all("RU", { side: "hotel" }),
    PM: assigned("CRUS"),
    CD: assigned("R"),
    VC: assigned("RU", { side: "vendor" }),
    HL: assigned("R"),
    FA: "CRUS",
  }),
  row(222, "5.7", "Budget lines, internal cost", {
    SA: "RU",
    HT: all("RU", { side: "hotel" }),
    PM: assigned("RU"),
    VC: assigned("RU", { side: "vendor" }),
    FA: "RU",
  }),
  row(223, "5.7", "Cost entries", {
    SA: "CRUD",
    HT: all("CR", { side: "hotel" }),
    PM: assigned("CR"),
    VC: assigned("CR"),
    FA: "CRUD",
  }),
  row(224, "5.7", "Vendor quotes", { SA: "CRUD", PM: assigned("R"), VC: "CRUD", FA: "R" }),
  row(225, "5.7", "Contracts with the client", {
    SA: "CRUS",
    SM: "R",
    PM: assigned("RUS"),
    FA: "CRUS",
  }),
  row(226, "5.7", "Contracts with vendors and hotels", {
    SA: "CRU",
    HT: all("CRU", { side: "hotel" }),
    PM: assigned("R"),
    VC: all("CRU", { side: "vendor" }),
    FA: "RU",
  }),
  row(227, "5.7", "Invoices issued to the client", {
    SA: "CRUS",
    SM: "R",
    PM: assigned("R"),
    FA: "CRUS",
  }),
  row(228, "5.7", "Invoices received from vendors and hotels", {
    SA: "CRU",
    HT: all("CR", { side: "hotel" }),
    PM: assigned("R"),
    VC: assigned("CR", { side: "vendor" }),
    FA: "CRU",
  }),
  row(229, "5.7", "Final accounts", { SA: "CRUA", PM: assigned("RU"), FA: "CRUA" }),
];
