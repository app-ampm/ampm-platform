import { clientAmount, type WeddingProjectStaffView } from "@ampm/core";
import { Button, MoneyText, ProgressBar, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PartError } from "@/features/day-phone/part-error";
import { weddingBudgetHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { MarginPanel } from "./budget-cards";
import { sumRows, type RowsSum } from "./budget-groups";
import { approvedShare, priceText } from "./budget.format";
import { useBudgetPermissions } from "./use-budget-permissions";
import { useBudgetRows } from "./use-budget-rows";

const TITLE = "What they’ve approved";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

/** How much of the plan the family has said yes to, and the way to the budget. */
function ApprovedPanel({ wedding, sum }: WeddingOf & Pick<RowsSum, "sum">) {
  const link = usePageLink();
  return (
    <Panel
      title={TITLE}
      trailing={
        <Button
          variant="secondary"
          size="sm"
          {...link(weddingBudgetHref(wedding.id))}
          accessibilityLabel="Open the budget"
          testID="wedding-budget-link"
        >
          Open
        </Button>
      }
      testID="wedding-money"
    >
      <MoneyText amount={clientAmount(sum.approved.minor)} variant="title" />
      <ProgressBar value={approvedShare(sum)} label="Approved, of what is planned" />
      <Text tone="muted">{`Of ${priceText(sum.planned)} planned.`}</Text>
    </Panel>
  );
}

function OpenMoney({ wedding }: WeddingOf) {
  const { rows, readsAllCosts, error, refetch } = useBudgetRows(wedding);
  if (error) return <PartError title={TITLE} error={error} onRetry={refetch} />;
  if (rows.length === 0) return null;
  const { sum, costs } = sumRows(rows, readsAllCosts);
  return (
    <Stack gap={4.5}>
      <ApprovedPanel wedding={wedding} sum={sum} />
      {costs ? <MarginPanel costs={costs} /> : null}
    </Stack>
  );
}

/**
 * A wedding's money on its own page (Admin-Wedding): what the family has approved of what is planned and, for
 * those who may know all of its costs, AMPM's margin. Nothing while the budget is empty or for someone who
 * reads none of it. What the family has paid stands beside it (`PaidPanel`, D-325).
 *
 *   <WeddingMoney wedding={wedding} />
 */
export function WeddingMoney({ wedding }: WeddingOf) {
  const { canOpen } = useBudgetPermissions(wedding);
  return canOpen ? <OpenMoney wedding={wedding} /> : null;
}
