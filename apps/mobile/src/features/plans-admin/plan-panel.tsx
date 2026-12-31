import { useState } from "react";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { NotePanel } from "@/components/note-panel";
import { Panel } from "@/components/panel";
import { StatusMark } from "@/components/status-mark";
import { planPublishGaps, planTypeLabel, type PlanAdminView } from "@ampm/core";
import { Button, Callout, ConfirmSheet, Row } from "@ampm/ui";

import {
  newPriceText,
  planClientsText,
  planHoldersText,
  planModulesText,
  planPriceText,
  planRenewText,
  planStatusChip,
  planTermText,
} from "./plan-admin.format";
import { usePlanStatus } from "./use-plan-status";

function factsOf(plan: PlanAdminView): readonly FactRow[] {
  return [
    { key: "price", label: "Price", value: planPriceText(plan) },
    { key: "term", label: "How long", value: planTermText(plan) },
    {
      key: "renews",
      label: "Renews by itself",
      value: plan.billingType === "recurring" ? "Yes" : "No",
      detail: planRenewText(plan),
    },
    {
      key: "trial",
      label: "Free days first",
      value: plan.trialDays === null ? "None" : `${plan.trialDays} days`,
    },
    { key: "modules", label: "What it opens", value: planModulesText(plan.modules) },
    {
      key: "terms",
      label: "Terms",
      value: plan.termsVersion,
      detail: "The version they say yes to",
    },
    { key: "clients", label: "Clients on it", value: planClientsText(plan.runningSubscriptions) },
    {
      key: "kind",
      label: "Kind of plan",
      value: planTypeLabel(plan.planType),
      detail: plan.isDemo ? "For a demo only. Nobody is charged." : undefined,
    },
  ];
}

/** What the plan lacks before it can go on sale, for whoever can put it there. */
function PublishGaps({ gaps }: { readonly gaps: readonly string[] }) {
  if (gaps.length === 0) return null;
  return (
    <Callout kind="info" title="Before it can go on sale">
      {`${gaps.join(". ")}.`}
    </Callout>
  );
}

interface ActionsProps {
  readonly plan: PlanAdminView;
  readonly onEdit: () => void;
  readonly onRetire: () => void;
  readonly onPublish: () => void;
  readonly pending: boolean;
}

function PlanActions({ plan, onEdit, onRetire, onPublish, pending }: ActionsProps) {
  const isOnSale = plan.status === "active";
  return (
    <Row gap={2.5} wrap className="pt-3">
      {isOnSale ? null : (
        <Button
          variant="secondary"
          size="sm"
          onPress={onPublish}
          loading={pending}
          disabled={planPublishGaps(plan).length > 0}
          testID="plan-publish"
        >
          {plan.status === "retired" ? "Put it back on sale" : "Put it on sale"}
        </Button>
      )}
      <Button
        variant="secondary"
        size="sm"
        accessibilityLabel={`Change ${plan.name}`}
        onPress={onEdit}
        testID="plan-edit"
      >
        Change it
      </Button>
      {isOnSale ? (
        <Button variant="secondary" size="sm" onPress={onRetire} testID="plan-retire">
          Stop selling it
        </Button>
      ) : null}
    </Row>
  );
}

export interface PlanPanelProps {
  readonly plan: PlanAdminView;
  /** Present only for a Super Admin: opens the form. Putting on sale and stopping come with it. */
  readonly onEdit?: ((plan: PlanAdminView) => void) | undefined;
}

/**
 * The plan that stands open beside the list (APlansAdm, TW-92): what it costs, how long it runs, what it opens and how
 * many clients are on it. A Super Admin changes it, puts it on sale once nothing is missing, or stops selling it after a
 * second press; Sales and Finance read it. The server is the gate either way.
 *
 *   <PlanPanel plan={plan} onEdit={canWrite ? edit : undefined} />
 */
export function PlanPanel({ plan, onEdit }: PlanPanelProps) {
  const [isAsking, setAsking] = useState(false);
  const status = usePlanStatus(plan, () => setAsking(false));
  const gaps = plan.status === "active" ? [] : planPublishGaps(plan);
  return (
    <>
      <Panel
        title={plan.name}
        trailing={<StatusMark {...planStatusChip(plan.status)} />}
        testID={`plan-${plan.planKey}`}
      >
        {onEdit ? <PublishGaps gaps={gaps} /> : null}
        <FactRows isNarrow items={factsOf(plan)} />
        {onEdit ? (
          <PlanActions
            plan={plan}
            onEdit={() => onEdit(plan)}
            onRetire={() => setAsking(true)}
            onPublish={() => status.run("publish")}
            pending={status.pending}
          />
        ) : null}
      </Panel>
      {onEdit && plan.runningSubscriptions > 0 ? (
        <NotePanel
          icon="alert-circle"
          title="A new price is for new buyers"
          text={newPriceText(plan.runningSubscriptions)}
        />
      ) : null}
      <ConfirmSheet
        open={isAsking}
        onClose={() => setAsking(false)}
        title={`Stop selling ${plan.name}?`}
        description={`Nobody new can buy it, from now on. ${planHoldersText(plan.runningSubscriptions)} You can put it back on sale later.`}
        confirmLabel="Stop selling it"
        destructive
        loading={status.pending}
        onConfirm={() => status.run("retire")}
        testID="plan-retire-confirm"
      />
    </>
  );
}
