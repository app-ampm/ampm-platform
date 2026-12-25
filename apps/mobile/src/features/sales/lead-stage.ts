import { useRouter } from "expo-router";

import { leadStatus, type LeadStatus, type LeadView } from "@ampm/core";

import { PIPELINE_STATUSES } from "./sales.format";

/**
 * The stage the address asks for (`/leads?status=new`), which the team's new look keeps there so that a refresh, and Back from
 * a lead, keep it too; undefined for every stage, and for a word that is none.
 */
export function parseStage(status: string | undefined): LeadStatus | undefined {
  const parsed = leadStatus.safeParse(status);
  return parsed.success ? parsed.data : undefined;
}

/** Puts a stage in the address, or takes it out for every stage. */
export function useSetStage(): (stage: LeadStatus | undefined) => void {
  const router = useRouter();
  return (stage) => router.setParams({ status: stage });
}

export interface StageCount {
  readonly status: LeadStatus;
  readonly count: number;
}

/** How many of these leads are at each stage, every stage in its order. */
export function countStages(leads: readonly LeadView[]): readonly StageCount[] {
  return PIPELINE_STATUSES.map((status) => ({
    status,
    count: leads.filter((lead) => lead.status === status).length,
  }));
}
