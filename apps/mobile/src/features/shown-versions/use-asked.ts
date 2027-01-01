import type { ClientApproval, ShownStanding } from "@ampm/core";

import { othersTurn } from "@/features/approvals/approvals.format";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";

import { isNewest } from "./shown-version.format";

/** Something the family was shown, with what it is asked about it. */
export interface ShownRecord {
  readonly standing: ShownStanding;
  readonly versions: readonly { readonly id: string }[];
  readonly approval: ClientApproval | null;
}

export interface Asked {
  readonly approval: ClientApproval;
  /** Whether the answer is the reader's own to give; somebody else's reads whose it is. */
  readonly isYours: boolean;
}

/**
 * What is asked of the reader about the version on the page; null for one before the newest, once it is answered, and
 * while the wedding stands still.
 *
 *   const asked = useAsked(projectId, design, version);
 */
export function useAsked(
  projectId: string,
  record: ShownRecord,
  version: { readonly id: string },
): Asked | null {
  const stop = useWeddingStops()(projectId);
  const readerId = useReaderId();
  const { standing, approval } = record;
  if (stop || !approval || standing !== "waiting" || !isNewest(record, version)) return null;
  return { approval, isYours: othersTurn(approval, readerId) === null };
}
