import { useState } from "react";

import { useStartUpdate } from "@ampm/api-client";
import type { StartUpdateJob } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { useCodeAgain } from "@/components/use-code-again";

/**
 * One of the page's jobs behind a question: whether it is open, the code that goes with it, and asking for the job. The page
 * shows the job itself, so nothing more is said when it was taken; a refusal says why and leaves the question open.
 *
 *   const release = useStartJob(board.asksForCode);
 *   release.start({ kind: "roll_back" });
 */
export function useStartJob(asksForCode: boolean) {
  const [isOpen, setOpen] = useState(false);
  const close = (): void => setOpen(false);
  const start = useStartUpdate();
  const change = useSheetChange(close);
  const again = useCodeAgain(asksForCode, isOpen);
  return {
    ...{ isOpen, close, again },
    ask: (): void => setOpen(true),
    isStarting: start.isPending,
    start: (job: StartUpdateJob): void => {
      if (start.isPending) return;
      const code = again.take();
      if (code) change(start, { ...job, ...code }, () => null, again.refused);
    },
  };
}
