import { View } from "react-native";

import { formatDay, type WeddingPayments } from "@ampm/core";
import { cn, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { priceText } from "@/features/wedding-budget/budget.format";

/**
 * The invoices that were cancelled, the latest first, with why. They stay as the record; nothing is done with them.
 *
 *   <CancelledInvoices invoices={payments.cancelled} />
 */
export function CancelledInvoices({
  invoices,
}: {
  readonly invoices: WeddingPayments["cancelled"];
}) {
  if (invoices.length === 0) return null;
  return (
    <Panel title="Cancelled" testID="cancelled-invoices">
      <View accessibilityRole="list">
        {invoices.map((invoice, index) => (
          <Stack
            key={invoice.id}
            className={cn("py-2.5", index === 0 ? "pt-0.5" : "border-t border-subtle")}
          >
            <Text weight="bold">{`${invoice.number}, ${priceText(invoice.amount)}`}</Text>
            <Text tone="muted" className="text-md">
              {`${invoice.milestoneName}. From ${formatDay(invoice.issueDate)}${invoice.sentAt ? "" : ", never sent"}`}
            </Text>
            {invoice.cancelReason ? (
              <Text tone="muted" className="text-md">{`“${invoice.cancelReason}”`}</Text>
            ) : null}
          </Stack>
        ))}
      </View>
    </Panel>
  );
}
