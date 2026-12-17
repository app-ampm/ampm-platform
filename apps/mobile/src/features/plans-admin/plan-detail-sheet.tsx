import { useState } from "react";

import { planPublishGaps, planTypeLabel, type PlanAdminView } from "@ampm/core";
import { Button, Callout, ConfirmSheet, Sheet, Stack, StatusChip } from "@ampm/ui";

import { Field } from "@/features/admin/detail-field";

import {
  planHoldersText,
  planModulesText,
  planPriceText,
  planStatusChip,
  planTermText,
} from "./plan-admin.format";
import { usePlanStatus } from "./use-plan-status";

function PlanFacts({ plan }: { readonly plan: PlanAdminView }) {
  const chip = planStatusChip(plan.status);
  return (
    <Stack gap={3}>
      <StatusChip label={chip.label} tone={chip.tone} dot />
      <Field label="Key" value={plan.planKey} />
      <Field
        label="Type"
        value={`${planTypeLabel(plan.planType)}${plan.isDemo ? " · demo" : ""}`}
      />
      <Field label="Price" value={planPriceText(plan)} />
      <Field label="Term" value={planTermText(plan)} />
      {plan.trialDays !== null ? <Field label="Trial" value={`${plan.trialDays} days`} /> : null}
      <Field label="Terms version" value={plan.termsVersion ?? "Not set"} />
      <Field label="Modules" value={planModulesText(plan.modules)} />
      <Field label="Clients" value={planHoldersText(plan.runningSubscriptions)} />
    </Stack>
  );
}

interface ActionsProps {
  readonly plan: PlanAdminView;
  readonly onEdit: () => void;
  readonly onRetire: () => void;
  readonly publish: () => void;
  readonly pending: boolean;
}

function PlanActions({ plan, onEdit, onRetire, publish, pending }: ActionsProps) {
  const ready = planPublishGaps(plan).length === 0;
  return (
    <Stack gap={2}>
      {plan.status !== "active" ? (
        <Button
          fullWidth
          onPress={publish}
          loading={pending}
          disabled={!ready}
          testID="plan-publish"
        >
          {plan.status === "retired" ? "Put back on sale" : "Publish"}
        </Button>
      ) : null}
      <Button fullWidth variant="secondary" onPress={onEdit} testID="plan-edit">
        Edit
      </Button>
      {plan.status === "active" ? (
        <Button fullWidth variant="ghost" onPress={onRetire} testID="plan-retire">
          Retire
        </Button>
      ) : null}
    </Stack>
  );
}

/** What the plan lacks before it can be published, for the Super Admin. */
function PublishGaps({ gaps }: { readonly gaps: readonly string[] }) {
  if (gaps.length === 0) return null;
  return (
    <Callout kind="info" title="Before it can be published" blur={false}>
      {`${gaps.join(". ")}.`}
    </Callout>
  );
}

interface RetireConfirmProps {
  readonly plan: PlanAdminView;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
  readonly pending: boolean;
}

/** Retiring stops the sale at once, so it asks first and says who keeps the plan. */
function RetireConfirm({ plan, open, onClose, onConfirm, pending }: RetireConfirmProps) {
  return (
    <ConfirmSheet
      open={open}
      onClose={onClose}
      title={`Retire ${plan.name}?`}
      description={`It stops being sold at once. ${planHoldersText(plan.runningSubscriptions)} keep it until their terms end. You can put it back on sale later.`}
      confirmLabel="Retire"
      destructive
      loading={pending}
      onConfirm={onConfirm}
      testID="plan-retire-confirm"
    />
  );
}

export interface PlanDetailSheetProps {
  readonly plan: PlanAdminView | null;
  readonly onClose: () => void;
  /** Present only for the Super Admin: opens the edit form. Publish and retire come with it. */
  readonly onEdit?: (() => void) | undefined;
}

/**
 * One plan in full (TW-92): its status, price, term, terms version, modules and how many clients hold
 * it. The Super Admin publishes it (once nothing is missing: the gaps are listed), edits it, or retires
 * it after a confirmation. Sales and Finance read it. The server is the gate either way.
 */
export function PlanDetailSheet({ plan, onClose, onEdit }: PlanDetailSheetProps) {
  const [confirming, setConfirming] = useState(false);
  const status = usePlanStatus(plan, () => setConfirming(false));
  const gaps = plan && plan.status !== "active" ? planPublishGaps(plan) : [];
  return (
    <Sheet
      open={plan !== null}
      onClose={onClose}
      title={plan?.name ?? "Plan"}
      size="full"
      testID="plan-detail"
      footer={
        plan && onEdit ? (
          <PlanActions
            plan={plan}
            onEdit={onEdit}
            onRetire={() => setConfirming(true)}
            publish={() => status.run("publish")}
            pending={status.pending}
          />
        ) : undefined
      }
    >
      {plan ? (
        <Stack gap={4}>
          {onEdit ? <PublishGaps gaps={gaps} /> : null}
          <PlanFacts plan={plan} />
          <RetireConfirm
            plan={plan}
            open={confirming}
            onClose={() => setConfirming(false)}
            onConfirm={() => status.run("retire")}
            pending={status.pending}
          />
        </Stack>
      ) : null}
    </Sheet>
  );
}
