import { Pressable, View } from "react-native";

import { usePortalPlan } from "@ampm/api-client";
import type { SubscriptionClientView } from "@ampm/core";
import { ProgressBar, Text, pagePress } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { daysLeftLabel, planShareLeft, untilLabel } from "./plan-status.format";

/** What the line says before the plan loads, or for a plan that does not end. */
const OPEN = "Hotel discovery is open";

function PlanWords({ term, now }: { readonly term: SubscriptionClientView; readonly now: Date }) {
  const left = daysLeftLabel(term, now);
  return (
    <>
      <Text variant="label" tone="primary" className="lg:text-sm">
        {left ? `Hotel discovery, ${left}` : OPEN}
      </Text>
      {left ? (
        <Text variant="caption" weight="medium" className="lg:text-xs">
          {untilLabel(term, now)}
        </Text>
      ) : null}
    </>
  );
}

/**
 * The plan on a phone's home (CP-01): how many days are left, until when, and the same as a bar that
 * runs down. It opens the plan page.
 */
export function PlanLine() {
  const link = usePageLink();
  const term = usePortalPlan().data?.current;
  const now = new Date();
  const share = term ? planShareLeft(term, now) : null;
  return (
    <Pressable
      accessibilityHint="Opens your plan and payments"
      {...pagePress(link("/portal/plan"))}
      className="min-h-touch justify-center gap-2 active:opacity-70 web:cursor-pointer web:hover:opacity-80"
      testID="manage-plan-link"
    >
      <View className="flex-row flex-wrap items-center justify-between gap-x-2">
        {term ? (
          <PlanWords term={term} now={now} />
        ) : (
          <Text variant="label" tone="primary" className="lg:text-sm">
            {OPEN}
          </Text>
        )}
      </View>
      {share === null ? null : <ProgressBar value={share} label="Days left on your plan" />}
    </Pressable>
  );
}
