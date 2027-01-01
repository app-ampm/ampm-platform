import { useClientApprovals } from "@ampm/api-client";
import type { ApprovalRecordType, ClientApproval } from "@ampm/core";

export interface RecordOfWedding {
  readonly recordType: ApprovalRecordType;
  readonly recordId: string;
  /** The wedding it is on: null for none, undefined until its own record says. */
  readonly projectId: string | null | undefined;
}

/**
 * What the family was asked about one record: null for one on no wedding, or that was never asked about;
 * undefined until that is known. When it can't be read it is null, and the page offers the answers as if
 * nobody else had one: the server decides either way.
 *
 *   const approval = useRecordApproval({ recordType: "hotel_proposal", recordId: proposal.id, projectId });
 */
export function useRecordApproval({
  recordType,
  recordId,
  projectId,
}: RecordOfWedding): ClientApproval | null | undefined {
  const isAsked = typeof projectId === "string";
  const approvals = useClientApprovals({ recordType, recordId }, { enabled: isAsked });
  const isFirstRead = approvals.isPending && !approvals.hasFailed;
  if (projectId === undefined || (isAsked && isFirstRead)) return undefined;
  return approvals.items[0] ?? null;
}
