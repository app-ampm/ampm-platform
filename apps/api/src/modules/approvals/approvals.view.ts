import type { ClientApproval, StaffApproval } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import type { WeddingApprover } from "../../policy/wedding-approvers.js";
import type { ApprovalRecord } from "./approval-registry.js";
import type { ApprovalRow } from "./approvals.repository.js";

/** What the family and the team both read of an approval: CLIENT fields, and none other. */
const shared = (row: ApprovalRow, { title, hotel, pictureUrl, amount, opens }: ApprovalRecord) => ({
  id: row.id,
  recordType: row.recordType,
  recordId: row.recordId,
  title,
  hotel,
  pictureUrl,
  amount,
  opens,
  versionNumber: row.versionNumber,
  status: row.status,
  requestedBy: row.requestedBy,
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

/** Those who may answer for this approval's wedding. */
const approversOf = (row: ApprovalRow, approvers: readonly WeddingApprover[]) =>
  approvers
    .filter(({ projectId }) => projectId === row.projectId)
    .map(({ userId: id, name }) => ({ id, name }));

/** One approval for the wedding's own family (CP-35): that AMPM wrote an answer down, never who did. */
export function toClientApproval(
  row: ApprovalRow,
  record: ApprovalRecord,
  approvers: readonly WeddingApprover[],
  canDecide: boolean,
): ClientApproval {
  const { id, name } = row.project;
  return {
    ...shared(row, record),
    wedding: { id, name },
    answers: row.decisions.map(answer),
    approvers: approversOf(row, approvers),
    canDecide,
  };
}

/** One approval for the team (TW-43). */
export function toStaffApproval(
  row: ApprovalRow,
  record: ApprovalRecord,
  approvers: readonly WeddingApprover[],
): StaffApproval {
  const { id, name, code } = row.project;
  const answered = new Set(row.decisions.map(({ approver }) => approver.id));
  return {
    ...shared(row, record),
    wedding: { id, name, code },
    remindedAt: row.remindedAt?.toISOString() ?? null,
    answers: row.decisions.map((given) => ({
      ...answer(given),
      recordedBy: given.recordedBy,
      evidenceDocumentId: given.evidenceDocumentId,
    })),
    approvers: approversOf(row, approvers).map((person) => ({
      ...person,
      hasAnswered: answered.has(person.id),
    })),
  };
}
