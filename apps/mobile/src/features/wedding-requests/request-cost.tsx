import { useState } from "react";

import type { StaffClientRequestDetail } from "@ampm/core";
import { Button, InternalPanel, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { weddingBudgetLineHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { costDetail, costWords, isPromised } from "./request-cost-form";
import { RequestCostSheet } from "./request-cost-sheet";

export interface RequestCostProps {
  readonly request: StaffClientRequestDetail;
  /** Beside the list, where the panel is too narrow for a label and its fact on one line. */
  readonly isStacked?: boolean | undefined;
}

/** Say it or change it while AMPM has to answer; once it is a yes, the way to the line the family is asked about. */
function CostButton({ request }: Pick<RequestCostProps, "request">) {
  const link = usePageLink();
  const [open, setOpen] = useState(false);
  const { cost, can, wedding } = request;
  if (cost && isPromised(request)) {
    const line = link(weddingBudgetLineHref(wedding.id, cost.line.id));
    return (
      <Button variant="secondary" size="sm" {...line} testID="request-cost-open-line">
        {`Open ${cost.line.title}`}
      </Button>
    );
  }
  if (!can.canCost) return null;
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onPress={() => setOpen(true)}
        accessibilityLabel={cost ? "Change what it costs" : "Say what it costs"}
        testID="request-cost"
      >
        {cost ? "Change the cost" : "Say what it costs"}
      </Button>
      <RequestCostSheet request={request} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Before anybody has said: when to say it, and who agrees to a large one. */
const NOT_SAID =
  "Say it before you say yes, if it changes the budget. A change that costs a lot goes to a Super Admin first.";

/**
 * What a yes to a change would mean for the family's budget (TW-42, D-327), under the lock: only the team reads it.
 * Nothing for a reader without their budget, nor for a request that costs nothing and can't be given a cost any more.
 *
 *   <RequestCost request={request} />
 */
export function RequestCost({ request, isStacked }: RequestCostProps) {
  const { cost, can, status } = request;
  if (cost === null && !can.canCost) return null;
  const isAsked = status === "accepted" || status === "implemented";
  const detail = cost ? costDetail(request) : NOT_SAID;
  return (
    <InternalPanel testID="request-cost-said">
      <Stack gap={3.5} className="pt-1">
        <Text variant="heading" accessibilityRole="header" aria-level={3}>
          {isAsked ? "What it costs" : "If we say yes"}
        </Text>
        <FactRows
          items={[{ key: "cost", label: "Costs", value: costWords(cost) ?? "Nobody has said" }]}
          isNarrow
          isStacked={isStacked}
        />
        {detail ? <Text className="text-sm">{detail}</Text> : null}
        <CostButton request={request} />
      </Stack>
    </InternalPanel>
  );
}
