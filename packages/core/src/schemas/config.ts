import { z } from "zod";

import { CHAT_CONSOLE_BASELINE, chatConsolePolicy } from "./chat-console.js";
import { legalVersions } from "./legal-consent.js";
import { serviceKey } from "./service-agreements.js";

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

/**
 * Per-channel content for one notification template; `{{var}}` placeholders are filled at delivery.
 * Only the channels the service renders through the adapter are modelled; in-app is rendered by the
 * client from the templateKey and entity, so it has no block here.
 */
export const notificationTemplate = z.object({
  email: z.object({ subject: z.string(), html: z.string(), text: z.string() }).optional(),
  sms: z.object({ text: z.string() }).optional(),
  whatsapp: z.object({ providerTemplateId: z.string(), params: z.array(z.string()) }).optional(),
  push: z.object({ title: z.string(), body: z.string() }).optional(),
});
export type NotificationTemplate = z.infer<typeof notificationTemplate>;

/**
 * Notification templates by `templateKey` (e.g. `staff.invite`); editable configuration (api.md).
 * English-only for now; a locale dimension is deferred (sprint-5 brief 5.2) — add a per-locale layer
 * when a second locale lands.
 */
export const notificationTemplates = z.record(z.string(), notificationTemplate);
export type NotificationTemplates = z.infer<typeof notificationTemplates>;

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
  "hotel.verification_policy": entry(hotelVerificationPolicy, { maxAgeDays: 90 }),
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
  "notification.templates": entry(notificationTemplates, {
    "staff.invite": {
      email: {
        subject: "Your AMPM invitation",
        html: '<p>Hi {{name}},</p>\n<p>You have been invited to join the AMPM team. <a href="{{activationUrl}}">Activate your account</a> to get started.</p>\n<p>This invitation expires in 7 days.</p>',
        text: "Hi {{name}},\n\nYou have been invited to join the AMPM team. Activate your account:\n{{activationUrl}}\n\nThis invitation expires in 7 days.",
      },
    },
    "client.invite": {
      email: {
        subject: "Your AMPM wedding portal invitation",
        html: '<p>Hi {{name}},</p>\n<p>You have been invited to your wedding portal on AMPM. <a href="{{activationUrl}}">Activate your account</a> to view your plans.</p>\n<p>This invitation expires in 7 days.</p>',
        text: "Hi {{name}},\n\nYou have been invited to your wedding portal on AMPM. Activate your account:\n{{activationUrl}}\n\nThis invitation expires in 7 days.",
      },
    },
    // A client account suspended or restored by SA or FA (Flow 12, D-215), by email to its primary
    // contact, who cannot sign in to read an in-app notice. No reason and no amount: those stay internal.
    "client_account.suspended": {
      email: {
        subject: "Your AMPM account is paused",
        html: "<p>Hi {{name}},</p>\n<p>Your AMPM account has been paused, so you can't sign in to the app for now. Your saved hotels, requests and records are kept.</p>\n<p>Please reply to this email or contact your AMPM relationship manager to restore it.</p>",
        text: "Hi {{name}},\n\nYour AMPM account has been paused, so you can't sign in to the app for now. Your saved hotels, requests and records are kept.\n\nPlease reply to this email or contact your AMPM relationship manager to restore it.",
      },
    },
    "client_account.reinstated": {
      email: {
        subject: "Your AMPM account is active again",
        html: "<p>Hi {{name}},</p>\n<p>Your AMPM account is active again. You can sign in to the app with a code sent to your mobile.</p>",
        text: "Hi {{name}},\n\nYour AMPM account is active again. You can sign in to the app with a code sent to your mobile.",
      },
    },
    // AMPM replied in live chat while no app of the account was open (W4 slice 4c, D-222). Who replied
    // and the conversation's subject, never the message: the app shows it after sign-in.
    "chat.message": {
      email: {
        subject: "AMPM replied: {{subject}}",
        html: '<p>Hi {{name}},</p>\n<p>{{sender}} from AMPM replied in your conversation "{{subject}}".</p>\n<p><a href="{{conversationUrl}}">Open the conversation</a> to read it and reply.</p>',
        text: 'Hi {{name}},\n\n{{sender}} from AMPM replied in your conversation "{{subject}}".\n\nOpen the conversation to read it and reply:\n{{conversationUrl}}',
      },
    },
    "auth.password_reset": {
      email: {
        subject: "Reset your AMPM password",
        html: '<p>Hi {{name}},</p>\n<p>Someone asked to reset the password of your AMPM account. <a href="{{resetUrl}}">Choose a new password</a>.</p>\n<p>The link works once and expires in 60 minutes. If you did not ask for this, ignore this email: your password stays the same.</p>',
        text: "Hi {{name}},\n\nSomeone asked to reset the password of your AMPM account. Choose a new password:\n{{resetUrl}}\n\nThe link works once and expires in 60 minutes. If you did not ask for this, ignore this email: your password stays the same.",
      },
    },
    // The worker's disk check (D-177), to the Super Admin and the Hotel team, in-app and by email. The
    // figures are GiB, as people say GB. Its recovery notice is in-app only, so it has no block here.
    "system.disk_low": {
      email: {
        subject: "AMPM server disk space is low",
        html: "<p>The AMPM server has {{freeGb}} GB of disk free, below the {{warnGb}} GB warning level.</p>\n<p>Below the {{floorGb}} GB floor, new hotel-form uploads are refused until space is freed.</p>",
        text: "The AMPM server has {{freeGb}} GB of disk free, below the {{warnGb}} GB warning level.\n\nBelow the {{floorGb}} GB floor, new hotel-form uploads are refused until space is freed.",
      },
    },
    "system.disk_critical": {
      email: {
        subject: "AMPM server disk space is below the floor",
        html: "<p>The AMPM server has {{freeGb}} GB of disk free, below the {{floorGb}} GB floor: new hotel-form uploads are refused until space is freed.</p>",
        text: "The AMPM server has {{freeGb}} GB of disk free, below the {{floorGb}} GB floor: new hotel-form uploads are refused until space is freed.",
      },
    },
    // The hotel form's staff notices (D-190 §4), to the active Super Admin and Hotel team staff, in-app
    // and by email: a submit and a correction request. They carry the reference, the catalogue's hotel
    // name or the staff label, and a link into the app; never text a hotel typed, so a correction is read
    // only in the app. `system.hotel_form_withdrawal` goes in-app only, so it has no block here. They sit
    // outside the `hotel_form.` family, whose send gate is for messages to a hotel.
    // A demo prospect asked to talk (DM-01, D-206), to the lead's owner (or every Sales Manager when it
    // has none), in-app and by email: the lead's name, what was asked and a link to the lead. Never the
    // prospect's own words, which are read on the lead's timeline in the app.
    "crm.demo_contact": {
      email: {
        subject: "{{leadName}} asked {{ask}} from the AMPM demo",
        html: '<p>{{leadName}} asked {{ask}} from the AMPM demo.</p>\n<p><a href="{{link}}">Open the lead in the AMPM app</a></p>',
        text: "{{leadName}} asked {{ask}} from the AMPM demo.\n\nOpen the lead in the AMPM app: {{link}}",
      },
    },
    "system.hotel_form_submitted": {
      email: {
        subject: "Hotel information form submitted: {{reference}}",
        html: '<p>{{hotelName}} submitted its hotel information form (request {{reference}}).</p>\n<p><a href="{{link}}">Review it in the AMPM app</a></p>',
        text: "{{hotelName}} submitted its hotel information form (request {{reference}}).\n\nReview it in the AMPM app: {{link}}",
      },
    },
    "system.hotel_form_correction": {
      email: {
        subject: "Correction requested on {{reference}}",
        html: '<p>Someone at {{hotelName}} asked for a correction to its submitted hotel information form (request {{reference}}).</p>\n<p><a href="{{link}}">Read it in the AMPM app</a></p>',
        text: "Someone at {{hotelName}} asked for a correction to its submitted hotel information form (request {{reference}}).\n\nRead it in the AMPM app: {{link}}",
      },
    },
    // The hotel form's daily digest (Slice 14, D-201; plan §4.10), to the active Super Admin and Hotel
    // team staff, in-app and by email: the last day's request events counted, and where requests stand.
    // Figures only, never a hotel's name or anything a hotel typed. Sent only on a day with something in it.
    "system.hotel_form_digest": {
      email: {
        subject: "Hotel information form: the day in brief",
        html: '<p>In the last day: {{created}} requests created, {{codes}} codes requested, {{submitted}} forms submitted, {{changesRequested}} sent back for changes, {{merged}} applied to the catalogue, {{reminders}} reminders sent, {{corrections}} corrections and {{withdrawals}} consent withdrawals or removal requests.</p>\n<p>Now: {{waiting}} waiting for review, {{inReview}} in review, {{expiringSoon}} links expiring within three days.</p>\n<p><a href="{{link}}">Open the requests in the AMPM app</a></p>',
        text: "In the last day: {{created}} requests created, {{codes}} codes requested, {{submitted}} forms submitted, {{changesRequested}} sent back for changes, {{merged}} applied to the catalogue, {{reminders}} reminders sent, {{corrections}} corrections and {{withdrawals}} consent withdrawals or removal requests.\n\nNow: {{waiting}} waiting for review, {{inReview}} in review, {{expiringSoon}} links expiring within three days.\n\nOpen the requests in the AMPM app: {{link}}",
      },
    },
    // A hotel information request's link (D-188 §5), to the recipient AMPM entered. It carries the
    // reference, the catalogue's hotel name or the staff label, the expiry and the link: never text a
    // hotel typed. The link is a fragment link (`#k=`), so the secret stays out of server logs.
    "hotel_form.link": {
      email: {
        subject: "AMPM hotel information request {{reference}}",
        html: '<p>Hello,</p>\n<p>AMPM is asking for up-to-date information about {{hotelName}} (request {{reference}}). Please fill in the hotel information form through this secure link:</p>\n<p><a href="{{link}}">Open the hotel information form</a></p>\n<p>The link works until {{expiresOn}}. Share it only with your hotel\'s management and the colleagues who help you fill in the form: anyone who has the link can take part.</p>\n<p>If you were not expecting this email, you can ignore it.</p>',
        text: "Hello,\n\nAMPM is asking for up-to-date information about {{hotelName}} (request {{reference}}). Please fill in the hotel information form through this secure link:\n{{link}}\n\nThe link works until {{expiresOn}}. Share it only with your hotel's management and the colleagues who help you fill in the form: anyone who has the link can take part.\n\nIf you were not expecting this email, you can ignore it.",
      },
    },
    // A hotel information request's "changes requested" notice (plan §4.6), to the recipient AMPM
    // entered. It carries the reference and the catalogue's hotel name or the staff label only: no link
    // (the hotel reopens through the link already sent) and never text a hotel typed, so the review's
    // note is read only in the form.
    "hotel_form.changes": {
      email: {
        subject: "Changes requested on your hotel information form ({{reference}})",
        html: "<p>Hello,</p>\n<p>AMPM has reviewed the hotel information form for {{hotelName}} (request {{reference}}) and asked for some changes before it can be accepted.</p>\n<p>Please reopen the form through the secure link we already sent you, read the notes there, and submit it again.</p>\n<p>If you were not expecting this email, you can ignore it.</p>",
        text: "Hello,\n\nAMPM has reviewed the hotel information form for {{hotelName}} (request {{reference}}) and asked for some changes before it can be accepted.\n\nPlease reopen the form through the secure link we already sent you, read the notes there, and submit it again.\n\nIf you were not expecting this email, you can ignore it.",
      },
    },
    // A hotel information request's reminder (Slice 14, D-201), to the recipient AMPM entered: no code a
    // week after the link was sent, the link three days from expiry, or staff's Remind. It never carries
    // the link, which the hotel may have forwarded: it gives the date the link was sent and asks the hotel
    // to ask AMPM for a new one if it was lost. Reference and hotel name only, never text a hotel typed.
    "hotel_form.reminder": {
      email: {
        subject: "Reminder: AMPM hotel information request {{reference}}",
        html: "<p>Hello,</p>\n<p>On {{sentOn}} AMPM sent a secure link to the hotel information form for {{hotelName}} (request {{reference}}). The link works until {{expiresOn}}.</p>\n<p>Please open the form through that link and submit it before then. If you cannot find the email, reply to this one and AMPM will send a new link: a new link stops every copy of the old one working.</p>\n<p>If you were not expecting this email, you can ignore it.</p>",
        text: "Hello,\n\nOn {{sentOn}} AMPM sent a secure link to the hotel information form for {{hotelName}} (request {{reference}}). The link works until {{expiresOn}}.\n\nPlease open the form through that link and submit it before then. If you cannot find the email, reply to this one and AMPM will send a new link: a new link stops every copy of the old one working.\n\nIf you were not expecting this email, you can ignore it.",
      },
    },
    // The merge's notices (D-198; plan §4.6, §9.3): the thank-you to the address AMPM entered, the
    // notice to a contact whose phone or email the merge changed (at their previous address), and the
    // notice to a person the hotel named as a contact once AMPM adopts their details. Each carries the
    // reference and the hotel's name only, never text a hotel typed, and no link.
    "hotel_form.thanks": {
      email: {
        subject: "Thank you: your hotel information form is accepted ({{reference}})",
        html: "<p>Hello,</p>\n<p>Thank you for completing the hotel information form for {{hotelName}} (request {{reference}}). AMPM has reviewed it and added the details to its records.</p>\n<p>There is nothing more to do. If anything changes, reply to this email.</p>",
        text: "Hello,\n\nThank you for completing the hotel information form for {{hotelName}} (request {{reference}}). AMPM has reviewed it and added the details to its records.\n\nThere is nothing more to do. If anything changes, reply to this email.",
      },
    },
    "hotel_form.contact_changed": {
      email: {
        subject: "Your contact details at {{hotelName}} were updated ({{reference}})",
        html: "<p>Hello,</p>\n<p>AMPM has updated the phone number or email address it holds for you as a contact at {{hotelName}}, from a hotel information form (request {{reference}}).</p>\n<p>If you did not expect this change, reply to this email and AMPM will look into it.</p>",
        text: "Hello,\n\nAMPM has updated the phone number or email address it holds for you as a contact at {{hotelName}}, from a hotel information form (request {{reference}}).\n\nIf you did not expect this change, reply to this email and AMPM will look into it.",
      },
    },
    "hotel_form.named_contact": {
      email: {
        subject: "You were named as a contact for {{hotelName}} ({{reference}})",
        html: "<p>Hello,</p>\n<p>{{hotelName}} named you as its contact for weddings and events in a hotel information form sent to AMPM (request {{reference}}). AMPM keeps your name, role, phone number and email address to contact you about enquiries for the hotel.</p>\n<p>If you object, reply to this email and AMPM will remove your details.</p>",
        text: "Hello,\n\n{{hotelName}} named you as its contact for weddings and events in a hotel information form sent to AMPM (request {{reference}}). AMPM keeps your name, role, phone number and email address to contact you about enquiries for the hotel.\n\nIf you object, reply to this email and AMPM will remove your details.",
      },
    },
    // The client sign-in code (D-147). DLT registers this text with {#var#} in place of {{code}}; the
    // code leads so phones can offer to fill it in. Keep the wording and the registered template equal.
    "auth.client_otp": {
      sms: {
        text: "{{code}} is your AMPM sign-in code. It expires in 5 minutes. Do not share it with anyone. - AMPM",
      },
    },
    // A hotel information form code (D-174, D-189 §2), sent in SMS mode only, to the mobile its person
    // gave; its own DLT template (SMS_HOTEL_FORM_TEMPLATE) registers this text with {#var#} in place of
    // {{code}}. Keep the wording and the registered template equal.
    "hotel_form.code": {
      sms: {
        text: "{{code}} is your AMPM verification code for the hotel information form. It is valid for 5 minutes. Do not share it. -AMPM",
      },
    },
  }),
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
