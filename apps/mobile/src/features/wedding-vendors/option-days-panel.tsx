import type { VendorOptionDays } from "@ampm/core";
import { formatDay } from "@ampm/core";
import { Callout, Row, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { vendorDaysWords } from "@/features/vendors/vendors.format";

import { daysAsked, daysWarning } from "./vendor-options.format";

/** What the vendor said of the days it is needed, and what to know before counting on it: it stops nothing. */
export function OptionDaysPanel({ days }: { readonly days: VendorOptionDays }) {
  const { availability } = days;
  const warning = daysWarning(days);
  return (
    <Panel title="Are they free?" testID="option-days-panel">
      <Row gap={2} wrap>
        <Text weight="bold">{daysAsked(days)}</Text>
        {availability ? <StatusChip {...vendorDaysWords(availability.status)} size="sm" /> : null}
      </Row>
      {availability ? (
        <Text tone="muted">{`Heard ${formatDay(availability.verifiedAt)}`}</Text>
      ) : null}
      {warning ? (
        <Callout
          kind="awaiting-confirmation"
          title="Check before you count on them"
          testID="option-days-warning"
        >
          {`${warning} You can offer them all the same.`}
        </Callout>
      ) : null}
    </Panel>
  );
}
