import { View } from "react-native";

import { useClientInvoiceLink } from "@ampm/api-client";
import {
  clientAmount,
  formatDay,
  type FamilyMilestone,
  type FamilyMilestonePage,
} from "@ampm/core";
import { Card, cn, MoneyText, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { OpenLinkButton } from "@/features/hotels-admin/open-link-button";

import {
  familyPaymentChip,
  familyPaymentStanding,
  howPaid,
  leftToPay,
  priceText,
} from "./family-payment.format";

interface MilestoneOf {
  readonly milestone: FamilyMilestone;
}

/** How much is left to pay, or was paid, and what they do next. */
export function PaymentStanding({ milestone }: MilestoneOf) {
  const { status, received } = milestone;
  const isSettled = status === "paid";
  const amount = isSettled ? received : leftToPay(milestone);
  return (
    <Card
      tone={isSettled ? "peacock" : "paper"}
      className="gap-4 rounded-xl p-5 md:rounded-3xl md:p-7"
      testID="payment-standing"
    >
      <Row gap={3} justify="between" align="start" wrap>
        <Stack gap={1.5} className="min-w-48 flex-1">
          <Text weight="semibold" tone="muted">
            {isSettled ? "Paid" : received.minor > 0 ? "Left to pay" : "To pay"}
          </Text>
          {amount && status !== "waived" ? (
            <MoneyText amount={clientAmount(amount.minor)} variant="display" />
          ) : (
            <Text variant="heading">{status === "waived" ? "Nothing" : "Not known yet"}</Text>
          )}
        </Stack>
        <StatusChip {...familyPaymentChip(milestone, new Date())} testID="payment-status" />
      </Row>
      <Text>{familyPaymentStanding(milestone, new Date())}</Text>
    </Card>
  );
}

/** The invoice AMPM sent, and what to write on the bank transfer that pays it. */
export function PaymentInvoice({ milestone, reference }: Omit<FamilyMilestonePage, "wedding">) {
  const link = useClientInvoiceLink(milestone.id);
  const { invoice, status } = milestone;
  if (!invoice) return null;
  const { number, issueDate, dueDate, amount } = invoice;
  return (
    <Panel
      title="Your invoice"
      trailing={
        <OpenLinkButton
          link={{
            isPending: link.isPending,
            mutate: (_id, callbacks) => link.mutate(undefined, callbacks),
          }}
          id={number}
          inBrowser
          name={`invoice ${number}`}
          testID="payment-invoice-open"
        />
      }
      testID="payment-invoice"
    >
      <FactRows
        items={[
          { key: "number", label: "Number", value: number },
          { key: "amount", label: "Amount", value: priceText(amount) },
          { key: "from", label: "From", value: formatDay(issueDate) },
          { key: "due", label: "Due", value: formatDay(dueDate) },
        ]}
      />
      {status === "invoiced" ? (
        <Text tone="muted">
          Pay it by bank transfer and write <Text weight="bold">{reference}</Text> as the reference,
          so AMPM knows it’s yours.
        </Text>
      ) : null}
    </Panel>
  );
}

/** What has reached AMPM, payment by payment, and what was given back of it. */
export function PaymentReceipts({ milestone: { payments } }: MilestoneOf) {
  if (payments.length === 0) return null;
  return (
    <Panel title="What you’ve paid" tone="night" testID="payment-receipts">
      <View>
        {payments.map((payment, index) => (
          <Stack
            key={payment.id}
            className={cn("py-2.5", index === 0 ? "pt-0.5" : "border-t border-subtle")}
          >
            <MoneyText amount={clientAmount(payment.amount.minor)} variant="body" weight="bold" />
            <Text tone="muted" className="text-md">
              {howPaid(payment)}
            </Text>
            {payment.givenBack.minor > 0 ? (
              <Text className="text-md">{`AMPM gave back ${priceText(payment.givenBack)} of it.`}</Text>
            ) : null}
          </Stack>
        ))}
      </View>
    </Panel>
  );
}
