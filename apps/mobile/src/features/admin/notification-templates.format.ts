import {
  WEDDINGS_FEATURE,
  type NotificationTemplate,
  type NotificationTemplates,
} from "@ampm/core";

import { messageArea, messageName, messageWhen, type MessageArea } from "./message-names";
import { channelsInWords, notificationChannelLabel } from "./notifications.format";

/*
 * The words of the messages page (Admin-Messages): how a message goes out, what it says with the parts
 * AMPM fills in written as words, and the group it is listed in. No fetching.
 */

/** One message keyed by its `templateKey`, as the screen and its sheets pass it around. */
export interface TemplateEntry {
  readonly key: string;
  readonly template: NotificationTemplate;
}

/** The ways out a message can have words for, in display order (the app's own notices need none here). */
export const TEMPLATE_CHANNELS = ["email", "sms", "whatsapp", "push"] as const;
export type TemplateChannel = (typeof TEMPLATE_CHANNELS)[number];

export function templateChannelLabel(channel: TemplateChannel): string {
  return notificationChannelLabel(channel);
}

/** The ways this message actually goes out, in display order. */
export function definedChannels(template: NotificationTemplate): TemplateChannel[] {
  return TEMPLATE_CHANNELS.filter((channel) => template[channel] !== undefined);
}

/** "Email and phone alert"; "Not sent any way" when every one is off. */
export function templateChannelsSummary(template: NotificationTemplate): string {
  const channels = definedChannels(template);
  return channels.length > 0 ? channelsInWords(channels) : "Not sent any way";
}

/** The line under a message's name: "Email and phone alert. When a plan ends". */
export function templateLine(entry: TemplateEntry): string {
  const when = messageWhen(entry.key);
  const how = templateChannelsSummary(entry.template);
  return when ? `${how}. ${when}` : how;
}

const PLACEHOLDER = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

function channelTexts(template: NotificationTemplate): string[] {
  const texts: string[] = [];
  if (template.email) texts.push(template.email.subject, template.email.html, template.email.text);
  if (template.sms) texts.push(template.sms.text);
  if (template.whatsapp)
    texts.push(template.whatsapp.providerTemplateId, ...template.whatsapp.params);
  if (template.push) texts.push(template.push.title, template.push.body);
  return texts;
}

/** The names of the parts AMPM fills in, across every way out, in the order they first appear. */
export function templatePlaceholders(template: NotificationTemplate): string[] {
  const names: string[] = [];
  for (const text of channelTexts(template)) {
    for (const match of text.matchAll(PLACEHOLDER)) {
      const name = match[1];
      if (name && !names.includes(name)) names.push(name);
    }
  }
  return names;
}

/** A filled-in part as words: "activationUrl" is "activation link", "hotelName" is "hotel name". */
export function placeholderWords(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_+/g, " ")
    .toLowerCase()
    .replace(/\burl\b/g, "link");
}

/** A text as it reads, with each filled-in part in brackets: "Hi [name], …". */
export function withWords(text: string): string {
  return text.replace(PLACEHOLDER, (_match, name: string) => `[${placeholderWords(name)}]`);
}

/** The messages of a switched part of AMPM, by how their keys begin (D-306). */
const FEATURE_OF_PREFIX: Readonly<Record<string, string>> = {
  wedding: WEDDINGS_FEATURE,
  approval: WEDDINGS_FEATURE,
  request: WEDDINGS_FEATURE,
  task: WEDDINGS_FEATURE,
};

function isSent(key: string, features: readonly string[]): boolean {
  const feature = FEATURE_OF_PREFIX[key.split(".")[0] ?? ""];
  return feature === undefined || features.includes(feature);
}

/**
 * Every message, sorted by name, for the group chosen (or all of them); none of a part of AMPM that is
 * not among the `features` switched on, since nobody is sent them.
 */
export function templateEntries(
  templates: NotificationTemplates,
  area: MessageArea | "all",
  features: readonly string[] = [],
): TemplateEntry[] {
  return Object.entries(templates)
    .filter(([key]) => isSent(key, features))
    .map(([key, template]) => ({ key, template }))
    .filter((entry) => area === "all" || messageArea(entry.key) === area)
    .sort((a, b) => messageName(a.key).localeCompare(messageName(b.key)));
}

/** What a screen reader hears for one message in the list. */
export function templateSummary(key: string, template: NotificationTemplate): string {
  return `${messageName(key)}, ${templateLine({ key, template })}`;
}

/** The messages with every one of these words in their name, how they go out or when; all of them for no words. */
export function messagesWith(
  entries: readonly TemplateEntry[],
  words: string,
): readonly TemplateEntry[] {
  const wanted = words.toLowerCase().split(/\s+/).filter(Boolean);
  if (wanted.length === 0) return entries;
  return entries.filter((entry) => {
    const said = `${messageName(entry.key)} ${templateLine(entry)}`.toLowerCase();
    return wanted.every((word) => said.includes(word));
  });
}
