import { useEffect, useRef, type ReactNode } from "react";
import { cardStyles, cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { useRsvpCopy } from "./rsvp-copy";
import type { KeptSession } from "./rsvp-session";

export interface FoundCardProps extends Pick<KeptSession, "household"> {
  /** Just found: focus moves here from the button that looked for it, which is gone. */
  readonly isNew?: boolean | undefined;
  /** The two answers to "Is this you?". */
  readonly children: ReactNode;
}

/**
 * The household AMPM found, by its name and how many it is, on the page's one ivory card (ARsvpConfirm). It names
 * nobody: whoever is on the page has not said yet that it is theirs.
 *
 *   <FoundCard household={session.household}><YesOrNo … /></FoundCard>
 */
export function FoundCard({ household, isNew = false, children }: FoundCardProps) {
  const copy = useRsvpCopy().household;
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isNew) card.current?.focus();
  }, [isNew]);
  return (
    <div
      ref={card}
      tabIndex={-1}
      className={cn(
        cardStyles({ tone: "ivory", padding: "none" }),
        "w-160 max-w-full px-5 py-6 outline-none md:px-9 md:py-8",
      )}
    >
      <p
        className={cn(textStyles({ variant: "label", weight: "bold" }), "flex items-center gap-2")}
      >
        <SiteIcon name="check" className="size-4.5 text-accent" />
        {copy.found}
      </p>
      <p className={cn(textStyles({ variant: "stat" }), "break-words pt-2 md:text-5.5xl")}>
        {household.name}
      </p>
      <p className={cn(textStyles({ tone: "body" }), "pt-1")}>{copy.invited(household.guests)}</p>
      <div className="flex flex-col pt-6">{children}</div>
    </div>
  );
}
