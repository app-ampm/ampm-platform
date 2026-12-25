import { useEffect, useRef } from "react";
import { calloutStyles, cn, textStyles } from "@ampm/ui/styles";

import type { RsvpNotice } from "./flow";

/**
 * Why something didn't go through, on gold. It takes focus as it appears, so a phone scrolls to it and a screen reader
 * says it.
 *
 *   {refused.notice ? <NoticeCard notice={refused.notice} /> : null}
 */
export function NoticeCard({ notice }: { readonly notice: Pick<RsvpNotice, "message"> }) {
  const card = useRef<HTMLParagraphElement>(null);
  useEffect(() => card.current?.focus(), [notice]);
  return (
    <p
      ref={card}
      role="alert"
      tabIndex={-1}
      className={cn(
        calloutStyles({ look: "needs" }),
        textStyles({ tone: "primary" }),
        "w-full text-left outline-none",
      )}
    >
      {notice.message}
    </p>
  );
}
