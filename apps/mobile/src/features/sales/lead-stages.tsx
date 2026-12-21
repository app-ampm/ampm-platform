import type { LeadView } from "@ampm/core";
import { Row, Stack, Stepper, Text, useLayoutAt } from "@ampm/ui";

import { LeadAdvanceButton } from "./lead-advance-button";
import { boardStatuses, statusLabel } from "./sales.format";

const STAGES = boardStatuses(false);
const STEPS = STAGES.map((status) => ({ key: status, label: statusLabel(status) }));

/**
 * How far a lead has come (Admin-Lead): the stages with the ones behind it ticked and its own in gold,
 * and the button that moves it one on. A tablet shows bars, and a phone bars under the stage's name. A closed lead has left
 * the stages, so it shows none.
 *
 *   <LeadStages lead={lead} />
 */
export function LeadStages({ lead }: { readonly lead: LeadView }) {
  const isDesk = useLayoutAt("lg");
  const isWide = useLayoutAt("md");
  if (lead.status === "closed") return null;
  const index = STAGES.indexOf(lead.status);
  const current = lead.status === "converted" ? STAGES.length : index;
  if (isDesk) {
    return (
      <Row gap={4} testID="lead-stages">
        <Stepper orientation="inline" steps={STEPS} current={current} className="min-w-0 flex-1" />
        <LeadAdvanceButton lead={lead} />
      </Row>
    );
  }
  return (
    <Stack gap={3} testID="lead-stages">
      <Stack gap={2}>
        {isWide ? null : <Text weight="extrabold">{statusLabel(lead.status)}</Text>}
        <Stepper orientation="bars" steps={STEPS} current={current} hasLabels={isWide} />
      </Stack>
      <LeadAdvanceButton lead={lead} />
    </Stack>
  );
}
