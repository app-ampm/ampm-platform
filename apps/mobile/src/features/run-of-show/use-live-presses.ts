import { useState } from "react";

import { useMoveCue, useShiftCues, type CueMove, type CueShift } from "@ampm/api-client";
import type { Cue, CueStatus, FunctionRunOfShow } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { isStillThere, moveTo, shiftFrom, wayBack, type LastPress } from "./last-press";

export interface LivePresses {
  /** Say that a moment has begun or is over, or put it back. Skipping it goes through its sheet. */
  readonly move: (cue: Cue, to: CueStatus) => void;
  /** Skip it, with the reason; `then` runs once it is done. */
  readonly skip: (cue: Cue, reason: string, then: () => void) => void;
  /** Move the times from a moment on. */
  readonly late: (from: Cue, minutes: number) => void;
  /** Take back the last press on this screen; undefined while there is none that still stands. */
  readonly undo: (() => void) | undefined;
  readonly isBusy: boolean;
}

/** Remembers a press once it is taken, whether AMPM has it already or it waits on the phone. */
const remembered = <Given, Answer>(
  { mutateAsync }: { readonly mutateAsync: (given: Given) => Promise<Answer> },
  onTaken: () => void,
) => ({
  mutateAsync: async (given: Given): Promise<Answer> => {
    const answer = await mutateAsync(given);
    onTaken();
    return answer;
  },
});

const isShift = (way: CueMove | CueShift): way is CueShift => "shift" in way;
const QUIETLY = () => null;

/**
 * What is pressed on the night, one press after another, with the last of them kept to be taken back (Team-Live, D-420).
 * The page shows each by itself, so only a refusal, or a change that waits for a signal, is said.
 *
 *   const presses = useLivePresses(projectId, entry);
 *   <Button onPress={() => presses.move(cue, "done")}>Mark done</Button>
 */
export function useLivePresses(projectId: string, entry: FunctionRunOfShow): LivePresses {
  const [last, setLast] = useState<LastPress | null>(null);
  const moving = useMoveCue(projectId);
  const shifting = useShiftCues(projectId);
  const change = useSheetChange(() => undefined);
  const functionId = entry.function.id;
  const isBusy = moving.isPending || shifting.isPending;
  const stands = last && entry.cues?.find(({ id }) => id === last.cue.id);

  const moveIt = (cue: Cue, to: CueStatus, reason: string | null, then?: () => void): void => {
    if (isBusy) return;
    const taken = (): void => {
      setLast({ kind: "moved", cue, to });
      then?.();
    };
    change(remembered(moving, taken), moveTo(cue, to, reason), QUIETLY);
  };
  const undo = (press: LastPress, now: Cue): void => {
    if (isBusy) return;
    const back = wayBack(press, now, functionId);
    const taken = (): void => setLast(null);
    if (isShift(back)) change(remembered(shifting, taken), back, QUIETLY);
    else change(remembered(moving, taken), back, QUIETLY);
  };
  return {
    move: (cue, to) => moveIt(cue, to, null),
    skip: (cue, reason, then) => moveIt(cue, "skipped", reason, then),
    late: (from, minutes) => {
      if (isBusy) return;
      const taken = (): void => setLast({ kind: "shifted", cue: from, minutes });
      change(remembered(shifting, taken), shiftFrom(functionId, from, minutes), QUIETLY);
    },
    undo: last && stands && isStillThere(last, stands) ? () => undo(last, stands) : undefined,
    isBusy,
  };
}
