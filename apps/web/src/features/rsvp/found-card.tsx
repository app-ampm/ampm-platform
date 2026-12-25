import { useEffect, useRef } from "react";
import { cardStyles, cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { useRsvpCopy } from "./rsvp-copy";
import type { KeptSession } from "./rsvp-session";

export interface FoundCardProps extends Pick<KeptSession, "household"> {
  /** Just found: focus moves here from the button that looked for it, which is gone. */
  readonly isNew?: boolean | undefined;
}

/**
 * The household AMPM found, by its name and how many it is (Rsvp-2-Household). It names nobody: whoever is on the
 * page has not said yet that it is theirs.
 *
 *   <FoundCard household={session.household} />
 */
export function FoundCard({ household, isNew = false }: FoundCardProps) {
  const copy = useRsvpCopy().household;
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isNew) card.current?.focus();
  }, [isNew]);
  return (
    <div
      ref={card}
      tabIndex={-1}
      className={cn(cardStyles({ tone: "peacock" }), "gap-3 outline-none")}
    >
      <p className={cn(textStyles({ variant: "label" }), "flex items-center gap-2")}>
        <SiteIcon name="check" />
        {copy.found}
      </p>
      <p className={cn(textStyles({ variant: "heading" }), "break-words lg:text-3xl")}>
        {household.name}
      </p>
      <p className={textStyles({ variant: "label" })}>{copy.invited(household.guests)}</p>
    </div>
  );
}
