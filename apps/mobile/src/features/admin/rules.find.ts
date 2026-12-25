import { capitalised, countWord, listInWords } from "@ampm/core";

import type { RuleGroup, RuleLine } from "./rules";
import { NOT_SET } from "./rules.values";
import type { RuleGroupKey } from "./rules.words";

/*
 * Finding a rule on the page of the team's new look: by its words, by its kind, and those that have no value yet.
 * No fetching.
 */

/** Which rules are on show: every one, one kind, or those with no value yet. */
export type RuleKind = "all" | "unset" | RuleGroupKey;

export interface KindOption {
  readonly value: RuleKind;
  readonly label: string;
  readonly count: number;
}

/** A target nobody has to set: without one the reports say nothing about it. */
const MAY_STAY_UNSET: readonly string[] = ["finance.margin_target"];

/** Whether a rule needs a value and has none. Who can give it one is the caller's to add. */
export function isUnset({ settingKey, value }: Pick<RuleLine, "settingKey" | "value">): boolean {
  return value === NOT_SET && !MAY_STAY_UNSET.includes(settingKey);
}

export type NeedsValue = (line: RuleLine) => boolean;

const linesOf = (groups: readonly RuleGroup[]): readonly RuleLine[] =>
  groups.flatMap((group) => group.lines);

function keeping(
  groups: readonly RuleGroup[],
  isKept: (line: RuleLine, group: RuleGroup) => boolean,
): readonly RuleGroup[] {
  return groups
    .map((group) => ({ ...group, lines: group.lines.filter((line) => isKept(line, group)) }))
    .filter((group) => group.lines.length > 0);
}

/**
 * The rules with every one of these words in their name, note or value, and every rule of a kind whose own name begins
 * with them ("signing in"); all of them for no words.
 */
export function rulesWith(groups: readonly RuleGroup[], words: string): readonly RuleGroup[] {
  const typed = words.trim().toLowerCase();
  const wanted = typed.split(/\s+/);
  return keeping(groups, ({ name, note, value }, { title }) => {
    const said = `${name} ${note ?? ""} ${value}`.toLowerCase();
    return title.toLowerCase().startsWith(typed) || wanted.every((word) => said.includes(word));
  });
}

/** The rules of one kind, under their headings still. */
export function rulesOfKind(
  groups: readonly RuleGroup[],
  kind: RuleKind,
  needsValue: NeedsValue,
): readonly RuleGroup[] {
  if (kind === "all") return groups;
  if (kind === "unset") return keeping(groups, needsValue);
  return groups.filter((group) => group.key === kind);
}

/** The kinds to choose from with how many each has; "Not set yet" while there is one. */
export function ruleKinds(
  groups: readonly RuleGroup[],
  needsValue: NeedsValue,
): readonly KindOption[] {
  const lines = linesOf(groups);
  const unset = lines.filter(needsValue).length;
  return [
    { value: "all", label: "All rules", count: lines.length },
    ...(unset > 0 ? [{ value: "unset", label: "Not set yet", count: unset } as const] : []),
    ...groups.map(({ key, title, lines: { length } }) => ({
      value: key,
      label: title,
      count: length,
    })),
  ];
}

export interface UnsetRules {
  readonly title: string;
  /** Which ones: the first two by name, and how many more. */
  readonly names: string;
  readonly lines: readonly RuleLine[];
}

/** How many of them are named before the rest are only counted. */
const NAMED = 2;

/** What to say of the rules that still need a value; null when each has one. */
export function unsetRules(
  groups: readonly RuleGroup[],
  needsValue: NeedsValue,
): UnsetRules | null {
  const lines = linesOf(groups).filter(needsValue);
  if (lines.length === 0) return null;
  const more = lines.length - NAMED;
  const names = listInWords([
    ...lines.slice(0, NAMED).map(({ name }) => `“${name}”`),
    ...(more > 0 ? [`${countWord(more)} more`] : []),
  ]);
  return {
    title:
      lines.length === 1
        ? "One rule has no value yet"
        : `${capitalised(countWord(lines.length))} rules have no value yet`,
    names,
    lines,
  };
}
