import { useDueMilestones } from "@ampm/api-client";
import type { DueMilestone } from "@ampm/core";
import { Button, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { dueMilestoneChip, milestoneAmount } from "./owed.format";
import { THE_REST } from "./payments.format";

/** What there is to do about it: call the family, or look for the money they say they sent. */
function wordsOf(late: DueMilestone): { readonly title: string; readonly text: string } {
  const amount = milestoneAmount(late);
  const what = `${late.name}, ${amount ? priceText(amount) : THE_REST.toLowerCase()}`;
  const from = late.wedding.name;
  if (late.saidPaidAt) {
    return { title: "Did this one arrive?", text: `${from} say they have paid: ${what}.` };
  }
  const { label } = dueMilestoneChip(late, new Date());
  return { title: "Call this family?", text: `${from}: ${what}. ${label}.` };
}

/**
 * The family's payment that is late the longest, on the page's one ivory card (ADue), with the way to its page, where
 * the family is reminded and the money is written down. Nothing while no family is late.
 *
 *   {clients.late.count > 0 ? <LatePaymentCard /> : null}
 */
export function LatePaymentCard() {
  const link = usePageLink();
  const late = useDueMilestones("late");
  if (late.isPending) return <Skeleton className="h-52 w-full rounded-md" />;
  const [first] = late.items;
  if (!first) return null;
  const { title, text } = wordsOf(first);
  return (
    <Panel tone="ivory" title={title} testID="owed-first">
      <Text className="text-md">{text}</Text>
      <Button
        variant="ink"
        fullWidth
        className="mt-2"
        {...link(weddingMilestoneHref(first.wedding.id, first.id))}
        testID="owed-first-open"
      >
        See this payment
      </Button>
    </Panel>
  );
}
