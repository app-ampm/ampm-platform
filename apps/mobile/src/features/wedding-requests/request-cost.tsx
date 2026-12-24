import { useState } from "react";

import type { StaffClientRequestDetail } from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { weddingBudgetLineHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { costDetail, costWords, isPromised } from "./request-cost-form";
import { RequestCostSheet } from "./request-cost-sheet";

export interface RequestCostProps {
  readonly request: StaffClientRequestDetail;
}

/** Say it or change it while AMPM has to answer; once it is a yes, the way to the line the family is asked about. */
function CostButton({ request }: RequestCostProps) {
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

/**
 * What a change would cost the family, under what is known of it (TW-42, D-327). Nothing for a reader without their
 * budget, nor for a request that costs nothing and can't be given a cost any more.
 *
 *   <RequestCost request={request} />
 */
export function RequestCost({ request }: RequestCostProps) {
  if (request.cost === null && !request.can.canCost) return null;
  const detail = costDetail(request);
  return (
    <Stack gap={2.5} testID="request-cost-said">
      <Stack gap={1}>
        <Text tone="muted" className="text-md">
          What it would cost
        </Text>
        <Text weight="bold">{costWords(request.cost) ?? "Nobody has said"}</Text>
        {detail ? (
          <Text tone="muted" className="text-md">
            {detail}
          </Text>
        ) : null}
      </Stack>
      <Row wrap>
        <CostButton request={request} />
      </Row>
    </Stack>
  );
}
