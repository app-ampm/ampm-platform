import { useWeddingPayments } from "@ampm/api-client";
import { clientAmount, type WeddingPayments, type WeddingProjectStaffView } from "@ampm/core";
import { Button, MoneyText, ProgressBar, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PartError } from "@/features/day-phone/part-error";
import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingPaymentsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { currentMilestone, milestoneStanding } from "./payments.format";
import { usePaymentPermissions } from "./use-payment-permissions";

const TITLE = "What they’ve paid";

/** "Of ₹25,00,000 asked for", or that nobody has said how much yet. */
const askedWords = ({ asked }: WeddingPayments["totals"]): string =>
  asked.minor > 0 ? `Of ${priceText(asked)} in milestones.` : "No milestone has an amount yet.";

/** What comes next: the part being paid now, and where it stands. */
function NextUp({ payments }: { readonly payments: WeddingPayments }) {
  const next = currentMilestone(payments);
  if (!next) return null;
  return (
    <Text>
      <Text weight="bold">{`${next.name}. `}</Text>
      {milestoneStanding(next, new Date())}
    </Text>
  );
}

/**
 * What a wedding's family has paid, on the wedding's own page (Admin-Wedding), and the way to its payments.
 * Nothing while there is no milestone, or for someone who does not read them.
 *
 *   <PaidPanel wedding={wedding} />
 */
export function PaidPanel({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const link = usePageLink();
  const { canRead } = usePaymentPermissions(wedding).client;
  const payments = useWeddingPayments(wedding.id, { enabled: canRead });
  if (!canRead) return null;
  if (payments.isError) {
    return (
      <PartError title={TITLE} error={payments.error} onRetry={() => void payments.refetch()} />
    );
  }
  if (!payments.data || payments.data.milestones.length === 0) return null;
  const { totals } = payments.data;
  const share = totals.asked.minor > 0 ? totals.received.minor / totals.asked.minor : 0;
  return (
    <Panel
      title={TITLE}
      trailing={
        <Button
          variant="secondary"
          size="sm"
          {...link(weddingPaymentsHref(wedding.id))}
          accessibilityLabel="Open the payments"
          testID="wedding-payments-link"
        >
          Open
        </Button>
      }
      testID="wedding-paid"
    >
      <MoneyText amount={clientAmount(totals.received.minor)} variant="title" />
      <ProgressBar value={Math.min(share, 1)} label="Paid, of what is asked for" />
      <Text tone="muted">{askedWords(totals)}</Text>
      <NextUp payments={payments.data} />
    </Panel>
  );
}
