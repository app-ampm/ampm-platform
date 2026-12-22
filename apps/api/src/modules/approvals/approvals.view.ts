import type { ClientApproval, StaffApproval } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import type { WeddingApprover } from "../../policy/wedding-approvers.js";
import type { ApprovalRow } from "./approvals.repository.js";

/** What the family and the team both read of an approval: CLIENT fields, and none other. */
const shared = (row: ApprovalRow, title: string) => ({
  id: row.id,
  recordType: row.recordType,
  recordId: row.recordId,
  title,
  versionNumber: row.versionNumber,
  status: row.status,
  requestedAt: row.requestedAt.toISOString(),
  answerBy: isoDay(row.answerBy),
  requiredDecisions: row.requiredDecisions,
  decidedAt: row.decidedAt?.toISOString() ?? null,
  replacedBy: row.supersededByApprovalId,
});

const answer = ({
  id,
  approver,
  decision,
  comment,
  decidedAt,
  recordedBy,
}: ApprovalRow["decisions"][number]) => ({
  id,
  approver,
  decision,
  comment,
  decidedAt: decidedAt.toISOString(),
  recordedByAmpm: recordedBy !== null,
});

/** One approval for the wedding's own family (CP-35): that AMPM wrote an answer down, never who did. */
export function toClientApproval(
  row: ApprovalRow,
  title: string,
  canDecide: boolean,
): ClientApproval {
  const { id, name } = row.project;
  return {
    ...shared(row, title),
    wedding: { id, name },
    answers: row.decisions.map(answer),
    canDecide,
  };
}

/** One approval for the team (TW-43). */
export function toStaffApproval(
  row: ApprovalRow,
  title: string,
  approvers: readonly WeddingApprover[],
): StaffApproval {
  const { id, name, code } = row.project;
  const answered = new Set(row.decisions.map(({ approver }) => approver.id));
  return {
    ...shared(row, title),
    wedding: { id, name, code },
    requestedBy: row.requestedBy,
    remindedAt: row.remindedAt?.toISOString() ?? null,
    answers: row.decisions.map((given) => ({
      ...answer(given),
      recordedBy: given.recordedBy,
      evidenceDocumentId: given.evidenceDocumentId,
    })),
    approvers: approvers
      .filter(({ projectId }) => projectId === row.projectId)
      .map(({ userId, name: called }) => ({
        id: userId,
        name: called,
        hasAnswered: answered.has(userId),
      })),
  };
}
