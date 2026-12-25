import { useDueMilestones, useDueMilestoneViews } from "@ampm/api-client";
import { clientAmount } from "@ampm/core";
import { Button, Card, MoneyText, Skeleton, Text } from "@ampm/ui";

import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { dueMilestoneChip, milestoneAmount, milestoneFor } from "./owed.format";

/**
 * The family's payment that is late the longest, on a phone's one gold card in the team's new look, with the way to its
 * page, where the family is reminded. Nothing while no family is late.
 *
 *   {isPhone ? <LatePaymentCard /> : null}
 */
export function LatePaymentCard() {
  const link = usePageLink();
  const lateCount = useDueMilestoneViews().data?.late.count ?? 0;
  const late = useDueMilestones("late", { enabled: lateCount > 0 });
  if (lateCount === 0) return null;
  if (late.isPending) return <Skeleton className="h-40 w-full rounded-3xl" />;
  const [first] = late.items;
  if (!first) return null;
  const amount = milestoneAmount(first);
  return (
    <Card tone="gold" className="gap-1 rounded-3xl p-5" testID="owed-first">
      <Text weight="bold">{dueMilestoneChip(first, new Date()).label}</Text>
      {amount ? <MoneyText amount={clientAmount(amount.minor)} variant="title" /> : null}
      <Text>{`From ${first.wedding.name}, ${milestoneFor(first)}`}</Text>
      <Button
        variant="ink"
        className="mt-3 self-start"
        {...link(weddingMilestoneHref(first.wedding.id, first.id))}
        testID="owed-first-open"
      >
        See this payment
      </Button>
    </Card>
  );
}
