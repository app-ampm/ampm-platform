import { Children, type ReactNode } from "react";
import { View } from "react-native";

import { LongRows, type LongRowsProps } from "@ampm/ui";

/** Each row brings the rule over it; the list closes with one of its own. */
const CLOSED = "border-b border-subtle";

export interface RowListProps {
  /** The rows, top to bottom. */
  readonly children: ReactNode;
}

/**
 * Rows under each other as one list, ruled above, between and below. Each is an item of it whatever the row itself is, a link or plain words, so that a
 * screen reader says how many there are and which one it is on.
 *
 *   <RowList>{contracts.map((it) => <ListItem key={it.id} title={it.title} {...link(hrefOf(it))} />)}</RowList>
 */
export function RowList({ children }: RowListProps) {
  return (
    <View role="list" className={CLOSED}>
      {Children.map(children, (row) =>
        row === null || row === undefined ? null : <View role="listitem">{row}</View>,
      )}
    </View>
  );
}

/**
 * The same for a list that can grow to hundreds: only the rows near the window are drawn (`LongRows`).
 *
 *   <LongRowList rows={leads} keyExtractor={({ id }) => id} renderRow={(lead) => <LeadPhoneRow lead={lead} … />} />
 */
export function LongRowList<Row>({ renderRow, ...rows }: LongRowsProps<Row>) {
  return (
    <View role="list" className={CLOSED}>
      <LongRows
        {...rows}
        renderRow={(row, index) => <View role="listitem">{renderRow(row, index)}</View>}
      />
    </View>
  );
}
