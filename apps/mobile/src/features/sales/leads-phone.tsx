import { useState } from "react";

import type { LeadStatus, LeadView } from "@ampm/core";
import { Stack, Text, type PageLink } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { LeadPhoneCard } from "./lead-phone-card";
import { LeadPhoneRow } from "./lead-phone-row";
import { leadsByStage, leadToStartWith } from "./lead-signals";
import type { StageCount } from "./lead-stage";
import { LeadsStageChips } from "./leads-stage-chips";
import { PIPELINE_STATUSES, statusLabel } from "./sales.format";

/** How many of the next stage's leads show under the open one's. */
const NEXT_SHOWN = 2;

export interface LeadsPhoneProps {
  /** The loaded leads, newest first. */
  readonly leads: readonly LeadView[];
  readonly linkTo: (leadId: string) => PageLink;
}

/** Who comes after the open stage: a couple of them, to read and not to act on. */
function NextStage({
  status,
  leads,
  now,
  linkTo,
}: LeadsPhoneProps & { readonly status: LeadStatus; readonly now: number }) {
  return (
    <Stack gap={2.5}>
      <Text variant="label" accessibilityRole="header">
        {`Next stage, ${statusLabel(status).toLowerCase()}`}
      </Text>
      <RowList>
        {leads.slice(0, NEXT_SHOWN).map((lead) => (
          <LeadPhoneRow key={lead.id} lead={lead} now={now} link={linkTo(lead.id)} ends="stage" />
        ))}
      </RowList>
    </Stack>
  );
}

/**
 * The leads on a phone in the team's old look, a stage at a time: chips pick the stage, the lead to start with stands on
 * ivory with Call and WhatsApp, the others follow as rows, and the first of the next stage close the page. It opens on
 * the stage of the lead to start with.
 *
 *   <LeadsPhone leads={page.items} linkTo={linkTo} />
 */
export function LeadsPhone({ leads, linkTo }: LeadsPhoneProps) {
  const [picked, setPicked] = useState<LeadStatus | null>(null);
  const now = Date.now();
  const start = leadToStartWith(leads, now);
  const byStage = leadsByStage(leads);
  const stages: StageCount[] = PIPELINE_STATUSES.map((status) => ({
    status,
    count: byStage.get(status)?.length ?? 0,
  })).filter(({ count }) => count > 0);
  const isThere = (status: LeadStatus | null | undefined): status is LeadStatus =>
    stages.some((stage) => stage.status === status);
  const open = [picked, start?.status, stages[0]?.status].find(isThere);
  const next = stages[stages.findIndex(({ status }) => status === open) + 1]?.status;
  const shown = byStage.get(open ?? "new") ?? [];
  const first = shown.find(({ id }) => id === start?.id);
  const others = shown.filter((lead) => lead !== first);
  return (
    <Stack gap={4.5} testID="leads-phone">
      <LeadsStageChips stages={stages} selected={open} onSelect={setPicked} />
      {first ? <LeadPhoneCard lead={first} now={now} link={linkTo(first.id)} /> : null}
      {others.length > 0 ? (
        <RowList>
          {others.map((lead) => (
            <LeadPhoneRow key={lead.id} lead={lead} now={now} link={linkTo(lead.id)} ends="call" />
          ))}
        </RowList>
      ) : null}
      {next ? (
        <NextStage status={next} leads={byStage.get(next) ?? []} now={now} linkTo={linkTo} />
      ) : null}
    </Stack>
  );
}
