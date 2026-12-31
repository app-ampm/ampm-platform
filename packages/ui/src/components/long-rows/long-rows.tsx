import { Fragment, type ReactNode } from "react";

import { RowGroups } from "./row-groups";
import { inGroups, ROWS_A_GROUP } from "./row-window";

export interface LongRowsProps<Row> {
  readonly rows: readonly Row[];
  readonly keyExtractor: (row: Row) => string;
  readonly renderRow: (row: Row, index: number) => ReactNode;
}

/**
 * The rows of a list that can grow to hundreds, one under the other: only those near the window are drawn, so the two
 * thousandth guest scrolls as the twentieth does (D-461). It goes inside a Card on a `Screen`, which tells it when the
 * page moves; a page with a scroll view of its own gives its content a `ScrollMovesProvider`. The rows have no gap
 * between them: each draws its own rule, by its index.
 *
 *   <Card tone="paper" padding="none">
 *     <LongRows rows={guests} keyExtractor={({ id }) => id} renderRow={(guest, index) => <ListItem … />} />
 *   </Card>
 */
export function LongRows<Row>({ rows, keyExtractor, renderRow }: LongRowsProps<Row>) {
  const groups = inGroups(rows);
  return (
    <RowGroups
      sizes={groups.map(({ length }) => length)}
      renderGroup={(group) =>
        groups[group]?.map((row, index) => (
          <Fragment key={keyExtractor(row)}>
            {renderRow(row, group * ROWS_A_GROUP + index)}
          </Fragment>
        ))
      }
    />
  );
}
