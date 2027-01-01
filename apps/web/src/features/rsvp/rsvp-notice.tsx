import { useEffect, useRef } from "react";
import { calloutStyles, cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import type { RsvpNotice } from "./flow";

export interface NoticeCardProps {
  readonly notice: Pick<RsvpNotice, "message">;
  /** It says that something went well. */
  readonly isGood?: boolean | undefined;
}

/**
 * Why something didn't go through, inside a gold line, or that it did. It takes focus as it appears, so a phone scrolls
 * to it and a screen reader says it.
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
        calloutStyles({ look: isGood ? "note" : "waiting" }),
        textStyles(),
        "w-full bg-surface-elevated text-md outline-none",
      )}
    >
      <SiteIcon name={isGood ? "check" : "alert-circle"} className="mt-0.5 text-accent" />
      {notice.message}
    </p>
  );
}
