import { z } from "zod";

import { approvalsPolicy } from "./approvals.js";
import { bankDetailsPolicy } from "./bank-details.js";
import { CHAT_CONSOLE_BASELINE, chatConsolePolicy } from "./chat-console.js";
import { consultancyClientNotices } from "./client-booking-notices.js";
import { dayPhonePolicy } from "./day-phone.js";
import { familyBudgetPolicy } from "./family-budget-view.js";
import { guestRemindersPolicy } from "./guest-reminders.js";
import { guestTiers } from "./guest-settings.js";
import { largeChangesPolicy } from "./large-changes.js";
import { LEAD_QUESTIONNAIRE_BASELINE, leadQuestionnaireTemplate } from "./lead-questionnaire.js";
import { legalVersions } from "./legal-consent.js";
import { reconciliationPolicy } from "./payment-reconciliation.js";
import { paymentRemindersPolicy } from "./payment-reminders.js";
import { marginTargetPolicy } from "./report-costs.js";
import { DEFAULT_NOTIFICATION_TEMPLATES, notificationTemplates } from "./notification-templates.js";
import { retentionPolicy } from "./retention.js";
import { roomReleasePolicy } from "./room-blocks.js";
import { finalAccountPolicy } from "./final-account.js";
import { incidentPolicy } from "./incidents.js";
import { closingPolicy } from "./closing-list.js";
import { rosterPolicy } from "./roster.js";
import { serviceKey } from "./service-agreements.js";
import { vendorAvailabilityPolicy } from "./vendor-availability.js";
import { vendorConfirmationPolicy } from "./wedding-late.js";

/**
 * Configuration, not code (api.md): plans, prices, demo limits, labels, templates, thresholds and
 * feature switches are `configurations` rows read through one typed accessor. This registry is the
 * single source of each key's shape and the code's baseline value; a `configurations` row of the
 * same key overrides the baseline, and a row that does not match the shape is refused. Keys are
 * enumerated here (data.md: statuses and keys are code, their values are configuration).
 *
 * @example
 * const { staffMinutes } = await config.get("session.idle_timeouts");
 */

/** Server-side session idle timeouts (security.md: staff 12 h, client 30 d). */
export const sessionIdleTimeouts = z.object({
  staffMinutes: z.number().int().positive(),
  clientMinutes: z.number().int().positive(),
  demoMinutes: z.number().int().positive(),
});
export type SessionIdleTimeouts = z.infer<typeof sessionIdleTimeouts>;

/** Which notification channels are on by default before a person sets a preference. */
export const notificationChannelDefaults = z.object({
  inApp: z.boolean(),
  email: z.boolean(),
  sms: z.boolean(),
  whatsapp: z.boolean(),
  push: z.boolean(),
});
export type NotificationChannelDefaults = z.infer<typeof notificationChannelDefaults>;

/** Feature switches by name; an absent name is off. */
export const featureFlags = z.record(z.string(), z.boolean());
export type FeatureFlags = z.infer<typeof featureFlags>;

/** Subscription lifecycle thresholds (feature 8.3): the notice window before a term ends (AC-02.7). */
export const subscriptionPolicy = z.object({
  expiryNoticeDays: z.number().int().nonnegative(),
  /**
   * How long a purchase may wait for its payment before the System cancels the `pending_payment`
   * subscription it left (D-214). Defaulted, so a stored policy from before it still reads.
   */
  unpaidOrderDays: z.number().int().min(1).max(90).default(7),
});
export type SubscriptionPolicy = z.infer<typeof subscriptionPolicy>;

/**
 * The demo's catalogue limits (Q3, D-207): how many destinations the demo set may span and how many hotels
 * it may hold in each. AMPM decided three locations with one real hotel each; the admin may change them.
 */
export const demoCatalogueLimits = z.object({
  maxDestinations: z.number().int().min(1).max(20),
  maxHotelsPerDestination: z.number().int().min(1).max(10),
});
export type DemoCatalogueLimits = z.infer<typeof demoCatalogueLimits>;

/** Hotel verification freshness (feature 9.2, AC-04): a verification older than this many days is stale. */
export const hotelVerificationPolicy = z.object({
  maxAgeDays: z.number().int().positive(),
  /** The verification queue's "due soon" window in days (TW-24, D-235); unset reads as 30. */
  dueSoonDays: z.number().int().positive().max(365).optional(),
});
export type HotelVerificationPolicy = z.infer<typeof hotelVerificationPolicy>;

/**
 * The cuisine choices offered for a hotel (D-178): the staff editor's chips, and the labels an import may
 * use. A hotel may also carry {@link HOTEL_CUISINE_OTHER}.
 */
export const hotelCuisineOptions = z.object({
  options: z.array(z.string().trim().min(1).max(60)).min(1).max(50),
});
export type HotelCuisineOptions = z.infer<typeof hotelCuisineOptions>;

/** The cuisine label for anything outside the configured options. */
export const HOTEL_CUISINE_OTHER = "Other";

/**
 * Which hotel-consultancy services AMPM charges for (R8, feature 10.2, AC-05.7). A hotel enquiry can
 * progress through availability checking for free; moving it into a chargeable stage (negotiation)
 * requires an active service agreement. The set is configuration, not code — AMPM can make a service
 * free by removing its key — so the gate reads it through the accessor, never a literal.
 */
export const consultancyChargeablePolicy = z.object({
  chargeableServiceKeys: z.array(serviceKey),
});
export type ConsultancyChargeablePolicy = z.infer<typeof consultancyChargeablePolicy>;

/**
 * Whether booking-milestone amounts are shown to the client (W-14, feature 10.5, AC-05.6). A milestone
 * has a single `amount` column the client MAY see — only where the client pays the hotel directly — so
 * the default is hidden and the client serialiser omits the amount unless this flag is on. Configuration,
 * not code, so AMPM can flip it without a deploy once it confirms the payment arrangement.
 */
export const consultancyMilestoneVisibilityPolicy = z.object({
  milestoneAmountsVisible: z.boolean(),
});
export type ConsultancyMilestoneVisibilityPolicy = z.infer<
  typeof consultancyMilestoneVisibilityPolicy
>;

/**
 * The disk guard (D-177), in GiB: the worker's disk check (`system.disk_check`) alerts the Super Admin and
 * the Hotel team below `warnGiB` free, and calls it critical below `floorGiB`, where the hotel form's new
 * uploads are refused (Slice 9). The floor is never under 9 GiB, 1 GiB above the 8 GB a deploy needs.
 */
export const storageDiskGuard = z
  .object({
    floorGiB: z.number().min(9).max(1000),
    warnGiB: z.number().max(1000),
  })
  .refine((guard) => guard.warnGiB > guard.floorGiB, {
    message: "The warning level must be above the floor",
    path: ["warnGiB"],
  });
export type StorageDiskGuard = z.infer<typeof storageDiskGuard>;

/**
 * The hotel information form's mode (D-188 §6, plan §4.10): `off` answers 404 on every public route and
 * sends nothing to a hotel; `test_only` admits only requests marked as tests; `on` admits every request.
 */
export const hotelFormMode = z.enum(["off", "test_only", "on"]);
export type HotelFormMode = z.infer<typeof hotelFormMode>;

/**
 * The hotel information form's policy (D-188 §6): the mode, read past the configuration cache
 * (`ConfigService.getFresh`) by the API and the worker; a link's lifetime in days and how far past its
 * first expiry it may be extended; the days a merged request stays status-only; the people a request may
 * verify; and the reply-to address of hotel-form email and the help contact the form shows (decision 21).
 * The reply-to and the help contact start empty: AMPM's admin mailbox is a real address, which the
 * repository never carries, so a Super Admin sets them. `smsDailyCap` (D-189 §3) is the most hotel-form
 * codes sent by SMS in a day across every request; it applies in SMS mode only, and when it trips the code
 * routes answer 503 until the next day.
 *
 * Every field carries a default, its baseline, and a field a later slice adds must carry one too: the
 * seed never rewrites a stored row, so a value stored before a field existed lacks it, and without a
 * default `get`, `getFresh` and the admin configuration list would answer 500. A field this schema does
 * not know is dropped, not refused, so a release still reads a value a later release wrote (a rollback).
 */
export const hotelFormPolicy = z.object({
  mode: hotelFormMode.default("off"),
  linkValidityDays: z.number().int().min(1).max(90).default(30),
  maxExtensionDays: z.number().int().min(0).max(60).default(60),
  statusOnlyDays: z.number().int().min(0).max(30).default(7),
  maxPeople: z.number().int().min(1).max(20).default(10),
  replyTo: z.string().trim().toLowerCase().email().max(255).nullable().default(null),
  helpContact: z.string().trim().min(1).max(300).nullable().default(null),
  smsDailyCap: z.number().int().min(1).max(10_000).default(300),
});
export type HotelFormPolicy = z.infer<typeof hotelFormPolicy>;

const MIB = 1024 * 1024;

/**
 * The hotel form's upload budgets (D-197 §2; plan §4.5 "Budgets"), per request unless said otherwise: the
 * live photos and documents, the bytes retained (removed and replaced files count, and a registered file
 * while it holds its reservation), the removals or replacements in a day, the bytes one person may send,
 * and how long a registered file holds its reservation before it expires unsent. Each field carries a
 * default, its baseline, as `hotel_form.policy`'s do, and a field this schema does not know is dropped.
 */
export const hotelFormUploadLimits = z.object({
  photosPerRequest: z.number().int().min(1).max(500).default(80),
  documentsPerRequest: z.number().int().min(1).max(100).default(20),
  bytesPerRequest: z
    .number()
    .int()
    .min(10 * MIB)
    .max(2048 * MIB)
    .default(250 * MIB),
  removalsPerDay: z.number().int().min(1).max(200).default(20),
  bytesPerPerson: z
    .number()
    .int()
    .min(10 * MIB)
    .max(2048 * MIB)
    .default(150 * MIB),
  registrationMinutes: z.number().int().min(5).max(120).default(30),
});
export type HotelFormUploadLimits = z.infer<typeof hotelFormUploadLimits>;

/** One registry entry; the helper makes the compiler check the baseline against its own schema. */
function entry<S extends z.ZodType>(
  schema: S,
  baseline: z.infer<S>,
): { schema: S; default: z.infer<S> } {
  return { schema, default: baseline };
}

export const CONFIG_REGISTRY = {
  "session.idle_timeouts": entry(sessionIdleTimeouts, {
    staffMinutes: 12 * 60,
    clientMinutes: 30 * 24 * 60,
    // The demo follows the client window until Q3 decides otherwise.
    demoMinutes: 30 * 24 * 60,
  }),
  "notification.default_channels": entry(notificationChannelDefaults, {
    inApp: true,
    email: true,
    sms: false,
    whatsapp: false,
    push: false,
  }),
  "feature.flags": entry(featureFlags, {}),
  "subscription.policy": entry(subscriptionPolicy, { expiryNoticeDays: 7, unpaidOrderDays: 7 }),
  "hotel.verification_policy": entry(hotelVerificationPolicy, { maxAgeDays: 90, dueSoonDays: 30 }),
  "demo.catalogue": entry(demoCatalogueLimits, { maxDestinations: 3, maxHotelsPerDestination: 1 }),
  "hotel.cuisine_options": entry(hotelCuisineOptions, {
    options: [
      "Indian",
      "North Indian",
      "South Indian",
      "Rajasthani",
      "Continental",
      "Asian",
      "Chinese",
      "Italian",
      "Mediterranean",
      "Jain food on request",
    ],
  }),
  "consultancy.chargeable_services": entry(consultancyChargeablePolicy, {
    // R8 baseline: availability checking is free; the rest of the hotel-assistance pipeline is paid.
    chargeableServiceKeys: ["negotiation", "site_visit", "contract_review", "booking_assistance"],
  }),
  "consultancy.milestone_amounts_visible": entry(consultancyMilestoneVisibilityPolicy, {
    // W-14 default: milestone amounts stay hidden from the client until AMPM confirms the client pays
    // the hotel directly.
    milestoneAmountsVisible: false,
  }),
  "storage.disk_guard": entry(storageDiskGuard, { floorGiB: 9, warnGiB: 12 }),
  // D-188 §6: off until a Super Admin switches it, so nothing reaches a hotel before then. The baseline
  // is the schema's defaults, so the two can never differ.
  "hotel_form.policy": entry(hotelFormPolicy, hotelFormPolicy.parse({})),
  // D-197 §2: the plan's budgets, the schema's defaults as the baseline, as above.
  "hotel_form.upload_limits": entry(hotelFormUploadLimits, hotelFormUploadLimits.parse({})),
  // D-223: the staff chat console's canned replies and the unassigned wait (TW-98).
  "chat.console": entry(chatConsolePolicy, CHAT_CONSOLE_BASELINE),
  // The privacy notice's version matches the one leads record (PRIVACY_NOTICE_VERSION, AC-27.1).
  "legal.versions": entry(legalVersions, { privacy: "2026-10", terms: "2026-10" }),
  "notification.templates": entry(notificationTemplates, DEFAULT_NOTIFICATION_TEMPLATES),
  // D-234: the lead questionnaire's questions (TW-11), a starter set the Super Admin edits (TW-93).
  "crm.lead_questionnaire": entry(leadQuestionnaireTemplate, LEAD_QUESTIONNAIRE_BASELINE),
  // D-239: when a captured payment counts as not settled, and how far back each run looks (TW-80).
  "finance.reconciliation": entry(reconciliationPolicy, reconciliationPolicy.parse({})),
  // D-265: how long before a visit or a booking step the client is reminded, and which steps make one notice.
  "consultancy.client_notices": entry(consultancyClientNotices, consultancyClientNotices.parse({})),
  // D-317: how long a wedding's family has to answer, when it is reminded, and how many must say yes.
  "approvals.policy": entry(approvalsPolicy, approvalsPolicy.parse({})),
  // D-325: when a wedding's family is reminded of an invoice AMPM sent them.
  "finance.payment_reminders": entry(paymentRemindersPolicy, paymentRemindersPolicy.parse({})),
  // D-326: the account a wedding's family pays into; empty until AMPM fills it in.
  "finance.bank_details": entry(bankDetailsPolicy, bankDetailsPolicy.parse({})),
  // D-326 (R7): which amounts of its budget a wedding's family sees.
  "budget.family_view": entry(familyBudgetPolicy, familyBudgetPolicy.parse({})),
  // D-327 (R18, Q25): how far a money change goes before everyone it touches looks again.
  "weddings.large_changes": entry(largeChangesPolicy, largeChangesPolicy.parse({})),
  // D-328 (GP-21): how long AMPM counts on what a vendor said of its days.
  "vendors.availability": entry(vendorAvailabilityPolicy, vendorAvailabilityPolicy.parse({})),
  // D-340 (AC-29.4): how long before its day a vendor should have signed.
  "vendors.confirmation": entry(vendorConfirmationPolicy, vendorConfirmationPolicy.parse({})),
  // D-354: the groups a wedding's households are sorted into; a household keeps the name it was given.
  "guests.tiers": entry(guestTiers, { options: ["VIP", "Family", "Friends"] }),
  // D-375 (U-5): when homes that have not answered are reminded, and when somebody calls them.
  "guests.reminders": entry(guestRemindersPolicy, guestRemindersPolicy.parse({})),
  // D-382: how long before rooms go back to a hotel the wedding's team is told.
  "rooms.release": entry(roomReleasePolicy, roomReleasePolicy.parse({})),
  "wedding_day.roster": entry(rosterPolicy, rosterPolicy.parse({})),
  "wedding_day.incidents": entry(incidentPolicy, incidentPolicy.parse({})),
  "wedding_day.phone": entry(dayPhonePolicy, dayPhonePolicy.parse({})),
  // D-427: how long a family reads its wedding after it closed.
  "wedding_day.closing": entry(closingPolicy, closingPolicy.parse({})),
  // D-395: how long guests, their identity documents and enquiries are kept before a Super Admin is asked to let them go.
  "retention.periods": entry(retentionPolicy, retentionPolicy.parse({})),
  // D-342: how much of a wedding's price AMPM means to keep; the report of its margins says who is under it.
  "finance.margin_target": entry(marginTargetPolicy, marginTargetPolicy.parse({})),
  // D-426: whether whoever prepares a wedding's final account may approve it too.
  "finance.final_account": entry(finalAccountPolicy, finalAccountPolicy.parse({})),
};

/** A known configuration key. */
export type ConfigKey = keyof typeof CONFIG_REGISTRY;

/** The typed value behind a configuration key. */
export type ConfigValue<K extends ConfigKey> = z.infer<(typeof CONFIG_REGISTRY)[K]["schema"]>;

/** Whether a string names a configuration key in the registry (so an unknown key is refused). */
export function isConfigKey(key: string): key is ConfigKey {
  return Object.hasOwn(CONFIG_REGISTRY, key);
}

/** The body of a configuration write; `value` is validated against the key's own schema in the service. */
export const configWriteRequest = z.object({ value: z.unknown() });
export type ConfigWriteRequest = z.infer<typeof configWriteRequest>;

/** A configuration key and its current value, returned by a read or a write. */
export const configView = z.object({ key: z.string(), value: z.unknown() });
export type ConfigView = z.infer<typeof configView>;

/**
 * Every configuration key and its current value, returned by the admin inventory read
 * (`GET /admin/configurations`). The registry is a fixed, small set (data.md: keys are code), so the
 * inventory is returned whole — not cursor-paginated like a dynamic table.
 */
export const configListView = z.object({ entries: z.array(configView) });
export type ConfigListView = z.infer<typeof configListView>;
