import type { ClientRequestMove, ClientRequestRights } from "@ampm/core";
import { clientRequestMove } from "@ampm/core";
import {
  canMoveRequest,
  canRequest,
  hasTransition,
  looksAfterRequest,
  type PolicyPrincipal,
} from "@ampm/policy";

import { OPEN_REQUEST, peopleOf, type RequestRow } from "./client-requests.repository.js";

export const REQUEST_ENTITY = "client_request";
export const REQUEST_FINISHED = "This request is finished";

export const requestSubject = (id: string) =>
  ({ entityType: REQUEST_ENTITY, entityId: id }) as const;

/** What its family could still take back is not finished yet. */
export const isUnfinished = ({ status }: RequestRow): boolean =>
  hasTransition(REQUEST_ENTITY, status, "withdrawn");

/** Why no one makes this move, whoever they are; null when somebody does. */
export function noSuchMove(
  { status: from, requestType }: RequestRow,
  to: ClientRequestMove,
): string | null {
  if (from === to) return "This request already stands there";
  if (from === "submitted") return "Take this request first";
  if (hasTransition(REQUEST_ENTITY, from, to, { kind: requestType })) return null;
  if (from === "withdrawn" || from === "closed") return REQUEST_FINISHED;
  if (from !== "under_review") return "This request can’t move there";
  if (to === "answered") return "Say yes or no to a change, not only an answer";
  return to === "accepted" || to === "rejected"
    ? "Only a change is said yes or no to. Answer this one."
    : "Answer this request first";
}

/** Why nobody takes this request on, or not this person; null when they may. */
export function noTaking(caller: PolicyPrincipal, row: RequestRow): string | null {
  if (!isUnfinished(row)) return REQUEST_FINISHED;
  if (caller.type === "staff" && row.assignedUserId === caller.userId) {
    return "You have this request already";
  }
  if (row.assignee && !canRequest(caller, "approve", peopleOf(row))) {
    return `${row.assignee.name} has this request already`;
  }
  return null;
}

/**
 * What this member of staff may do with the request as it stands, by the same rules each change is decided by
 * again, so that their page offers nothing that would be refused.
 *
 * @example
 * toStaffDetail(row, rightsOver(toPolicyPrincipal(principal), row));
 */
export function rightsOver(caller: PolicyPrincipal, row: RequestRow): ClientRequestRights {
  const people = peopleOf(row);
  const looksAfter = looksAfterRequest(caller, people);
  const isTaken = row.status !== "submitted";
  return {
    canTake: canRequest(caller, "update", people) && noTaking(caller, row) === null,
    canGive: looksAfter && isUnfinished(row),
    canCorrect: looksAfter && OPEN_REQUEST.includes(row.status),
    canWrite: looksAfter && isTaken && isUnfinished(row),
    moves: clientRequestMove.options.filter(
      (to) => noSuchMove(row, to) === null && canMoveRequest(caller, people, row.status, to),
    ),
  };
}
