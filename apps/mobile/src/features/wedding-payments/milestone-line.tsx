import { isPaymentLate, type PaymentMilestone, type WeddingProjectStaffView } from "@ampm/core";
import { cn, focusRingStyles, pagePress, Text } from "@ampm/ui";
import { Pressable, View } from "react-native";

import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { currentMilestone, milestoneChip, THE_REST } from "./payments.format";

type Standing = "settled" | "now" | "to_come";

/** Filled once it is settled, filled in its middle while it is the one being paid, empty before that. */
const DOT: Readonly<Record<Standing, string>> = {
  settled: "bg-brand",
  now: "border-4 border-brand bg-surface",
  to_come: "border border-strong",
};

interface MilestoneRowProps {
  readonly projectId: string;
  readonly milestone: PaymentMilestone;
  readonly standing: Standing;
  readonly isLast: boolean;
}

function MilestoneRow({ projectId, milestone, standing, isLast }: MilestoneRowProps) {
  const link = usePageLink();
  const { id, name, amount } = milestone;
  const now = new Date();
  const { label } = milestoneChip(milestone, now);
  const isWaiting = standing === "now" || isPaymentLate(milestone, now);
  const price = amount ? priceText(amount) : THE_REST;
  return (
    <Pressable
      {...pagePress(link(weddingMilestoneHref(projectId, id)))}
      accessibilityLabel={[name, price, label].join(", ")}
      className={cn("min-h-12 flex-row gap-4 rounded-sm", focusRingStyles)}
      testID={`milestone-line-${id}`}
    >
      <View className="w-3 items-center pt-1.5" aria-hidden>
        <View className={cn("h-3 w-3 rounded-full", DOT[standing])} />
        {isLast ? null : <View className="w-px flex-1 bg-strong" />}
      </View>
      <View className={cn("min-w-0 flex-1 flex-row flex-wrap gap-x-4", isLast ? "" : "pb-5")}>
        <View className="min-w-32 flex-1">
          <Text weight="semibold" tone="primary" className="text-md">
            {name}
          </Text>
          <Text tone={isWaiting ? "accent" : "muted"} className="text-sm">
            {label}
          </Text>
        </View>
        <Text weight="semibold" tone="primary" className="text-md tabular-nums">
          {price}
        </Text>
      </View>
    </Pressable>
  );
}

const standingOf = ({ status }: PaymentMilestone): Standing =>
  status === "paid" || status === "waived" ? "settled" : "to_come";

export interface MilestoneLineProps {
  readonly wedding: WeddingProjectStaffView;
  readonly milestones: readonly PaymentMilestone[];
}

/**
 * The parts a client pays in as a line of days, beside the budget (AFinance): what is paid, the one being paid now and
 * what is still to come. Each opens its page.
 *
 *   <MilestoneLine wedding={wedding} milestones={payments.milestones} />
 */
export function MilestoneLine({ wedding, milestones }: MilestoneLineProps) {
  const currentId = currentMilestone({ milestones: [...milestones] })?.id;
  return (
    <View role="list" testID="milestone-line">
      {milestones.map((milestone, index) => (
        <View key={milestone.id} role="listitem">
          <MilestoneRow
            projectId={wedding.id}
            milestone={milestone}
            standing={milestone.id === currentId ? "now" : standingOf(milestone)}
            isLast={index === milestones.length - 1}
          />
        </View>
      ))}
    </View>
  );
}
