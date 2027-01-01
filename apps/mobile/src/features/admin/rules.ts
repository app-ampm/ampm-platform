import {
  formatConfigScalar,
  prettifyIdentifier,
  storedLines,
  type ConfigEntry,
  type StoredLine,
} from "./configuration.format";
import { FORM_RULES } from "./rules.form-words";
import { asRecord } from "./rules.values";
import {
  HOTEL_RULES,
  MESSAGE_RULES,
  SERVER_RULES,
  SIGN_IN_RULES,
  VENDOR_RULES,
  WHOLE,
  type RuleGroupKey,
  type RuleWords,
} from "./rules.words";
import { DAY_RULES, GUEST_RULES } from "./rules-guests.words";
import { KEEPING_RULES } from "./rules-keeping.words";
import { MONEY_RULES } from "./rules-money.words";

/*
 * The rules page (Admin-Rules): each value AMPM works by as one line with a name, a note and the value in
 * words ("Rates count as old after", "90 days"), sorted into panels. No fetching. A setting or a field
 * with no words of its own still shows, under "Other", from its stored name.
 */

/** One value on the page. */
export interface RuleLine {
  /** The stored setting it belongs to; changing it opens that setting. */
  readonly settingKey: string;
  readonly path: string;
  readonly name: string;
  readonly note: string | undefined;
  readonly value: string;
}

const RULES: readonly RuleWords[] = [
  ...HOTEL_RULES,
  ...VENDOR_RULES,
  ...GUEST_RULES,
  ...DAY_RULES,
  ...SIGN_IN_RULES,
  ...MESSAGE_RULES,
  ...KEEPING_RULES,
  ...SERVER_RULES,
  ...MONEY_RULES,
  ...FORM_RULES,
];

const GROUP_TITLE: Readonly<Record<RuleGroupKey, string>> = {
  hotels: "Hotels",
  vendors: "Vendors",
  guests: "Guests",
  day: "The wedding day",
  "signing-in": "Signing in",
  messages: "Messages and chat",
  keeping: "How long we keep details",
  server: "The server",
  money: "Plans and money",
  form: "The hotel form",
  other: "Other",
};

function lineFor(rule: RuleWords, value: unknown): RuleLine {
  return {
    settingKey: rule.setting,
    path: rule.path,
    name: rule.name,
    note: rule.note,
    value: rule.show(rule.path === WHOLE ? value : asRecord(value)[rule.path]),
  };
}

/** What a stored setting holds that the list above has no words for. */
function otherLines({ key, value }: ConfigEntry): RuleLine[] {
  const known = RULES.filter((rule) => rule.setting === key);
  if (known.some((rule) => rule.path === WHOLE)) return [];
  return Object.entries(asRecord(value))
    .filter(([path]) => !known.some((rule) => rule.path === path))
    .filter(([path]) => !(key === "crm.lead_questionnaire" && path === "version"))
    .map(([path, field]) => ({
      settingKey: key,
      path,
      name: prettifyIdentifier(path),
      note: prettifyIdentifier(key),
      value: formatConfigScalar(field),
    }));
}

export interface RuleGroup {
  readonly key: RuleGroupKey;
  readonly title: string;
  readonly lines: readonly RuleLine[];
}

/** Every stored value as lines in their panels, in the page's order; a panel with none is left out. */
export function ruleGroups(entries: readonly ConfigEntry[]): RuleGroup[] {
  const values = new Map(entries.map((entry) => [entry.key, entry.value]));
  const known = (group: RuleGroupKey): RuleLine[] =>
    RULES.filter((rule) => rule.group === group && values.has(rule.setting)).map((rule) =>
      lineFor(rule, values.get(rule.setting)),
    );
  const keys: RuleGroupKey[] = [
    "hotels",
    "vendors",
    "guests",
    "day",
    "signing-in",
    "messages",
    "keeping",
    "server",
    "money",
    "form",
  ];
  return [
    ...keys.map((key) => ({ key, title: GROUP_TITLE[key], lines: known(key) })),
    { key: "other" as const, title: GROUP_TITLE.other, lines: entries.flatMap(otherLines) },
  ].filter((group) => group.lines.length > 0);
}

/** A field's name as the page writes it, for the sheet that shows a whole setting. */
export function ruleName(settingKey: string, path: string): string {
  return (
    RULES.find((rule) => rule.setting === settingKey && rule.path === path)?.name ??
    prettifyIdentifier(path)
  );
}

/**
 * One stored value written out: a list in full, line by line, and anything else as the rules page says it, with its
 * unit ("15 minutes").
 *
 *   ruleLines("chat.console", "unassignedAlertMinutes", 15) // [{ name: "15 minutes" }]
 */
export function ruleLines(settingKey: string, path: string, value: unknown): readonly StoredLine[] {
  const rule = RULES.find((known) => known.setting === settingKey && known.path === path);
  const isWhole = typeof value !== "object" || value === null;
  return rule && isWhole ? [{ name: rule.show(value) }] : storedLines(value);
}
