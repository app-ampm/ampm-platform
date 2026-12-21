import { Row, StatusChip, Text } from "@ampm/ui";

import type { Badge } from "../consultancy/consultancy.format";

/*
 * What the parts of the staff enquiry share: the first row of a record's card, and the label-and-figure
 * row the internal panels list their amounts in.
 */

/** A record card's first row: its name and its status, which always carries a word. */
export function RecordHeader({ title, badge }: { readonly title: string; readonly badge: Badge }) {
  return (
    <Row gap={2} justify="between" align="start">
      <Text weight="extrabold" tone="primary" className="min-w-0 flex-1 text-lg">
        {title}
      </Text>
      <StatusChip label={badge.label} tone={badge.tone} size="sm" />
    </Row>
  );
}

/** A label and its figure on one line, read as one phrase ("Our margin, 18.3% ₹3,30,000"). */
export function FigureRow({
  label,
  value,
}: {
  readonly label: string;
  /** Already formatted: internal figures are formatted strings, never MoneyText (client amounts only). */
  readonly value: string;
}) {
  return (
    <Row
      gap={3}
      justify="between"
      align="start"
      accessible
      accessibilityLabel={`${label} ${value}`}
    >
      <Text weight="semibold" tone="primary" className="min-w-0 flex-1">
        {label}
      </Text>
      <Text weight="extrabold" tone="primary" className="tabular-nums">
        {value}
      </Text>
    </Row>
  );
}
