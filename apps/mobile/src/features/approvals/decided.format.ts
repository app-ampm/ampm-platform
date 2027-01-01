import { formatNearDay, type ApprovalDecision, type ClientApproval } from "@ampm/core";
import type { StatusChipProps } from "@ampm/ui";

import { answeredBy, recordedFor } from "./approvals.format";

/* How an answer reads once it is given: in the list of what is decided, and beside each version. */

export type AnswerChip = Pick<StatusChipProps, "label" | "tone" | "icon">;

/**
 * What became of an approval, on a chip: who said yes or no, or that changes were asked for.
 *
 * @example
 * decidedChip(approval, me); // { label: "Kabir said yes", tone: "success" }
 */
export function decidedChip(approval: ClientApproval, readerId: string): AnswerChip {
  switch (approval.status) {
    case "approved":
      return { label: `${answeredBy(approval, readerId)} said yes`, tone: "success" };
    case "rejected":
      return { label: `${answeredBy(approval, readerId)} said no`, tone: "neutral", icon: "x" };
    case "revision_requested":
      return { label: "Changes asked", tone: "warning" };
    case "superseded":
      return { label: "Replaced", tone: "neutral" };
    case "draft":
    case "submitted":
      return { label: "Waiting", tone: "warning" };
  }
}

/** The day it was settled, and whatever the chip has no room for. */
export function decidedLine(approval: ClientApproval, readerId: string, now: Date): string {
  if (approval.status === "superseded") return "A newer version took its place.";
  const { decidedAt, status, versionNumber } = approval;
  const on = decidedAt ? formatNearDay(decidedAt, now) : "";
  const recorded = recordedFor(approval, readerId);
  const byHand = recorded ? ` AMPM wrote it down for ${recorded}.` : "";
  if (status !== "revision_requested") return byHand ? `${on}.${byHand}` : on;
  const asked = `${answeredBy(approval, readerId)} asked for changes on ${on}.`;
  return `${asked} Version ${versionNumber + 1} is coming.${byHand}`;
}

const DID: Readonly<Record<ApprovalDecision, string>> = {
  approved: "said yes",
  rejected: "said no",
  revision_requested: "asked for changes",
};

/**
 * What the family did with one version, for its place on the timeline; null while nobody answered it.
 *
 * @example
 * versionStory(approval, me, now); // "Kabir asked for changes on 2 November"
 */
export function versionStory(approval: ClientApproval, readerId: string, now: Date): string | null {
  const last = approval.answers.at(-1);
  if (!last) return null;
  const did = `${answeredBy(approval, readerId)} ${DID[last.decision]}`;
  return `${did} on ${formatNearDay(last.decidedAt, now)}`;
}

/** The words an answer came with: why not, or what should change. */
export const decidedWords = ({ answers }: ClientApproval): string | null =>
  answers.at(-1)?.comment ?? null;
