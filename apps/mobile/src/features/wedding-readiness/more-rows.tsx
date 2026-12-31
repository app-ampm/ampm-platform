import { useState, type ReactNode } from "react";

import { Button } from "@ampm/ui";

import { RowList } from "@/components/row-list";

export interface MoreRowsProps {
  /** What always shows; the rest only once it is asked for. */
  readonly rows: readonly ReactNode[];
  readonly rest: readonly ReactNode[];
  /** What the link says while the rest is away, and once it is there: "Show 7 more", "Show fewer". */
  readonly show: string;
  readonly hide: string;
  readonly testID: string;
}

/** With only one more row than this the link would take the room of the row it hides. */
const AT_FIRST = 3;

/** The first few of a long list, and the rest of it. */
export function firstFew(rows: readonly ReactNode[]): Pick<MoreRowsProps, "rows" | "rest"> {
  const isLong = rows.length > AT_FIRST + 1;
  return isLong
    ? { rows: rows.slice(0, AT_FIRST), rest: rows.slice(AT_FIRST) }
    : { rows, rest: [] };
}

/**
 * A list with some of it out of the way until somebody asks for it (AReady's "Show 7 more"): the rest of what is ready,
 * what was called off.
 *
 *   <MoreRows {...firstFew(done.map(rowOf))} show="Show 7 more" hide="Show fewer" testID="checks-done" />
 */
export function MoreRows({ rows, rest, show, hide, testID }: MoreRowsProps) {
  const [isAll, setAll] = useState(false);
  const shown = isAll ? [...rows, ...rest] : rows;
  return (
    <>
      {shown.length > 0 ? <RowList>{shown}</RowList> : null}
      {rest.length > 0 ? (
        <Button
          variant="link"
          size="sm"
          className="self-start"
          aria-expanded={isAll}
          onPress={() => setAll(!isAll)}
          testID={testID}
        >
          {isAll ? hide : show}
        </Button>
      ) : null}
    </>
  );
}
