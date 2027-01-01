import type { ReactNode } from "react";
import { cn, textStyles } from "@ampm/ui/styles";

import type { TravelLine } from "./travel-lines";

export interface RowWordsProps {
  readonly title: string;
  /** Under it, a line for each. */
  readonly lines?: readonly string[] | undefined;
}

/** What a ruled row is about, over what there is to say of it. */
export function RowWords({ title, lines = [] }: RowWordsProps) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className={cn(textStyles({ variant: "subheading" }), "break-words text-md")}>
        {title}
      </span>
      {lines.map((line) => (
        <span
          key={line}
          className={cn(textStyles({ variant: "bodySmall", tone: "body" }), "break-words")}
        >
          {line}
        </span>
      ))}
    </span>
  );
}

/** The fine lines over and under the rows of a list. */
export const ruleStyles = "border-b border-subtle first:border-t";
/** A row between them, at least 62 tall. */
export const ruledRowStyles = `flex min-h-15.5 items-center gap-4 py-2.5 ${ruleStyles}`;

/**
 * The journey and the room as AMPM has them, a ruled row for each.
 *
 *   <LineList lines={travelLines(household, EMPTY_DRAFT, copy)} />
 */
export function LineList({
  lines,
  children,
}: {
  readonly lines: readonly TravelLine[];
  /** Under the rows, close to them. */
  readonly children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <ul>
        {lines.map(({ key, words, more }) => (
          <li key={key} className={ruledRowStyles}>
            <RowWords title={words} lines={more} />
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
