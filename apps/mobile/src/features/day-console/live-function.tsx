import { useState, type ReactNode } from "react";
import { View } from "react-native";

import type { Cue, FunctionRunOfShow, WeddingProjectStaffView } from "@ampm/core";
import { Stack, useLayoutAt } from "@ampm/ui";

import { FunctionSheet, type OpenSheet } from "@/features/run-of-show/function-sheet";
import { LivePanel } from "@/features/run-of-show/live-panel";
import { SkipSheet } from "@/features/run-of-show/skip-sheet";
import { useLivePresses } from "@/features/run-of-show/use-live-presses";
import type { RunOfShowPermissions } from "@/features/run-of-show/use-run-of-show-permissions";

export interface LiveFunctionProps {
  readonly wedding: WeddingProjectStaffView;
  readonly entry: FunctionRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly now: Date;
  /** The other parts of the console, beside the evening or under it. */
  readonly children: ReactNode;
}

/** On the console the sheet is run, not written: its own page has the rest. */
const NOT_WRITTEN = { canWrite: false, canChange: false, canRemove: false } as const;

/**
 * The function that goes on, with everything else of the console beside it (Team-Console): the moment to see to on the left,
 * and at a desk or on a tablet its whole sheet over the other parts.
 *
 *   <LiveFunction wedding={wedding} entry={entry} may={may} now={now}><IncidentsPanel … /></LiveFunction>
 */
export function LiveFunction({ wedding, entry, may, now, children }: LiveFunctionProps) {
  const projectId = wedding.id;
  const presses = useLivePresses(projectId, entry);
  const [skipped, setSkipped] = useState<Cue | null>(null);
  const isWide = useLayoutAt("lg");
  const sheet = {
    ...{ projectId, entry, now, presses },
    may: { ...may, ...NOT_WRITTEN },
    // Skipping is all that asks something here.
    open: (asked: OpenSheet): void => {
      if (asked.sheet === "skip") setSkipped(asked.target);
    },
  };
  return (
    <>
      <View className="gap-4.5 lg:flex-row lg:items-start">
        <LivePanel {...{ wedding, entry, may, now, presses }} onSkip={setSkipped} />
        <Stack gap={4.5} className="lg:flex-1">
          {isWide ? <FunctionSheet {...sheet} /> : null}
          {children}
        </Stack>
      </View>
      <SkipSheet target={skipped} presses={presses} onClose={() => setSkipped(null)} />
    </>
  );
}
