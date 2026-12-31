import type { Href } from "expo-router";

import { useWeddingPayments } from "@ampm/api-client";
import { clientAmount, type Money, type WeddingProjectStaffView } from "@ampm/core";
import { Icon, InternalPanel, ListItem, MoneyText, Row, Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { PartError } from "@/features/day-phone/part-error";
import { sumRows, type RowsSum } from "@/features/wedding-budget/budget-groups";
import {
  costText,
  percentText,
  priceText,
  uncostedWords,
} from "@/features/wedding-budget/budget.format";
import { useBudgetRows } from "@/features/wedding-budget/use-budget-rows";
import { currentMilestone, milestoneStanding } from "@/features/wedding-payments/payments.format";
import { usePaymentPermissions } from "@/features/wedding-payments/use-payment-permissions";
import { usePageLink } from "@/navigation/use-page-link";

import { weddingBudgetHref, weddingPaymentsHref } from "./weddings.format";

const TITLE = "The money";

interface WeddingProps {
  readonly wedding: WeddingProjectStaffView;
}

interface MoneyRowProps {
  readonly title: string;
  readonly detail: string;
  readonly amount: Money;
  readonly href: Href;
  readonly testID: string;
}

/** A sum the family knows too, opening the page it comes from. */
function MoneyRow({ title, detail, amount, href, testID }: MoneyRowProps) {
  const link = usePageLink();
  const said = priceText(amount);
  return (
    <ListItem
      tone="plain"
      title={title}
      subtitle={detail}
      trailing={
        <Row gap={2.5}>
          <MoneyText amount={clientAmount(amount.minor)} weight="semibold" />
          <Icon name="chevron-right" size="sm" tone="accent" />
        </Row>
      }
      {...link(href)}
      accessibilityLabel={`${title}: ${said}. ${detail}`}
      testID={testID}
    />
  );
}

/** What AMPM pays for what they said yes to, and what it keeps of it: behind the lock. */
function OurSide({ costs }: { readonly costs: NonNullable<RowsSum["costs"]> }) {
  const { cost, marginPercent, spent } = costs;
  const left = uncostedWords(costs);
  const spentWords = spent.minor > 0 ? `${costText(spent)} spent so far.` : null;
  const note = [spentWords, left].filter(Boolean).join(" ");
  return (
    <InternalPanel testID="budget-margin">
      <Row gap={4} justify="between" wrap>
        <Text className="text-md">{`Our cost ${costText(cost)}`}</Text>
        <Text weight="semibold" className="text-md">
          {marginPercent === null ? "No margin yet" : `Margin ${percentText(marginPercent)}`}
        </Text>
      </Row>
      {note ? <Text variant="bodySmall">{note}</Text> : null}
    </InternalPanel>
  );
}

/** What the family has paid of what was asked for, for whoever reads the payments; no amount while nothing was. */
function usePaid(wedding: WeddingProjectStaffView) {
  const { canRead } = usePaymentPermissions(wedding).client;
  const { data, error, refetch } = useWeddingPayments(wedding.id, { enabled: canRead });
  if (!canRead || !data || data.milestones.length === 0) {
    return { error: canRead && !data ? error : null, refetch, amount: null, detail: "" };
  }
  const next = currentMilestone(data);
  const asked = `Of ${priceText(data.totals.asked)} asked for`;
  const detail = next ? `${asked}. ${next.name}: ${milestoneStanding(next, new Date())}` : asked;
  return { error: null, refetch, amount: data.totals.received, detail };
}

interface FiguresProps extends WeddingProps {
  readonly approved: ReturnType<typeof useBudgetRows>;
  readonly paid: ReturnType<typeof usePaid>;
}

function Figures({ wedding, approved: { rows, readsAllCosts }, paid }: FiguresProps) {
  const { sum, costs } = sumRows(rows, readsAllCosts);
  if (rows.length === 0 && paid.amount === null) return null;
  return (
    <Section title={TITLE} testID="wedding-money">
      <RowList>
        {rows.length > 0 ? (
          <MoneyRow
            title="They’ve approved"
            detail={`Of ${priceText(sum.planned)} planned`}
            amount={sum.approved}
            href={weddingBudgetHref(wedding.id)}
            testID="wedding-budget-link"
          />
        ) : null}
        {paid.amount ? (
          <MoneyRow
            title="They’ve paid"
            detail={paid.detail}
            amount={paid.amount}
            href={weddingPaymentsHref(wedding.id)}
            testID="wedding-payments-link"
          />
        ) : null}
      </RowList>
      {costs && rows.length > 0 ? <OurSide costs={costs} /> : null}
    </Section>
  );
}

/**
 * A wedding's money on its first page (AWedding's "Budget"): what the family has said yes to, what they have paid and,
 * for those who may know all of its costs, AMPM's own side. Nothing while there is none of it, or for someone who reads
 * none; each opens its own page (D-325).
 *
 *   <WeddingMoney wedding={wedding} />
 */
export function WeddingMoney({ wedding }: WeddingProps) {
  const approved = useBudgetRows(wedding);
  const paid = usePaid(wedding);
  // One that could not be read says so and leaves the other where it is.
  return (
    <>
      {approved.error ? (
        <PartError title={TITLE} error={approved.error} onRetry={approved.refetch} />
      ) : (
        <Figures wedding={wedding} approved={approved} paid={paid} />
      )}
      {paid.error ? (
        <PartError
          title="What they’ve paid"
          error={paid.error}
          onRetry={() => void paid.refetch()}
        />
      ) : null}
    </>
  );
}
