import type {
  ClientRequest,
  ClientRequestDetail,
  ClientRequestMessage,
  MeResponse,
} from "@ampm/core";

import type { FetchFn } from "../../test/api";
import { KABIR, YOU } from "../approvals/approvals.fixtures";
import {
  onWedding,
  OWN_WEDDING,
  OWN_WEDDING_DETAIL,
  SANGEET,
} from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_SUBSCRIBER, portalApi, type Handler } from "../portal/portal.fixtures";

/* Test fixtures for what a family asks of AMPM: invented people and words. "Today" is 22 December 2026. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000f${last.padStart(4, "0")}`;

export const RITU = { id: id("d1"), name: "Ritu Kapoor" };

/** The reader's own, sent today and seen by nobody yet. */
export const REQUEST: ClientRequestDetail = {
  id: id("1"),
  number: 31,
  requestType: "change_request",
  status: "submitted",
  outcome: null,
  title: "Two more songs for the family",
  topic: null,
  function: { id: SANGEET.id, name: "Sangeet", typeKey: "sangeet" },
  wedding: { id: OWN_WEDDING.id, name: OWN_WEDDING.name },
  askedBy: YOU,
  askedAt: "2026-12-22T04:30:00.000Z",
  isWrittenByAmpm: false,
  isFromChat: false,
  takenBy: null,
  statusSince: "2026-12-22T04:30:00.000Z",
  description: "Can the cousins have two more songs after the family dances?",
  canReply: true,
  canWithdraw: true,
};

/** The other one's, which Ritu asked something about. */
export const NEEDS_REPLY: ClientRequestDetail = {
  ...REQUEST,
  id: id("2"),
  number: 29,
  requestType: "question",
  status: "clarification_requested",
  title: "Parking for sixty cars",
  topic: "hotel",
  function: null,
  askedBy: KABIR,
  askedAt: "2026-12-18T04:30:00.000Z",
  takenBy: RITU,
  statusSince: "2026-12-21T04:30:00.000Z",
  description: "Is there parking for sixty cars at the hotel?",
  canWithdraw: false,
};

/** Asked, answered and closed. */
export const CLOSED: ClientRequestDetail = {
  ...REQUEST,
  id: id("3"),
  number: 12,
  requestType: "support",
  status: "closed",
  outcome: "answered",
  title: "A copy of the first invoice",
  topic: "money",
  function: null,
  askedAt: "2026-12-02T04:30:00.000Z",
  takenBy: RITU,
  statusSince: "2026-12-05T04:30:00.000Z",
  description: "Could you send a copy of the first invoice?",
  canReply: false,
  canWithdraw: false,
};

export const LINES: readonly ClientRequestMessage[] = [
  {
    id: id("a1"),
    body: "How many of them come by coach?",
    author: { ...RITU, side: "ampm" },
    createdAt: "2026-12-21T05:30:00.000Z",
  },
  {
    id: id("a2"),
    body: "None, they all drive.",
    author: { ...YOU, side: "client" },
    createdAt: "2026-12-22T05:30:00.000Z",
  },
];

const isOpen = ({ status }: ClientRequest) =>
  ["submitted", "under_review", "clarification_requested", "accepted"].includes(status);
const page = (items: readonly unknown[]) => () =>
  jsonResponse({ data: { items, nextCursor: null } });

export interface AskedFixture {
  readonly requests?: readonly ClientRequestDetail[];
  readonly lines?: readonly ClientRequestMessage[];
  readonly me?: MeResponse;
  readonly extra?: Readonly<Record<string, Handler>>;
}

/** A family on one wedding, with what it has asked, as the API answers it. */
export function requestsApi({
  requests = [],
  lines = [],
  me = onWedding(ME_SUBSCRIBER),
  extra = {},
}: AskedFixture = {}): FetchFn {
  const rest = portalApi(me, {
    "GET /projects/weddings": () => jsonResponse({ data: { items: [OWN_WEDDING] } }),
    [`GET /projects/weddings/${OWN_WEDDING.id}`]: () => jsonResponse({ data: OWN_WEDDING_DETAIL }),
    [`GET /projects/weddings/${OWN_WEDDING.id}/functions`]: () =>
      jsonResponse({ data: { items: [SANGEET] } }),
    "GET /client-requests/counts": () =>
      jsonResponse({
        data: {
          open: requests.filter(isOpen).length,
          needReply: requests.filter(({ status }) => status === "clarification_requested").length,
        },
      }),
    ...Object.fromEntries(
      requests.flatMap((request) => [
        [`GET /client-requests/${request.id}`, () => jsonResponse({ data: request })],
        [`GET /client-requests/${request.id}/messages`, page(lines)],
      ]),
    ),
    ...extra,
  });
  return async (input, init) => {
    const url = new URL(String(input));
    const isList = url.pathname.endsWith("/client-requests") && (init?.method ?? "GET") === "GET";
    if (!isList) return rest(input, init);
    const isWanted = url.searchParams.get("state") !== "settled";
    return page(requests.filter((request) => isOpen(request) === isWanted))();
  };
}
