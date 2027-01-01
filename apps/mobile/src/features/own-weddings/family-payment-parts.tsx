import { Pressable, View } from "react-native";

import { useClientInvoiceLink } from "@ampm/api-client";
import { clientAmount, formatDay, type FamilyMilestone } from "@ampm/core";
import { cn, focusRingStyles, Icon, MoneyText, Row, Section, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { useOpenLink } from "@/features/hotels-admin/use-open-link";

import {
  familyPaymentStanding,
  howPaid,
  isToPay,
  leftToPay,
  priceText,
} from "./family-payment.format";

interface MilestoneOf {
  readonly milestone: FamilyMilestone;
}

/** What it is called while nothing is asked of them: "Paid", "To pay", "AMPM is checking". */
function standingTitle({ status, received, saidPaidAt }: FamilyMilestone): string {
  if (status === "paid") return "Paid";
  if (status === "invoiced" && saidPaidAt) return "AMPM is checking";
  return received.minor > 0 ? "Left to pay" : "To pay";
}

/** How much, in the size of the page's one figure. */
function Amount({ milestone }: MilestoneOf) {
  const { status, received } = milestone;
  const amount = status === "paid" ? received : leftToPay(milestone);
  if (!amount || status === "waived")
    return (
      <Text variant="heading" accessibilityRole="text" className="text-4xl">
        {status === "waived" ? "Nothing" : "Not known yet"}
      </Text>
    );
  return (
    <MoneyText
      amount={clientAmount(amount.minor)}
      variant="stat"
      weight="normal"
      className="text-5xl lg:text-5.5xl"
    />
  );
}

/**
 * Where it stands, and what they do next if anything. While it waits for them the page's title has the amount and the
 * card beside it how to pay, so this is one sentence; else it is the panel with the amount.
 */
export function PaymentStanding({ milestone }: MilestoneOf) {
  const words = familyPaymentStanding(milestone, new Date());
  if (isToPay(milestone))
    return (
      <Text className="text-lg" testID="payment-standing">
        {words}
      </Text>
    );
  return (
    <Panel title={standingTitle(milestone)} testID="payment-standing">
      <Amount milestone={milestone} />
      <Row gap={2} align="start">
        {milestone.status === "paid" ? (
          <Icon name="check" size="sm" tone="accent" className="mt-0.5" />
        ) : null}
        <Text className="min-w-0 shrink text-md">{words}</Text>
      </Row>
    </Panel>
  );
}

/** The invoice AMPM sent, the whole row opening its PDF (APayment). */
export function PaymentInvoice({ milestone }: MilestoneOf) {
  const link = useClientInvoiceLink(milestone.id);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(undefined, callbacks));
  const { invoice } = milestone;
  if (!invoice) return null;
  const { number, issueDate, dueDate, amount } = invoice;
  const days = `Issued ${formatDay(issueDate)}, due ${formatDay(dueDate)}`;
  return (
    <Section title="Your invoice" testID="payment-invoice">
      <RowList>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open invoice ${number}, ${priceText(amount)}. ${days}`}
          accessibilityState={{ busy: link.isPending }}
          onPress={open}
          className={cn(
            "min-h-17 flex-row items-center gap-4 border-t border-subtle py-3",
            focusRingStyles,
          )}
          testID="payment-invoice-open"
        >
          <View className="min-w-0 flex-1 gap-0.5">
            <Text weight="semibold" tone="primary" className="text-md">
              {number}
            </Text>
            <Text className="text-sm">{days}</Text>
          </View>
          <View className="shrink-0 items-end gap-0.5">
            <Text tone="primary" className="text-sm">
              {priceText(amount)}
            </Text>
            <Text tone="muted" className="text-sm">
              {link.isPending ? "Opening" : "Open the PDF"}
            </Text>
          </View>
          <Icon name="arrow-right" size="sm" tone="accent" />
        </Pressable>
      </RowList>
    </Section>
  );
}

/** What has reached AMPM, payment by payment, and what was given back of it. */
export function PaymentReceipts({ milestone: { payments } }: MilestoneOf) {
  if (payments.length === 0) return null;
  return (
    <Section title="What you’ve paid" testID="payment-receipts">
      <RowList>
        {payments.map((payment) => (
          <View key={payment.id} className="gap-0.5 border-t border-subtle py-3">
            <MoneyText
              amount={clientAmount(payment.amount.minor)}
              variant="body"
              weight="semibold"
              tone="primary"
              className="text-md"
            />
            <Text className="text-sm">{howPaid(payment)}</Text>
            {payment.givenBack.minor > 0 ? (
              <Text className="text-sm">{`AMPM gave back ${priceText(payment.givenBack)} of it.`}</Text>
            ) : null}
          </View>
        ))}
      </RowList>
    </Section>
  );
}
