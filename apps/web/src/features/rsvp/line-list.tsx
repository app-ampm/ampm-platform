import type { ReactNode } from "react";
import { cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { useRsvpCopy } from "./rsvp-copy";
import { listed } from "./rsvp-format";
import type { TravelLine } from "./travel-lines";

/** One line of the journey, with whose it is under it where not everybody is on it. */
export function LineWords({ line }: { readonly line: TravelLine }) {
  const { locale } = useRsvpCopy();
  return (
    <>
      <SiteIcon name={line.icon} className="text-accent" />
      <span className="flex min-w-0 flex-col">
        <span className={cn(textStyles({ tone: "primary" }), "break-words")}>{line.words}</span>
        {line.people.length > 0 ? (
          <span className={cn(textStyles({ variant: "bodySmall", tone: "muted" }), "break-words")}>
            {listed(line.people, locale)}
          </span>
        ) : null}
      </span>
    </>
  );
}

/**
 * The journey and the room as AMPM has them, a line for each.
 *
 *   <LineList lines={travelLines(household, EMPTY_DRAFT, copy)} />
 */
export function LineList({
  lines,
  children,
}: {
  readonly lines: readonly TravelLine[];
  /** Under the lines, on the same card. */
  readonly children?: ReactNode;
}) {
  return (
    <div className="rounded-xl bg-surface-elevated px-4 text-left">
      <ul>
        {lines.map((line) => (
          <li
            key={line.key}
            className="flex min-h-14 items-center gap-3.5 border-b border-subtle py-2.5 last:border-b-0"
          >
            <LineWords line={line} />
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
