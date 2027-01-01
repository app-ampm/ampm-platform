import { Stack, Text, uiCopy } from "@ampm/ui";

/* The cells of a report's table: 15 in every one, as the boards set a table. */

/**
 * Plain words or a number in a cell.
 *
 *   render: ({ lead }) => <Words>{lead}</Words>
 */
export function Words({ children }: { readonly children: string }) {
  return (
    <Text numberOfLines={2} className="text-md tabular-nums">
      {children}
    </Text>
  );
}

export interface TwoLineCellProps {
  readonly title: string;
  readonly detail: string;
}

/**
 * A row's name over a quieter line that says more of it.
 *
 *   render: ({ vendor, category }) => <TwoLineCell title={vendor.name} detail={category} />
 */
export function TwoLineCell({ title, detail }: TwoLineCellProps) {
  return (
    <Stack>
      <Text weight="semibold" tone="primary" numberOfLines={2} className="text-md">
        {title}
      </Text>
      <Text tone="muted" className="text-sm" numberOfLines={2}>
        {detail}
      </Text>
    </Stack>
  );
}

/**
 * A figure of AMPM's own, in a column whose heading carries the lock (`internal`): in gold, and said to be the team's
 * alone.
 *
 *   { key: "cost", header: "Costs us", internal: true, render: ({ cost }) => <OwnFigure>{costText(cost)}</OwnFigure> }
 */
export function OwnFigure({ children }: { readonly children: string }) {
  return (
    <Text
      tone="inherit"
      accessibilityLabel={uiCopy.internalPanel.figure(children)}
      className="text-md tabular-nums text-internal-ink"
    >
      {children}
    </Text>
  );
}
