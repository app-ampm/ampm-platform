import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

/** One column: its title in the headline's letters and the words under it. */
export interface RuledColumn {
  readonly title: string;
  readonly children: ReactNode;
}

export interface RuledColumnsProps {
  readonly columns: readonly RuledColumn[];
  /** Ordered where one comes after another. */
  readonly isOrdered?: boolean | undefined;
}

const COLUMNS: Readonly<Record<number, string>> = {
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-2 xl:grid-cols-4",
  5: "md:grid-cols-3 xl:grid-cols-5",
};

/**
 * Short facts side by side, each under a heavy rule: a title in Cormorant Garamond and a line about it. One over the
 * other on a phone.
 *
 *   <RuledColumns columns={[{ title: "Rates carry a date", children: "Every hotel rate shows when AMPM last checked it." }]} />
 */
export function RuledColumns({ columns, isOrdered = false }: RuledColumnsProps) {
  const List = isOrdered ? "ol" : "ul";
  return (
    <List className={cn("grid gap-7 md:gap-x-10", COLUMNS[columns.length] ?? "md:grid-cols-3")}>
      {columns.map(({ title, children }) => (
        <li key={title} className="flex flex-col gap-2.5 border-t-2 border-current pt-5">
          <h3 className={cn(textStyles({ variant: "heading" }), "text-3xl xl:text-4xl")}>
            {title}
          </h3>
          <p className={cn(textStyles(), "text-md lg:text-md")}>{children}</p>
        </li>
      ))}
    </List>
  );
}
