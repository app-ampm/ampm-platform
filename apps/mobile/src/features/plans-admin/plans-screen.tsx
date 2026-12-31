import { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { UseQueryResult } from "@tanstack/react-query";

import { usePlanAdminList, useStaffAccess } from "@ampm/api-client";
import type { PlanAdminList, PlanAdminView } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useOpenPart } from "@/components/use-open-part";
import { RowsLoading } from "@/features/admin/rows-loading";
import { SettingsHeader } from "@/features/admin/settings-header";
import { useGoToSignIn } from "@/navigation/sign-in";

import { DemoPart } from "./demo-part";
import { PlanFormSheet } from "./plan-form-sheet";
import { PlanPanel } from "./plan-panel";
import { PlanRows } from "./plan-rows";
import type { PlanFormTarget } from "./use-plan-form";

/** The capability that writes plans: the Super Admin's (Sales and Finance read). */
const PLAN_WRITE_PERMISSION = "crm.plans.update";

/** Whoever reads the hotels reads which of them a demo shows. */
const DEMO_READ_PERMISSION = "hotels.hotel_profiles_client_fields.read";

interface PlansProps {
  readonly plans: readonly PlanAdminView[];
  readonly onEdit?: ((plan: PlanAdminView) => void) | undefined;
  /** What a demo shows, where the reader may see it. */
  readonly demo: ReactNode;
}

/** The plans and the demo, and the one that is open beside them: the one pressed, else the first that is sold. */
function Plans({ plans, onEdit, demo }: PlansProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const { part, show } = useOpenPart();
  const open =
    plans.find(({ id }) => id === openId) ??
    plans.find(({ status }) => status === "active") ??
    plans[0];
  const onOpen = ({ id }: PlanAdminView): void => {
    setOpenId(id);
    show();
  };
  return (
    <PageColumns
      look="close"
      main={
        <>
          {open ? (
            <PlanRows plans={plans} openId={open.id} onOpen={onOpen} />
          ) : (
            <EmptyState
              title="No plans yet"
              description="What clients can buy shows here. Until one is on sale, the website asks them to talk to you."
            />
          )}
          {demo}
        </>
      }
      side={
        open ? (
          <View ref={part} className="gap-6">
            <PlanPanel key={open.id} plan={open} onEdit={onEdit} />
          </View>
        ) : null
      }
      testID="plans-table"
    />
  );
}

interface BodyProps extends Omit<PlansProps, "plans"> {
  readonly plans: UseQueryResult<PlanAdminList>;
}

function PlansBody({ plans, ...rest }: BodyProps) {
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
  return <Plans plans={plans.data.items} {...rest} />;
}

export interface PlansScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Plans and demo (APlansAdm, TW-92, D-219): the plans with the open one beside them, and what a demo shows before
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
          add={
            canWrite
              ? { label: "Add a plan", onPress: () => setForm({ kind: "new" }), testID: "plan-new" }
              : undefined
          }
        />
      }
    >
      <PlansBody
        plans={plans}
        onEdit={canWrite ? (plan) => setForm({ kind: "edit", plan }) : undefined}
        demo={access.holds(DEMO_READ_PERMISSION) ? <DemoPart /> : null}
      />
      <PlanFormSheet target={form} onClose={() => setForm(null)} />
    </Screen>
  );
}
