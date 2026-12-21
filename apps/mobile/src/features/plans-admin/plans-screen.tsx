import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { usePlanAdminList, useStaffAccess } from "@ampm/api-client";
import type { PlanAdminList, PlanAdminView } from "@ampm/core";
import { Button, EmptyState, Grid, QueryErrorState, Screen, Stack } from "@ampm/ui";

import { RowsLoading } from "@/features/admin/rows-loading";
import { SettingsHeader } from "@/features/admin/settings-header";
import { useGoToSignIn } from "@/navigation/sign-in";

import { DemoPanel } from "./demo-panel";
import { PlanFormSheet } from "./plan-form-sheet";
import { PlanPanel } from "./plan-panel";
import type { PlanFormTarget } from "./use-plan-form";

/** The capability that writes plans: the Super Admin's (Sales and Finance read). */
const PLAN_WRITE_PERMISSION = "crm.plans.update";

/** Whoever reads the hotels reads which of them a demo shows. */
const DEMO_READ_PERMISSION = "hotels.hotel_profiles_client_fields.read";

interface BodyProps {
  readonly plans: UseQueryResult<PlanAdminList>;
  readonly onEdit?: ((plan: PlanAdminView) => void) | undefined;
  /** What a demo shows, where the reader may see it; it takes the next place in the grid. */
  readonly demo: ReactNode;
}

function PlansBody({ plans, onEdit, demo }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (plans.isPending) return <RowsLoading testID="plans-loading" />;
  if (plans.isError) {
    return (
      <QueryErrorState
        error={plans.error}
        onRetry={() => void plans.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to see the plans",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  const items = plans.data.items;
  return (
    <Stack gap={4.5}>
      {items.length === 0 ? (
        <EmptyState
          title="No plans yet"
          description="What clients can buy shows here. Until one is on sale, the website asks them to talk to you."
        />
      ) : null}
      <Grid columns={{ lg: 2 }} gap={4.5} testID="plans-table">
        {items.map((plan) => (
          <PlanPanel key={plan.id} plan={plan} onEdit={onEdit} />
        ))}
        {demo}
      </Grid>
    </Stack>
  );
}

export interface PlansScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Plans and demo (Admin-Plans, TW-92, D-219): each plan on its own card, and what a demo shows before
 * someone pays. A Super Admin adds, changes and sells plans; Sales and Finance read. Only a plan on sale
 * reaches the website (PUB-07) and the client's own list (CP-11).
 *
 *   <PlansScreen tabBar={<AppTabBar />} />
 */
export function PlansScreen({ tabBar }: PlansScreenProps) {
  const plans = usePlanAdminList();
  const access = useStaffAccess();
  const canWrite = access.holds(PLAN_WRITE_PERMISSION);
  const [form, setForm] = useState<PlanFormTarget | null>(null);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <SettingsHeader
          title="Plans and demo"
          subtitle="What clients pay for, and what a demo shows before they do"
          actions={
            canWrite ? (
              <Button icon="plus" onPress={() => setForm({ kind: "new" })} testID="plan-new">
                Add a plan
              </Button>
            ) : null
          }
        />
      }
    >
      <PlansBody
        plans={plans}
        onEdit={canWrite ? (plan) => setForm({ kind: "edit", plan }) : undefined}
        demo={access.holds(DEMO_READ_PERMISSION) ? <DemoPanel /> : null}
      />
      <PlanFormSheet target={form} onClose={() => setForm(null)} />
    </Screen>
  );
}
