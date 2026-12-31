import { useState } from "react";

import type { Cue, FunctionRunOfShow, WeddingProjectStaffView } from "@ampm/core";
import { Section } from "@ampm/ui";

import { SheetMoments, type OpenSheet } from "@/features/run-of-show/function-sheet";
import { LivePanel } from "@/features/run-of-show/live-panel";
import { SkipSheet } from "@/features/run-of-show/skip-sheet";
import { useLivePresses } from "@/features/run-of-show/use-live-presses";
import type { RunOfShowPermissions } from "@/features/run-of-show/use-run-of-show-permissions";

import { ConsoleLayout, type ConsoleParts } from "./console-layout";
import { sheetTitle } from "./console.format";

export interface LiveFunctionProps {
  readonly wedding: WeddingProjectStaffView;
  readonly entry: FunctionRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly now: Date;
  /** Another one goes on as well, so the card says which this is. */
  readonly isNamed: boolean;
  /** The other parts of the console. */
  readonly parts: ConsoleParts;
}

/** On the console the sheet is run, not written: its own page has the rest. */
const NOT_WRITTEN = { canWrite: false, canChange: false, canRemove: false } as const;

/**
 * The function that goes on, with everything else of the console around it (ALive): the moment to see to, and its whole
 * sheet.
 *
 *   <LiveFunction wedding={wedding} entry={entry} may={may} now={now} isNamed={false} parts={parts} />
 */
export function LiveFunction({ wedding, entry, may, now, isNamed, parts }: LiveFunctionProps) {
  const projectId = wedding.id;
  const presses = useLivePresses(projectId, entry);
  const [skipped, setSkipped] = useState<Cue | null>(null);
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
      <ConsoleLayout
        {...parts}
        hand={
          <LivePanel
            {...{ wedding, entry, may, now, presses, isNamed }}
            onSkip={setSkipped}
            hasReport={false}
          />
        }
        sheet={
          <Section title={sheetTitle(entry.function)} testID="console-sheet">
            <SheetMoments {...sheet} />
          </Section>
        }
      />
      <SkipSheet target={skipped} presses={presses} onClose={() => setSkipped(null)} />
    </>
  );
}
