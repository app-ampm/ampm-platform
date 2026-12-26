import type { RetentionProposal } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import type { ProposalRow } from "./retention.repository.js";

/** One proposal, with whose it is and, where it was kept, until when and why. */
export function toProposal(row: ProposalRow, today: string): RetentionProposal {
  const goesOn = isoDay(row.goesOn);
  const { keptUntil, keptReason } = row;
  return {
    id: row.id,
    kind: row.kind,
    subject: row.project?.name ?? row.lead?.name ?? "",
    count: row.itemCount,
    goesOn,
    isLate: goesOn < today,
    kept:
      keptUntil === null
        ? null
        : { until: isoDay(keptUntil), reason: keptReason ?? "", by: row.decider?.name ?? null },
    isGoing: row.status === "approved",
  };
}
