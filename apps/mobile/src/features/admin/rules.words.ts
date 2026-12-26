import {
  channelsOn,
  count,
  days,
  daysBefore,
  duration,
  howMany,
  neverAtZero,
  switchesOn,
  text,
} from "./rules.values";

/*
 * The rules page's own words (Admin-Rules): what each stored value is called, and a note where the name
 * alone would leave a question. The form hotels fill in, and the rules about money, have files of their own.
 */

export type RuleGroupKey =
  | "hotels"
  | "vendors"
  | "guests"
  | "signing-in"
  | "messages"
  | "keeping"
  | "server"
  | "money"
  | "form"
  | "other";

/** One value of a stored setting, and how the page says it. */
export interface RuleWords {
  readonly group: RuleGroupKey;
  readonly setting: string;
  readonly path: string;
  readonly name: string;
  readonly note?: string;
  readonly show: (value: unknown) => string;
}

/** The whole setting is one line, not one of its fields. */
export const WHOLE = "";

export const HOTEL_RULES: readonly RuleWords[] = [
  {
    group: "hotels",
    setting: "hotel.verification_policy",
    path: "maxAgeDays",
    name: "Rates count as old after",
    note: "Counted from the day someone checked them",
    show: days,
  },
  {
    group: "hotels",
    setting: "hotel.verification_policy",
    path: "dueSoonDays",
    name: "We ask you to check them",
    note: "In the list of hotels to check",
    show: daysBefore,
  },
  {
    group: "hotels",
    setting: "hotel.cuisine_options",
    path: "options",
    name: "Cuisines a hotel can have",
    note: "“Other” is always there too",
    show: howMany("kind", "kinds"),
  },
  {
    group: "hotels",
    setting: "demo.catalogue",
    path: "maxDestinations",
    name: "Places in the demo",
    show: count("place", "places"),
  },
  {
    group: "hotels",
    setting: "demo.catalogue",
    path: "maxHotelsPerDestination",
    name: "Hotels in each of them",
    show: count("hotel", "hotels"),
  },
];

export const VENDOR_RULES: readonly RuleWords[] = [
  {
    group: "vendors",
    setting: "vendors.availability",
    path: "maxAgeDays",
    name: "We ask a vendor about its dates again after",
    note: "Counted from the day someone last asked",
    show: days,
  },
  {
    group: "vendors",
    setting: "vendors.confirmation",
    path: "daysBefore",
    name: "A vendor should have signed",
    note: "After that, the wedding says it is late",
    show: daysBefore,
  },
];

export const GUEST_RULES: readonly RuleWords[] = [
  {
    group: "guests",
    setting: "guests.tiers",
    path: "options",
    name: "Groups of guests",
    note: "What a wedding’s households are sorted into",
    show: howMany("group", "groups"),
  },
  {
    group: "guests",
    setting: "guests.reminders",
    path: "everyDays",
    name: "A home that hasn’t answered is reminded after",
    note: "Counted from its invitation, then from each reminder",
    show: days,
  },
  {
    group: "guests",
    setting: "guests.reminders",
    path: "times",
    name: "Reminders before somebody calls",
    note: "Only for a wedding whose reminders are switched on",
    show: neverAtZero(count("reminder", "reminders")),
  },
  {
    group: "guests",
    setting: "guests.reminders",
    path: "callAfterDays",
    name: "We call a home that stays quiet after",
    note: "Counted from its last reminder",
    show: days,
  },
  {
    group: "guests",
    setting: "rooms.release",
    path: "remindDaysBefore",
    name: "We’re told that rooms go back to a hotel",
    note: "Whoever runs the wedding and the Hotel team, once for each day they go back on",
    show: daysBefore,
  },
];

export const SIGN_IN_RULES: readonly RuleWords[] = [
  {
    group: "signing-in",
    setting: "session.idle_timeouts",
    path: "staffMinutes",
    name: "Your team is signed out after",
    note: "Of not using AMPM",
    show: duration,
  },
  {
    group: "signing-in",
    setting: "session.idle_timeouts",
    path: "clientMinutes",
    name: "Clients are signed out after",
    show: duration,
  },
  {
    group: "signing-in",
    setting: "session.idle_timeouts",
    path: "demoMinutes",
    name: "Demo visitors are signed out after",
    show: duration,
  },
  {
    group: "signing-in",
    setting: "legal.versions",
    path: "privacy",
    name: "Privacy notice to say yes to",
    note: "Publishing one in Legal texts changes this",
    show: text,
  },
  {
    group: "signing-in",
    setting: "legal.versions",
    path: "terms",
    name: "Terms to say yes to",
    note: "Publishing them in Legal texts changes this",
    show: text,
  },
];

export const MESSAGE_RULES: readonly RuleWords[] = [
  {
    group: "messages",
    setting: "notification.default_channels",
    path: WHOLE,
    name: "On for everyone to begin with",
    note: "Until they choose for themselves",
    show: channelsOn,
  },
  {
    group: "messages",
    setting: "chat.console",
    path: "unassignedAlertMinutes",
    name: "A chat nobody took stands out after",
    show: count("minute", "minutes"),
  },
  {
    group: "messages",
    setting: "chat.console",
    path: "cannedReplies",
    name: "Ready-made replies in chat",
    show: howMany("reply", "replies"),
  },
  {
    group: "messages",
    setting: "crm.lead_questionnaire",
    path: "questions",
    name: "Questions for a new lead",
    note: "You change them in Lists",
    show: howMany("question", "questions"),
  },
  {
    group: "messages",
    setting: "consultancy.client_notices",
    path: "visitReminderDays",
    name: "We remind a client of a hotel visit",
    note: "Only a confirmed visit",
    show: neverAtZero(daysBefore),
  },
  {
    group: "messages",
    setting: "consultancy.client_notices",
    path: "stepReminderDays",
    name: "We remind a client of a booking step",
    note: "Signing, paying and the rooming list",
    show: neverAtZero(daysBefore),
  },
  {
    group: "messages",
    setting: "consultancy.client_notices",
    path: "stepsTogetherMinutes",
    name: "Booking steps share one message for",
    note: "Steps added, or done, close together",
    show: neverAtZero(duration),
  },
  {
    group: "messages",
    setting: "approvals.policy",
    path: "answerWithinDays",
    name: "A family has this long to decide",
    note: "When nobody chose a day. Nothing closes after it",
    show: days,
  },
  {
    group: "messages",
    setting: "approvals.policy",
    path: "remindDaysBefore",
    name: "We remind a family to decide",
    note: "Only those who have not answered",
    show: neverAtZero(daysBefore),
  },
  {
    group: "messages",
    setting: "approvals.policy",
    path: "hotelProposalDecisions",
    name: "Who must say yes to a hotel proposal",
    note: "Of the two who sign in for a wedding’s family",
    show: count("person", "people"),
  },
  {
    group: "messages",
    setting: "approvals.policy",
    path: "vendorProposalDecisions",
    name: "Who must say yes to a vendor’s price",
    note: "Of the two who sign in for a wedding’s family",
    show: count("person", "people"),
  },
  {
    group: "messages",
    setting: "approvals.policy",
    path: "budgetLineDecisions",
    name: "Who must say yes to a line of the budget",
    note: "Of the two who sign in for a wedding’s family",
    show: count("person", "people"),
  },
  {
    group: "messages",
    setting: "approvals.policy",
    path: "keyRecordTypes",
    name: "Settled before a wedding gets ready",
    note: "The family’s yes to each kind they were asked about",
    show: howMany("kind", "kinds"),
  },
];

export const SERVER_RULES: readonly RuleWords[] = [
  {
    group: "server",
    setting: "storage.disk_guard",
    path: "warnGiB",
    name: "We warn you when space is under",
    note: "The Super Admin and the hotel team",
    show: count("GB", "GB"),
  },
  {
    group: "server",
    setting: "storage.disk_guard",
    path: "floorGiB",
    name: "Hotels can’t send files under",
    show: count("GB", "GB"),
  },
  {
    group: "server",
    setting: "feature.flags",
    path: WHOLE,
    name: "Parts of AMPM",
    show: switchesOn,
  },
];
