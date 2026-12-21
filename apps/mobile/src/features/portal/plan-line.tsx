import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";

import { usePortalPlan } from "@ampm/api-client";
import type { SubscriptionClientView } from "@ampm/core";
import { ProgressBar, Text } from "@ampm/ui";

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
  const router = useRouter();
  const term = usePortalPlan().data?.current;
  const now = new Date();
  const share = term ? planShareLeft(term, now) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Opens your plan and payments"
      onPress={() => router.push("/portal/plan")}
      className="min-h-touch justify-center gap-2 active:opacity-80 web:cursor-pointer"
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
