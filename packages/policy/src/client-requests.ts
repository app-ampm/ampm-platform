import type { RequestType } from "@ampm/core";

import { decide, type PolicyPrincipal } from "./engine";
import { canTransition } from "./transitions";

/** What a member of staff does with a family's request; where it stands is moved with `canMoveRequest`. */
export type RequestAction = "create" | "read" | "update" | "approve";

/** What decides which of the team reach a request: its wedding, and whether it is about a hotel. */
export interface RequestFacts {
  readonly projectId: string;
  readonly isAboutHotel: boolean;
}

/** A request as its moves are decided: its kind, who asked, and who at AMPM has it. */
export interface RequestPeople extends RequestFacts {
  readonly kind: RequestType;
  readonly requesterId: string;
  readonly assigneeId: string | null;
}

/** How far a member of staff reaches among the families' requests (permission-matrix §5.9), for one action. */
export interface RequestReach {
  /** Every request there is. */
  readonly all: boolean;
  /** Those about a hotel, whichever wedding asked. */
  readonly aboutHotels: boolean;
  /** Every request of the weddings they are on. */
  readonly onTheirWeddings: boolean;
}

const NOWHERE: RequestReach = { all: false, aboutHotels: false, onTheirWeddings: false };

/** Stands for a wedding they are on, to ask what being on one gives. */
const THEIR_WEDDING = "a-wedding-they-are-on";

/**
 * How far this person reaches among the requests for an action, every role they hold taken together: what the
 * API narrows its reads by, and what `canRequest` decides one request with.
 *
 * @example
 * requestReach({ type: "staff", userId, roles: ["HT"] }, "read");
 * // { all: false, aboutHotels: true, onTheirWeddings: false }
 */
export function requestReach(principal: PolicyPrincipal, action: RequestAction): RequestReach {
  if (principal.type !== "staff") return NOWHERE;
  const key = `creative.client_requests.${action}`;
  const member = { ...principal, projectIds: [THEIR_WEDDING] };
  const all = decide(principal, key).allowed;
  return {
    all,
    aboutHotels: all || decide(principal, key, { subjects: ["hotel"] }).allowed,
    onTheirWeddings: all || decide(member, key, { projectId: THEIR_WEDDING }).allowed,
  };
}

/**
 * Whether this member of staff may do this with this request.
 *
 * @example
 * canRequest(principal, "update", { projectId, isAboutHotel: request.topic === "hotel" });
 */
export function canRequest(
  principal: PolicyPrincipal,
  action: RequestAction,
  { projectId, isAboutHotel }: RequestFacts,
): boolean {
  const reach = requestReach(principal, action);
  if (reach.all || (reach.aboutHotels && isAboutHotel)) return true;
  return reach.onTheirWeddings && principal.projectIds?.includes(projectId) === true;
}

/**
 * Whether this member of staff looks after this request: whoever has it, the Project Manager of its wedding and
 * a Super Admin (D-321). They give it to somebody else, put right what it is called and about, and write to the
 * family about it.
 *
 * @example
 * looksAfterRequest(principal, { ...request, assigneeId: principal.userId }); // true while they reach it
 */
export function looksAfterRequest(principal: PolicyPrincipal, request: RequestPeople): boolean {
  if (canRequest(principal, "approve", request)) return true;
  const hasIt = principal.type === "staff" && request.assigneeId === principal.userId;
  return hasIt && canRequest(principal, "update", request);
}

/**
 * Whether this person may move a request from one status to another (permission-matrix §7): whoever has it, the
 * Project Manager of its wedding and a Super Admin for the team; and of its family, either of them by writing
 * back, and whoever asked to take it back. One of the team who no longer reaches it moves nothing.
 *
 * @example
 * canMoveRequest(principal, request, "under_review", "answered"); // true for whoever has a question
 */
export function canMoveRequest(
  principal: PolicyPrincipal,
  request: RequestPeople,
  from: string,
  to: string,
): boolean {
  if (principal.type === "staff" && !canRequest(principal, "read", request)) return false;
  const context = {
    projectId: request.projectId,
    kind: request.kind,
    requesterId: request.requesterId,
    assigneeId: request.assigneeId ?? undefined,
  };
  return canTransition(principal, "client_request", from, to, context) !== null;
}
