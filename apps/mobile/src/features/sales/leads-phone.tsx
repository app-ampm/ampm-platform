import { useState } from "react";

import type { LeadStatus, LeadView } from "@ampm/core";
import { Stack, Text, type PageLink } from "@ampm/ui";

import { LeadPhoneCard } from "./lead-phone-card";
import { leadsByStage, leadToStartWith } from "./lead-signals";
import { LeadsStageTiles, type LeadStage } from "./leads-stage-tiles";
import { PIPELINE_STATUSES, statusLabel } from "./sales.format";

/** How many of the next stage's leads show under the open one's. */
const NEXT_SHOWN = 2;

export interface LeadsPhoneProps {
  /** The loaded leads, newest first. */
  readonly leads: readonly LeadView[];
  readonly linkTo: (leadId: string) => PageLink;
}

/** The stage's leads with the one to start with first. */
function startFirst(leads: readonly LeadView[], startId: string | undefined): readonly LeadView[] {
  return [...leads].sort((a, b) => Number(b.id === startId) - Number(a.id === startId));
}

/** Who comes after the open stage: a couple of them, to read and not to act on. */
function NextStage({
  status,
  leads,
  now,
  linkTo,
}: LeadsPhoneProps & { readonly status: LeadStatus; readonly now: number }) {
  return (
    <>
      <Text weight="bold" tone="muted" className="pt-1 text-sm">
        {`Next stage, ${statusLabel(status).toLowerCase()}`}
      </Text>
      {leads.slice(0, NEXT_SHOWN).map((lead) => (
        <LeadPhoneCard
          key={lead.id}
          lead={lead}
          now={now}
          isFirst={false}
          hasButtons={false}
          link={linkTo(lead.id)}
        />
      ))}
    </>
  );
}

/**
 * The leads on a phone (Team-Leads), a stage at a time: tiles pick the stage, its leads follow as cards
 * with Call and WhatsApp, and the first of the next stage close the page. It opens on the stage of the lead
 * to start with.
 *
 *   <LeadsPhone leads={page.items} linkTo={linkTo} />
 */
export function LeadsPhone({ leads, linkTo }: LeadsPhoneProps) {
  const [picked, setPicked] = useState<LeadStatus | null>(null);
  const now = Date.now();
  const start = leadToStartWith(leads, now);
  const byStage = leadsByStage(leads);
  const stages: LeadStage[] = PIPELINE_STATUSES.map((status) => ({
    status,
    count: byStage.get(status)?.length ?? 0,
  })).filter(({ count }) => count > 0);
  const isThere = (status: LeadStatus | null | undefined): status is LeadStatus =>
    stages.some((stage) => stage.status === status);
  const open = [picked, start?.status, stages[0]?.status].find(isThere);
  const next = stages[stages.findIndex(({ status }) => status === open) + 1]?.status;
  return (
    <Stack gap={3.5} testID="leads-phone">
      <LeadsStageTiles stages={stages} selected={open} onSelect={setPicked} />
      {startFirst(byStage.get(open ?? "new") ?? [], start?.id).map((lead, index) => (
        <LeadPhoneCard
          key={lead.id}
          lead={lead}
          now={now}
          isFirst={index === 0}
          link={linkTo(lead.id)}
        />
      ))}
      {next ? (
        <NextStage status={next} leads={byStage.get(next) ?? []} now={now} linkTo={linkTo} />
      ) : null}
    </Stack>
  );
}
