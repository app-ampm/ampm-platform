import type { LeadView } from "@ampm/core";
import { Columns, Stack } from "@ampm/ui";

import { LeadActivityCard } from "./lead-activity-card";
import { LeadBanner } from "./lead-banner";
import { LeadContactCard } from "./lead-contact-card";
import { LeadDemoCard } from "./lead-demo-card";
import { LeadManageCard } from "./lead-manage-card";
import { LeadQuestionnaireCard } from "./lead-questionnaire-card";
import { LeadStages } from "./lead-stages";

export interface LeadDetailBodyProps {
  readonly lead: LeadView;
  /** Opens the note sheet. */
  readonly onAddNote: () => void;
}

/**
 * A loaded lead (Admin-Lead): its stages, the one thing it needs now in gold, then what has happened and
 * what they told us beside their demo, the facts and who looks after them. One column below 1024.
 *
 *   <LeadDetailBody lead={lead} onAddNote={() => setLogging(true)} />
 */
export function LeadDetailBody({ lead, onAddNote }: LeadDetailBodyProps) {
  return (
    <Stack gap={5}>
      <LeadStages lead={lead} />
      <LeadBanner lead={lead} onAdd={onAddNote} />
      <Columns ratios={[2, 1]} gap={4.5} testID="lead-columns">
        <Stack gap={4.5}>
          <LeadActivityCard lead={lead} onAdd={onAddNote} />
          <LeadQuestionnaireCard lead={lead} />
        </Stack>
        <Stack gap={4.5} testID="lead-side">
          <LeadDemoCard lead={lead} />
          <LeadContactCard lead={lead} />
          <LeadManageCard lead={lead} />
        </Stack>
      </Columns>
    </Stack>
  );
}
