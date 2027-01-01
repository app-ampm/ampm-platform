import { View } from "react-native";

import { usePortalPlan } from "@ampm/api-client";
import { capitalised, formatNearDay, type SubscriptionClientView } from "@ampm/core";
import { Card, Link, Text } from "@ampm/ui";

import { daysLeftLabel, planNotice } from "./plan-status.format";

function endLine(term: SubscriptionClientView, now: Date): string {
  return term.endsAt
    ? `Your plan ends on ${formatNearDay(term.endsAt, now)}`
    : "Hotel discovery is open";
}

/**
 * The plan on the client's home (AHomeSub, CP-01): when it ends and how long that is, or that a renewal waits to start,
 * and the way to its page. Quiet until the plan is known.
 */
export function PlanPanel() {
  const plan = usePortalPlan().data;
  if (!plan?.current) return null;
  const { current, next, renewable } = plan;
  const now = new Date();
  const renewed = next ? planNotice(plan) : null;
  const left = daysLeftLabel(current, now);
  const detail = renewed?.body ?? (left ? capitalised(left) : null);
  return (
    <Card
      padding="none"
      className="flex-row items-center justify-between gap-4 p-5 md:px-8 md:py-7"
      testID="plan-panel"
    >
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {renewed?.title ?? endLine(current, now)}
        </Text>
        {detail ? <Text className="text-md">{detail}</Text> : null}
      </View>
      <Link
        href="/portal/plan"
        variant="standalone"
        accessibilityLabel={renewable ? "Renew your plan" : "Your plan and payments"}
        testID="manage-plan-link"
      >
        {renewable ? "Renew" : "See it"}
      </Link>
    </Card>
  );
}
