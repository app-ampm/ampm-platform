import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { usePlanAdminList, useStaffAccess } from "@ampm/api-client";
import type { PlanAdminList, PlanAdminView } from "@ampm/core";
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  type DataTableColumn,
} from "@ampm/ui";

import { AdminSectionNav } from "@/features/admin/admin-section-nav";
import { useGoToSignIn } from "@/navigation/sign-in";

import { planPriceText, planRowSummary, planStatusChip, planTermText } from "./plan-admin.format";
import { PlanDetailSheet } from "./plan-detail-sheet";
import { PlanFormSheet } from "./plan-form-sheet";
import type { PlanFormTarget } from "./use-plan-form";

/** The capability that writes plans: the Super Admin's (Sales and Finance read). */
const PLAN_WRITE_PERMISSION = "crm.plans.update";

const COLUMNS: DataTableColumn<PlanAdminView>[] = [
  {
    key: "plan",
    header: "Plan",
    width: 220,
    grow: true,
    render: (plan) => (
      <Stack gap={1}>
        <Text variant="bodySmall" numberOfLines={1}>
          {plan.name}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {plan.planKey}
        </Text>
      </Stack>
    ),
  },
  {
    key: "status",
    header: "Status",
    width: 120,
    render: (plan) => <StatusChip size="sm" {...planStatusChip(plan.status)} />,
  },
  {
    key: "price",
    header: "Price",
    width: 120,
    render: (plan) => <Text variant="bodySmall">{planPriceText(plan)}</Text>,
  },
  {
    key: "term",
    header: "Term",
    width: 180,
    render: (plan) => (
      <Text variant="bodySmall" tone="muted" numberOfLines={1}>
        {planTermText(plan)}
      </Text>
    ),
  },
  {
    key: "clients",
    header: "Clients",
    width: 80,
    render: (plan) => <Text variant="bodySmall">{String(plan.runningSubscriptions)}</Text>,
  },
];

function PlansLoading() {
  return (
    <Stack gap={2} testID="plans-loading">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </Stack>
  );
}

interface BodyProps {
  readonly plans: UseQueryResult<PlanAdminList>;
  readonly onOpen: (plan: PlanAdminView) => void;
}

function PlansBody({ plans, onOpen }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (plans.isPending) return <PlansLoading />;
  if (plans.isError) {
    return (
      <QueryErrorState
        error={plans.error}
        onRetry={() => void plans.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view plans",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (plans.data.items.length === 0) {
    return (
      <EmptyState
        icon="clipboard"
        title="No plans yet"
        description="The plans clients buy appear here. Until one is on sale, the website says plans are on request."
      />
    );
  }
  return (
    <Card padding="sm" testID="plans-table">
      <DataTable
        columns={COLUMNS}
        rows={plans.data.items}
        keyExtractor={(plan) => plan.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={planRowSummary}
      />
    </Card>
  );
}

export interface PlansScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Plans and packages (TW-92, D-219): every plan with its status, price, term and how many clients hold
 * it. The Super Admin creates drafts, edits, publishes and retires; Sales and Finance read. Only plans
 * on sale reach the website (PUB-07) and the client's plan list (CP-11).
 *
 *   <PlansScreen tabBar={<AppTabBar />} />
 */
export function PlansScreen({ tabBar }: PlansScreenProps) {
  const plans = usePlanAdminList();
  const canWrite = useStaffAccess().holds(PLAN_WRITE_PERMISSION);
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<PlanFormTarget | null>(null);
  // The open plan is read from the list, so a publish or an edit shows in the sheet at once.
  const open = plans.data?.items.find((plan) => plan.id === openId) ?? null;
  const newPlan = canWrite ? (
    <Button size="sm" onPress={() => setForm({ kind: "new" })} testID="plan-new">
      New plan
    </Button>
  ) : null;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          eyebrow={plans.data ? `Settings · ${plans.data.items.length}` : "Admin console"}
          title="Plans and packages"
          actions={
            <>
              {newPlan}
              <AdminSectionNav current="plans" />
            </>
          }
        />
      }
    >
      <PlansBody plans={plans} onOpen={(plan) => setOpenId(plan.id)} />
      <PlanDetailSheet
        plan={form ? null : open}
        onClose={() => setOpenId(null)}
        onEdit={canWrite && open ? () => setForm({ kind: "edit", plan: open }) : undefined}
      />
      <PlanFormSheet target={form} onClose={() => setForm(null)} />
    </Screen>
  );
}
