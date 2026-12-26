import { useEffect, useRef } from "react";
import { calloutStyles, cn, textStyles } from "@ampm/ui/styles";

import type { RsvpNotice } from "./flow";

export interface NoticeCardProps {
  readonly notice: Pick<RsvpNotice, "message">;
  /** It says that something went well, on peacock. */
  readonly isGood?: boolean | undefined;
}

/**
 * Why something didn't go through, on gold, or that it did. It takes focus as it appears, so a phone scrolls to it and a
 * screen reader says it.
 *
 *   {refused.notice ? <NoticeCard notice={refused.notice} /> : null}
 */
export function NoticeCard({ notice, isGood = false }: NoticeCardProps) {
  const card = useRef<HTMLParagraphElement>(null);
  useEffect(() => card.current?.focus(), [notice]);
  return (
    <p
      ref={card}
      role={isGood ? "status" : "alert"}
      tabIndex={-1}
      className={cn(
        calloutStyles({ look: isGood ? "good" : "needs" }),
        textStyles({ tone: "primary" }),
        "w-full text-left outline-none",
      )}
    >
      {notice.message}
    </p>
  );
}
