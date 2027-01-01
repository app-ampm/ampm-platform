import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

/** One row: what it is, in the headline's letters, and the words about it. */
export interface RuledRow {
  readonly title: string;
  readonly children: ReactNode;
}

export interface RuledRowsProps {
  readonly rows: readonly RuledRow[];
  /** `close` inside half a page, where the titles take less of the width. */
  readonly look?: "wide" | "close" | undefined;
  readonly className?: string | undefined;
}

/**
 * A page's facts as ruled rows: a title in Cormorant Garamond at the left and the words about it at the right, one over
 * the other on a phone.
 *
 *   <RuledRows rows={[{ title: "Strategy", children: "What the celebration is for, and who is coming." }]} />
 */
export function RuledRows({ rows, look = "wide", className }: RuledRowsProps) {
  const isClose = look === "close";
  return (
    <dl className={cn("flex flex-col", className)}>
      {rows.map(({ title, children }) => (
        <div
          key={title}
          className={cn(
            "flex flex-col gap-1.5 border-t border-subtle py-5 last:border-b md:flex-row md:items-baseline md:gap-8 md:py-6",
            isClose && "md:gap-6 md:py-5",
          )}
        >
          <dt
            className={cn(
              textStyles({ variant: "heading" }),
              "text-balance md:w-5/12 md:shrink-0",
              isClose ? "text-2xl md:text-3xl" : "xl:text-4xl",
            )}
          >
            {title}
          </dt>
          <dd className={cn(textStyles(), "min-w-0 md:flex-1")}>{children}</dd>
        </div>
      ))}
    </dl>
  );
}
