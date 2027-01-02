import { cannedReply, questionnaireQuestion, type ConfigView } from "@ampm/core";

import { questionSummary } from "./questionnaire.edit";

/*
 * The words of the stored settings behind the rules (Admin-Rules): what each is called and what it
 * decides, and a value written out in full. No fetching. A setting the list below doesn't know still
 * reads: its key becomes its name, so the page never hides one it does not yet recognise.
 */

/** One stored setting and its value, as the page and its sheets pass it around. */
export interface ConfigEntry {
  readonly key: string;
  readonly value: unknown;
}

interface ConfigMeta {
  readonly label: string;
  readonly description: string;
}

/** The setting with a page of its own (the messages, TW-94), so the rules leave it out. */
export const CONFIG_KEY_WITH_OWN_SCREEN = "notification.templates";

const CONFIG_META: Record<string, ConfigMeta> = {
  "session.idle_timeouts": {
    label: "Signed out after",
    description: "How long someone can leave AMPM alone before they have to sign in again.",
  },
  "legal.versions": {
    label: "Texts to say yes to",
    description:
      "The version of the privacy notice and of the terms everyone has to say yes to. Publishing a new one in Legal texts changes it.",
  },
  "notification.default_channels": {
    label: "How messages reach people",
    description: "What is on for everyone to begin with, until they choose for themselves.",
  },
  "feature.flags": {
    label: "Parts of AMPM",
    description:
      "Switches a whole part of AMPM on or off for everyone. One that isn’t here is off.",
  },
  "subscription.policy": {
    label: "When a plan ends",
    description:
      "How early AMPM says that a plan ends soon, and how long it waits for an unpaid order.",
  },
  "hotel.verification_policy": {
    label: "When hotel rates are old",
    description: "How many days a hotel’s rates count as fresh after someone checked them.",
  },
  "demo.catalogue": {
    label: "Hotels in the demo",
    description:
      "How many places the demo may show, and how many hotels in each. You can always take hotels out of the demo.",
  },
  "hotel.cuisine_options": {
    label: "Cuisines a hotel can have",
    description: "What the hotel page and the hotel form offer. “Other” is always there too.",
  },
  "consultancy.chargeable_services": {
    label: "Services a client pays for",
    description: "Each of these needs an agreement with the client before you start.",
  },
  "consultancy.client_notices": {
    label: "Reminders to a client",
    description:
      "How early AMPM reminds a client of a hotel visit or a booking step, and how long new steps share one message.",
  },
  "approvals.policy": {
    label: "When a family decides",
    description:
      "How long a wedding’s family has to answer AMPM, how early it is reminded, how many of its people must say yes, and what must be settled before a wedding gets ready.",
  },
  "finance.payment_reminders": {
    label: "Reminders to pay",
    description:
      "How early AMPM reminds a wedding’s family of an invoice, and how often once its day has passed.",
  },
  "finance.bank_details": {
    label: "The account families pay into",
    description:
      "What a wedding’s family reads beside an invoice you sent. Fill in all four, or leave them all empty: then they are told to ask AMPM.",
  },
  "finance.margin_target": {
    label: "Our margin",
    description:
      "How much of a wedding’s price we mean to keep. The report on margins says which weddings leave less. Families never see it.",
  },
  "finance.final_account": {
    label: "Who approves a final account",
    description:
      "Whether what a wedding came to in the end needs a yes from somebody else than whoever prepared it.",
  },
  "budget.family_view": {
    label: "What a family sees of its budget",
    description:
      "They always see what they approved. This is whether they see what you plan as well. What AMPM spends never reaches them.",
  },
  "weddings.large_changes": {
    label: "Large changes",
    description:
      "How far a wedding’s budget moves before everyone it touches is asked to look again, how long they have, and when only a Super Admin decides. A new date or place always counts.",
  },
  "guests.tiers": {
    label: "Groups of guests",
    description:
      "The groups a wedding’s households are sorted into. A household keeps the one it was given.",
  },
  "guests.reminders": {
    label: "Reminders to guests",
    description:
      "How long AMPM waits before it reminds a home that hasn’t answered, how often, and when somebody calls. A wedding’s own reminders are switched on under its invitations.",
  },
  "rooms.release": {
    label: "When rooms go back to a hotel",
    description:
      "How many days before a hotel takes rooms back AMPM tells whoever runs the wedding and the Hotel team.",
  },
  "wedding_day.incidents": {
    label: "When a serious incident goes up",
    description:
      "How long a high or critical incident may be nobody’s before every Super Admin is told of it.",
  },
  "wedding_day.phone": {
    label: "What a phone keeps of a wedding",
    description:
      "For how many days around a wedding the phones of its team keep it, so that they can be read without a signal, and how long somebody stays signed in on one.",
  },
  "wedding_day.closing": {
    label: "After a wedding is closed",
    description:
      "How long its family can still read and download everything, when we tell them that it ends, and for how long you can let them in again. Nothing is deleted when it is over.",
  },
  "wedding_day.roster": {
    label: "A long day on the roster",
    description:
      "How many hours somebody of AMPM may work in a day of a wedding before its roster warns of it.",
  },
  "retention.periods": {
    label: "How long we keep details",
    description:
      "How long AMPM keeps identity documents, a wedding’s guests and closed leads before it asks a Super Admin to delete them. Nothing goes by itself.",
  },
  "vendors.availability": {
    label: "When a vendor’s dates are old",
    description:
      "How many days AMPM counts on what a vendor said of its dates before asking them again.",
  },
  "vendors.confirmation": {
    label: "When a vendor should have signed",
    description:
      "How many days before a wedding each vendor should have signed. After that, it shows as late.",
  },
  "consultancy.milestone_amounts_visible": {
    label: "Booking amounts",
    description:
      "Whether clients see the amount of each step of a booking. For when they pay the hotel themselves.",
  },
  "hotel_form.policy": {
    label: "The hotel form",
    description:
      "Whether hotels can use the form, how long its links work, how many people can fill it in, and where a hotel can write or ask for help.",
  },
  "hotel_form.upload_limits": {
    label: "Files on the hotel form",
    description: "How many photos and files a hotel can send with its form, and how big.",
  },
  "chat.console": {
    label: "Chat with clients",
    description:
      "The ready-made replies you can pick in chat, and how long a chat can wait for someone before it stands out.",
  },
  "crm.lead_questionnaire": {
    label: "Questions for a new lead",
    description: "What Sales asks in the first conversation. You change them in Lists.",
  },
  "finance.reconciliation": {
    label: "Checking the payments",
    description:
      "How far back the daily check looks, and how long a payment may take to reach the bank.",
  },
  "storage.disk_guard": {
    label: "Space on the server",
    description:
      "Free space in GB. Under the first number the Super Admin and the hotel team are warned; under the second (9 or more) hotels can’t send files with their form.",
  },
};

/** Turn a dotted or camelCase identifier into a spaced, capitalised label (`staffMinutes` → "Staff minutes"). */
export function prettifyIdentifier(raw: string): string {
  const spaced = raw
    .replace(/[._]/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim();
  if (spaced.length === 0) return raw;
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

export function configLabel(key: string): string {
  return CONFIG_META[key]?.label ?? prettifyIdentifier(key);
}

export function configDescription(key: string): string {
  return CONFIG_META[key]?.description ?? "";
}

/** A single configuration value rendered to one readable string (booleans as On/Off, arrays joined). */
export function formatConfigScalar(value: unknown): string {
  if (typeof value === "boolean") return value ? "On" : "Off";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return value.length > 0 ? value : "—";
  if (Array.isArray(value)) {
    return value.length > 0 ? value.map(formatConfigScalar).join(", ") : "—";
  }
  if (value && typeof value === "object") {
    const inner = Object.entries(value as Record<string, unknown>);
    return inner.length > 0
      ? inner.map(([k, v]) => `${prettifyIdentifier(k)}: ${formatConfigScalar(v)}`).join(". ")
      : "—";
  }
  return "—";
}

/** One thing of a stored list: what it is called, and what there is to say of it. */
export interface StoredLine {
  readonly name: string;
  readonly detail?: string | undefined;
}

function storedLine(value: unknown): StoredLine {
  const question = questionnaireQuestion.safeParse(value);
  if (question.success)
    return { name: question.data.label, detail: questionSummary(question.data) };
  const reply = cannedReply.safeParse(value);
  if (reply.success) return { name: reply.data.title, detail: reply.data.body };
  return { name: formatConfigScalar(value) };
}

/**
 * A stored value line by line: each of a list, and a question or a ready-made reply as somebody reads it, without the
 * names AMPM stores its parts under.
 *
 *   storedLines([{ title: "On it", body: "Thank you…" }]) // [{ name: "On it", detail: "Thank you…" }]
 */
export function storedLines(value: unknown): readonly StoredLine[] {
  if (!Array.isArray(value)) return [storedLine(value)];
  return value.length > 0 ? value.map(storedLine) : [{ name: "None" }];
}

/** The settings the rules page shows, without the one that has its own page. */
export function toConfigEntries(views: readonly ConfigView[]): ConfigEntry[] {
  return views
    .filter((view) => view.key !== CONFIG_KEY_WITH_OWN_SCREEN)
    .map((view) => ({ key: view.key, value: view.value }));
}
