import {
  GUESTS_FEATURE,
  hotelFormMode,
  serviceKey,
  TEAM_LOOK_FEATURE,
  TEAM_LOOK_TRIAL,
  WEDDINGS_FEATURE,
} from "@ampm/core";

import type { ConfigEditField } from "./configuration-field";
import { GUEST_REMINDERS, RETENTION_PERIODS, ROOM_RELEASE } from "./configuration-guests.fields";
import {
  BANK_DETAILS,
  FAMILY_BUDGET_VIEW,
  LARGE_CHANGES,
  MARGIN_TARGET,
  PAYMENT_REMINDERS,
} from "./configuration-money.fields";

/*
 * The fields the configuration editor shows for each key it can edit (admin console). The bounds here
 * only make a field's message friendly; the key's own `@ampm/core` schema, which the API enforces on the
 * write, re-checks every assembled value (configuration.edit.ts). A key with no entry stays read-only.
 */

export const FLAG_MAP_PATH = "flags";

const HOTEL_FORM_POLICY: readonly ConfigEditField[] = [
  {
    path: "mode",
    label: "Hotels can fill in the form",
    kind: "choice",
    options: hotelFormMode.options,
    optionHelp: {
      off: "No link opens, and no hotel gets an email.",
      test_only: "Only forms marked as tests reach a hotel.",
      on: "Every link opens the form, and hotels get their email.",
    },
    help: "It counts from the next link and the next email.",
  },
  {
    path: "linkValidityDays",
    label: "A link works for, in days",
    kind: "int",
    min: 1,
    max: 90,
  },
  {
    path: "maxExtensionDays",
    label: "You can make it longer by, in days",
    kind: "int",
    min: 0,
    max: 60,
  },
  {
    path: "statusOnlyDays",
    label: "A used form can be looked at for, in days",
    kind: "int",
    min: 0,
    max: 30,
  },
  { path: "maxPeople", label: "People on one form", kind: "int", min: 1, max: 20 },
  {
    path: "replyTo",
    label: "Hotels write back to",
    kind: "text",
    maxLength: 255,
    keyboard: "email",
    invalid: "Enter an email such as desk@ampm.example",
    help: "The email address their replies go to. Leave it empty for none.",
  },
  {
    path: "helpContact",
    label: "Hotels ask for help from",
    kind: "text",
    maxLength: 300,
    help: "Shown on the form. Leave it empty to show nobody.",
  },
  {
    path: "smsDailyCap",
    label: "Codes by text message, each day",
    kind: "int",
    min: 1,
    max: 10000,
    help: "For all hotels together. After that, new codes wait until the next day.",
  },
];

export const CONFIG_EDIT_FIELDS: Readonly<Record<string, readonly ConfigEditField[]>> = {
  "session.idle_timeouts": [
    { path: "staffMinutes", label: "Your team, in minutes", kind: "int", min: 1 },
    { path: "clientMinutes", label: "Clients, in minutes", kind: "int", min: 1 },
    { path: "demoMinutes", label: "Demo visitors, in minutes", kind: "int", min: 1 },
  ],
  "notification.default_channels": [
    { path: "inApp", label: "In the app", kind: "boolean" },
    { path: "email", label: "Email", kind: "boolean" },
    { path: "sms", label: "Text message", kind: "boolean" },
    { path: "whatsapp", label: "WhatsApp", kind: "boolean" },
    { path: "push", label: "Phone alert", kind: "boolean" },
  ],
  "feature.flags": [
    {
      path: FLAG_MAP_PATH,
      label: "Parts of AMPM",
      kind: "flagMap",
      options: [WEDDINGS_FEATURE, GUESTS_FEATURE, TEAM_LOOK_TRIAL, TEAM_LOOK_FEATURE],
      optionHelp: {
        [WEDDINGS_FEATURE]: "Plan weddings in AMPM. Each family gets pages of its own.",
        [GUESTS_FEATURE]: "Needs Weddings on too. We are still building it.",
        [TEAM_LOOK_TRIAL]: "Try it first. Nobody else sees it.",
        [TEAM_LOOK_FEATURE]: "Clients see no change.",
      },
      help: "One that isn’t here is off.",
    },
  ],
  "subscription.policy": [
    {
      path: "expiryNoticeDays",
      label: "We say a plan ends soon, days before",
      kind: "int",
      min: 0,
    },
    {
      path: "unpaidOrderDays",
      label: "An unpaid order is cancelled after, in days",
      kind: "int",
      min: 1,
      max: 90,
      help: "AMPM cancels the plan it was for.",
    },
  ],
  "hotel.verification_policy": [
    { path: "maxAgeDays", label: "Rates count as old after, in days", kind: "int", min: 1 },
    {
      path: "dueSoonDays",
      label: "We ask you to check them, days before",
      kind: "int",
      min: 1,
      max: 365,
      help: "From then on they show in Rates to check.",
    },
  ],
  "legal.versions": [
    {
      path: "privacy",
      label: "Privacy notice to say yes to",
      kind: "text",
      maxLength: 32,
      help: "Publishing a privacy notice in Legal texts sets this. Everyone who said yes to an older one is asked again.",
    },
    {
      path: "terms",
      label: "Terms to say yes to",
      kind: "text",
      maxLength: 32,
      help: "Publishing terms in Legal texts sets this. Everyone who said yes to older ones is asked again.",
    },
  ],
  "demo.catalogue": [
    { path: "maxDestinations", label: "Places in the demo", kind: "int", min: 1, max: 20 },
    {
      path: "maxHotelsPerDestination",
      label: "Hotels in each of them",
      kind: "int",
      min: 1,
      max: 10,
    },
  ],
  "consultancy.chargeable_services": [
    {
      path: "chargeableServiceKeys",
      label: "Services a client pays for",
      kind: "enumSet",
      options: serviceKey.options,
    },
  ],
  "consultancy.client_notices": [
    {
      path: "visitReminderDays",
      label: "We remind a client of a hotel visit, days before",
      kind: "int",
      min: 0,
      max: 14,
      help: "Only a confirmed visit. 0 sends no reminder.",
    },
    {
      path: "stepReminderDays",
      label: "We remind a client of a booking step, days before",
      kind: "int",
      min: 0,
      max: 30,
      help: "Signing, paying and the rooming list. 0 sends no reminder.",
    },
    {
      path: "stepsTogetherMinutes",
      label: "Booking steps share one message for, in minutes",
      kind: "int",
      min: 0,
      max: 1440,
      help: "Steps added, or done, close together. 0 sends a message for each.",
    },
  ],
  "approvals.policy": [
    {
      path: "answerWithinDays",
      label: "A family has this long to decide, in days",
      kind: "int",
      min: 1,
      max: 60,
      help: "When nobody chose a day. Nothing closes after it.",
    },
    {
      path: "remindDaysBefore",
      label: "We remind them, days before",
      kind: "int",
      min: 0,
      max: 14,
      help: "Only those who have not answered. 0 sends no reminder.",
    },
    {
      path: "hotelProposalDecisions",
      label: "People who must say yes to a hotel proposal",
      kind: "int",
      min: 1,
      max: 2,
      help: "Of the two who sign in for a wedding’s family. It counts from the next proposal.",
    },
    {
      path: "vendorProposalDecisions",
      label: "People who must say yes to a vendor’s price",
      kind: "int",
      min: 1,
      max: 2,
      help: "Of the two who sign in for a wedding’s family. It counts from the next price they are asked about.",
    },
    {
      path: "budgetLineDecisions",
      label: "People who must say yes to a line of the budget",
      kind: "int",
      min: 1,
      max: 2,
      help: "Of the two who sign in for a wedding’s family. It counts from the next line they are asked about.",
    },
    {
      path: "keyRecordTypes",
      label: "What must be settled before a wedding gets ready",
      kind: "enumSet",
      options: ["hotel_proposal", "vendor_proposal"],
      help: "Whatever the family was asked about here must have their yes first.",
    },
  ],
  "finance.payment_reminders": PAYMENT_REMINDERS,
  "finance.bank_details": BANK_DETAILS,
  "budget.family_view": FAMILY_BUDGET_VIEW,
  "finance.margin_target": MARGIN_TARGET,
  "weddings.large_changes": LARGE_CHANGES,
  "guests.reminders": GUEST_REMINDERS,
  "rooms.release": ROOM_RELEASE,
  "retention.periods": RETENTION_PERIODS,
  "vendors.availability": [
    {
      path: "maxAgeDays",
      label: "Ask a vendor about its dates again after, in days",
      kind: "int",
      min: 1,
      max: 365,
      help: "Counted from the day someone last asked. After that, the list says it is old.",
    },
  ],
  "vendors.confirmation": [
    {
      path: "daysBefore",
      label: "A vendor should have signed, in days before",
      kind: "int",
      min: 1,
      max: 365,
      help: "Counted back from the day of its work. After that, the wedding says it is late.",
    },
  ],
  "consultancy.milestone_amounts_visible": [
    {
      path: "milestoneAmountsVisible",
      label: "Clients see each booking step’s amount",
      kind: "boolean",
    },
  ],
  "storage.disk_guard": [
    {
      path: "floorGiB",
      label: "Hotels can’t send files under, in GB",
      kind: "int",
      min: 9,
    },
    {
      path: "warnGiB",
      label: "We warn you under, in GB",
      kind: "int",
      min: 10,
      help: "More than the number above.",
    },
  ],
  // D-188 §6: a Super Admin switches the hotel form's mode here, and sets its limits and addresses.
  "hotel_form.policy": HOTEL_FORM_POLICY,
};
