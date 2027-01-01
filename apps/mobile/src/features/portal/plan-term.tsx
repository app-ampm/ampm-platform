import { usePortalPayments } from "@ampm/api-client";
import {
  clientAmount,
  formatNearDay,
  type PaymentClientView,
  type SubscriptionClientView,
} from "@ampm/core";
import { formatMoney, ProgressBar, Section, Stack, StatusChip, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";

import { daysUsed, paidLine, planChip } from "./plan-status.format";

/** The days of the plan as a bar that fills, with the same in words. */
function DaysUsedBar({ term, now }: { readonly term: SubscriptionClientView; readonly now: Date }) {
  const used = daysUsed(term, now);
  if (!used || !term.startsAt) return null;
  return (
    <Stack gap={2.5}>
      <ProgressBar
        value={used.share}
        size="lg"
        tone="brand"
        label="Days of your plan"
        valueText={used.line}
      />
      <Text className="text-sm">
        {`${used.line}. It started on ${formatNearDay(term.startsAt, now)}.`}
      </Text>
    </Stack>
  );
}

/** The latest payment for a plan that was not given back: the one that opened this term. */
const planPayment = (payments: readonly PaymentClientView[]): PaymentClientView | undefined =>
  payments.find(({ purpose, status }) => purpose === "subscription" && status !== "refunded");

function termFacts(paid: PaymentClientView | undefined): readonly FactRow[] {
  const fixed: readonly FactRow[] = [
    { key: "renews", label: "Renews by itself", value: "No" },
    { key: "refunds", label: "Refunds", value: "None" },
  ];
  if (!paid) return fixed;
  const price = formatMoney(clientAmount(paid.amount.minor, paid.amount.currency)).text;
  return [
    { key: "price", label: "Price", value: price },
    ...fixed,
    { key: "paid", label: "Paid", value: paidLine(paid.method, paid.paidAt) },
  ];
}

/** The plan that runs, on its own page (APlan): how many of its days are used, and its few facts. */
export function PlanTerm({ term }: { readonly term: SubscriptionClientView }) {
  const now = new Date();
  const paid = planPayment(usePortalPayments().data?.items ?? []);
  const chip = planChip(term.status);
  return (
    <Section
      title={term.planName}
      trailing={term.status === "active" ? null : <StatusChip {...chip} />}
      testID={`plan-term-${term.id}`}
    >
      <Stack gap={4.5}>
        <DaysUsedBar term={term} now={now} />
        <FactRows items={termFacts(paid)} />
      </Stack>
    </Section>
  );
}
