import type { ClientApproval, ClientApprovalList } from "@ampm/core";

import { jsonResponse } from "../../test/api";
import { OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";

/* Test fixtures for what a wedding's family is asked: invented people and places. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000a${last.padStart(4, "0")}`;

/** The reader of the client tests (`ME_SUBSCRIBER`), and the other one who approves for the wedding. */
export const YOU = { id: "018f0000-0000-7000-8000-0000000000c1", name: "Ananya Sharma" };
export const KABIR = { id: id("c2"), name: "Kabir Malhotra" };

/** The hotel's proposal, for either of the two to answer by 29 December. */
export const APPROVAL: ClientApproval = {
  id: id("1"),
  recordType: "hotel_proposal",
  recordId: id("91"),
  title: "Raj Niwas Palace",
  hotel: { id: id("71"), place: "Udaipur" },
  pictureUrl: null,
  amount: null,
  opens: { entityType: "hotel_enquiry", entityId: id("81") },
  versionNumber: 3,
  status: "submitted",
  requestedBy: { id: id("d1"), name: "Ishaan Sethi" },
  requestedAt: "2026-12-20T06:30:00.000Z",
  answerBy: "2026-12-29",
  requiredDecisions: 1,
  decidedAt: null,
  replacedBy: null,
  wedding: { id: OWN_WEDDING.id, name: OWN_WEDDING.name },
  answers: [],
  approvers: [YOU, KABIR],
  canDecide: true,
};

type Answer = ClientApproval["answers"][number];

/** An answer on 21 December, in the app, unless a test says otherwise. */
export const answered = (over: Partial<Answer> = {}): Answer => ({
  id: id("e1"),
  approver: KABIR,
  decision: "approved",
  comment: null,
  decidedAt: "2026-12-21T06:30:00.000Z",
  recordedByAmpm: false,
  ...over,
});

/** Both must say yes, and Kabir has. */
export const SECOND_YES: ClientApproval = {
  ...APPROVAL,
  requiredDecisions: 2,
  answers: [answered()],
};

/** Another one that waits, on a later day. */
export const LATER: ClientApproval = {
  ...APPROVAL,
  id: id("2"),
  recordId: id("92"),
  title: "Bagh Mahal Retreat",
  opens: { entityType: "hotel_enquiry", entityId: id("82") },
  versionNumber: 1,
  answerBy: "2027-01-04",
};

/** One that Kabir settled with a yes. */
export const DECIDED: ClientApproval = {
  ...APPROVAL,
  id: id("3"),
  recordId: id("93"),
  title: "Gulmohar House",
  opens: { entityType: "hotel_enquiry", entityId: id("83") },
  versionNumber: 2,
  status: "approved",
  answers: [answered()],
  decidedAt: "2026-12-21T06:30:00.000Z",
  canDecide: false,
};

const list = (items: readonly ClientApproval[]): Response =>
  jsonResponse({ data: { items: [...items], nextCursor: null } satisfies ClientApprovalList });

/**
 * The API with a family's approvals in it: the lists by what they ask for, the counts, and `rest` for
 * everything else.
 */
export function approvalsApi(
  approvals: readonly ClientApproval[],
  rest: typeof fetch,
): typeof fetch {
  const waiting = approvals.filter(({ status }) => status === "submitted");
  const settled = approvals.filter(({ status }) => status !== "submitted");
  const count = (status: string) => settled.filter((one) => one.status === status).length;
  const counts = {
    waiting: waiting.length,
    approved: count("approved"),
    changesAsked: count("revision_requested"),
    declined: count("rejected"),
  };
  return async (input, init) => {
    const { pathname, searchParams } = new URL(
      input instanceof Request ? input.url : input.toString(),
    );
    if (pathname === "/approvals/counts") return jsonResponse({ data: counts });
    if (pathname !== "/approvals") return rest(input, init);
    const state = searchParams.get("state");
    const recordId = searchParams.get("recordId");
    const asked = state === "waiting" ? waiting : state === "settled" ? settled : approvals;
    return list(asked.filter((one) => recordId === null || one.recordId === recordId));
  };
}
