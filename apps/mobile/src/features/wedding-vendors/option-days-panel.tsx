import type { VendorOptionDays } from "@ampm/core";
import { formatDay } from "@ampm/core";
import { Icon, Row, Text } from "@ampm/ui";
import { View } from "react-native";

import { Panel } from "@/components/panel";
import { StatusMark } from "@/components/status-mark";
import { vendorDaysWords } from "@/features/vendors/vendors.format";

import { daysAsked, daysWarning } from "./vendor-options.format";

/** What the vendor said of the days it is needed, and what to know before counting on it: it stops nothing. */
export function OptionDaysPanel({ days }: { readonly days: VendorOptionDays }) {
  const { availability } = days;
  const warning = daysWarning(days);
  return (
    <Panel
      title={availability || warning ? "Are they free?" : "The days they’re needed"}
      testID="option-days-panel"
    >
      <View>
        <Row gap={4} wrap>
          <Text weight="semibold" tone="primary" className="text-md">
            {daysAsked(days)}
          </Text>
          {availability ? <StatusMark {...vendorDaysWords(availability.status)} /> : null}
        </Row>
        {availability ? (
          <Text
            tone="muted"
            className="text-sm"
          >{`Heard ${formatDay(availability.verifiedAt)}`}</Text>
        ) : null}
      </View>
      {warning ? (
        <Row gap={2.5} align="start" testID="option-days-warning">
          <Icon name="alert-circle" size="sm" tone="accent" className="mt-0.5" />
          <View className="min-w-0 flex-1">
            <Text weight="semibold" tone="accent" className="text-md">
              Check before you count on them
            </Text>
            <Text className="text-md">{`${warning} You can offer them all the same.`}</Text>
          </View>
        </Row>
      ) : null}
    </Panel>
  );
}
