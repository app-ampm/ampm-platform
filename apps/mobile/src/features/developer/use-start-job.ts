import { useState } from "react";

import { useStartUpdate } from "@ampm/api-client";
import type { StartUpdateJob } from "@ampm/core";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

/**
 * One of the page's jobs behind a question: whether it is open, and asking for the job. The page shows the job itself, so
 * nothing more is said when it was taken; a refusal says why and leaves the question open.
 *
 *   const release = useStartJob();
 *   release.start({ kind: "roll_back" });
 */
export function useStartJob() {
  const [isOpen, setOpen] = useState(false);
  const close = (): void => setOpen(false);
  const start = useStartUpdate();
  const change = useSheetChange(close);
  return {
    ...{ isOpen, close },
    ask: (): void => setOpen(true),
    isStarting: start.isPending,
    start: (job: StartUpdateJob): void => {
      if (!start.isPending) change(start, job, () => null);
    },
  };
}
