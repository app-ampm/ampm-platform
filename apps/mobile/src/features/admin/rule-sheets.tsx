import { useState, type ReactNode } from "react";

import { ConfigurationDetailSheet } from "./configuration-detail-sheet";
import { ConfigurationEditSheet } from "./configuration-edit-sheet";
import type { ConfigEntry } from "./configuration.format";
import { useCanChangeRule } from "./use-can-change-rule";

export interface RuleSheets {
  /** Whether the reader may change a setting; the others open what is stored. */
  readonly canChange: (settingKey: string) => boolean;
  /** Opens the setting's form, or what it holds for whoever may only read it. */
  readonly open: (settingKey: string) => void;
  /** The two sheets, which the page draws once. */
  readonly sheets: ReactNode;
}

/**
 * What a rule opens: the form of the setting it belongs to, or what is stored.
 *
 *   const { canChange, open, sheets } = useRuleSheets(entries);
 */
export function useRuleSheets(entries: readonly ConfigEntry[]): RuleSheets {
  const [editing, setEditing] = useState<ConfigEntry | null>(null);
  const [reading, setReading] = useState<ConfigEntry | null>(null);
  const canChange = useCanChangeRule();
  const open = (key: string): void => {
    const entry = entries.find((candidate) => candidate.key === key) ?? null;
    if (canChange(key)) setEditing(entry);
    else setReading(entry);
  };
  const sheets = (
    <>
      <ConfigurationDetailSheet entry={reading} onClose={() => setReading(null)} />
      <ConfigurationEditSheet entry={editing} onClose={() => setEditing(null)} />
    </>
  );
  return { canChange, open, sheets };
}
