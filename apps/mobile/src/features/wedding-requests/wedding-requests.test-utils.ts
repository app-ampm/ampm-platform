import type {
  ClientRequestCost,
  ClientRequestMessage,
  ClientRequestNote,
  MeResponse,
  StaffClientRequest,
  StaffClientRequestCounts,
  StaffClientRequestDetail,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { onBothWeddings, ZOYA } from "../tasks/tasks.test-utils";
import {
  priyasMe,
  PRIYA_ID,
  WEDDING_ID,
  weddingsApi,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/* Test fixtures for what a wedding's family asks of AMPM, as the team reads it on 6 November 2026. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000c${last.padStart(4, "0")}`;

export const ANANYA = { id: id("c1"), name: "Ananya Sharma" };
export const KABIR = { id: id("c2"), name: "Kabir Malhotra" };
export const PRIYA = { id: PRIYA_ID, name: "Priya Manager" };
export { ZOYA };
export const SANGEET = { id: id("f1"), name: "Sangeet", typeKey: "sangeet" };

const NO_RIGHTS = {
  canTake: false,
  canGive: false,
  canCorrect: false,
  canWrite: false,
  canCost: false,
  moves: [],
};

/** A question of Ananya's that nobody has yet. */
export function requestFixture(
  overrides: Partial<StaffClientRequestDetail> = {},
): StaffClientRequestDetail {
  return {
    id: id("1"),
    number: 4,
    requestType: "question",
    status: "submitted",
    outcome: null,
    title: "Is there parking for sixty cars?",
    description: "Is there parking for sixty cars? Most of my uncles drive.",
    topic: "hotel",
    function: null,
    wedding: { id: WEDDING_ID, name: "Ananya & Kabir", code: "AMPM-2026-001" },
    askedBy: ANANYA,
    askedAt: "2026-11-05T06:30:00.000Z",
    isWrittenByAmpm: false,
    isFromChat: false,
    writtenBy: null,
    takenBy: null,
    statusSince: "2026-11-05T06:30:00.000Z",
    respondedBy: null,
    respondedAt: null,
    cost: null,
    can: { ...NO_RIGHTS, canTake: true, canGive: true, canCorrect: true },
    ...overrides,
  };
}

export const PARKING = requestFixture();
/** A change Priya looks after, and decides, since she runs the wedding. */
export const SONGS = requestFixture({
  id: id("2"),
  number: 2,
  requestType: "change_request",
  status: "under_review",
  title: "Two more songs for the cousins",
  description: "Two more songs for the cousins",
  topic: null,
  function: SANGEET,
  askedBy: KABIR,
  takenBy: PRIYA,
  can: {
    canTake: false,
    canGive: true,
    canCorrect: true,
    canWrite: true,
    canCost: true,
    moves: ["clarification_requested", "accepted", "rejected"],
  },
});
/** What that would add to the flowers: a large change of their line. */
export const COST: ClientRequestCost = {
  line: { id: id("e1"), title: "Flowers" },
  amount: { minor: 7_000_000, currency: "INR" },
  ofLine: 17.5,
  ofTotal: 4.2,
  isLarge: true,
  needsSuperAdmin: false,
};
/** The parking once Priya has it. */
export const PARKING_TAKEN = requestFixture({
  status: "under_review",
  takenBy: PRIYA,
  can: {
    canTake: false,
    canGive: true,
    canCorrect: true,
    canWrite: true,
    canCost: false,
    moves: ["clarification_requested", "answered"],
  },
});
/** One that is answered, which whoever has it closes. */
export const ANSWERED = requestFixture({
  id: id("3"),
  number: 3,
  status: "answered",
  outcome: "accepted",
  title: "Can we bring our own priest?",
  takenBy: PRIYA,
  respondedBy: PRIYA,
  respondedAt: "2026-11-05T09:30:00.000Z",
  can: { ...NO_RIGHTS, canWrite: true, moves: ["closed"] },
});

/** The same, as someone reads it who only reads. */
export const readOnly = (request: StaffClientRequestDetail): StaffClientRequestDetail => ({
  ...request,
  can: NO_RIGHTS,
});

export const LINE: ClientRequestMessage = {
  id: id("a1"),
  body: "How many of them come by coach?",
  author: { ...PRIYA, side: "ampm" },
  createdAt: "2026-11-05T09:30:00.000Z",
};
export const NOTE: ClientRequestNote = {
  id: id("b1"),
  body: "The west gate holds forty.",
  author: ZOYA,
  createdAt: "2026-11-05T10:30:00.000Z",
};

export const COUNTS: StaffClientRequestCounts = {
  new: 1,
  checking: 1,
  withFamily: 0,
  toDo: 0,
  settled: 1,
  yours: 1,
  forYou: 2,
};

export const ADMIN = "/client-requests-admin";
export const REQUESTS = `${ADMIN}/requests`;
export const pathOf = ({ id: requestId }: Pick<StaffClientRequest, "id">) =>
  `${REQUESTS}/${requestId}`;

const ofView = (view: string | null, requests: readonly StaffClientRequestDetail[]) =>
  requests.filter(({ status, takenBy }) => {
    const isSettled = ["answered", "implemented", "closed", "rejected"].includes(status);
    if (view === "settled") return isSettled;
    if (view === "yours") return !isSettled && takenBy?.id === PRIYA_ID;
    if (view === "with_family") return status === "clarification_requested";
    if (view === "to_do") return status === "accepted";
    return ["submitted", "under_review"].includes(status);
  });

interface QueueAnswers {
  readonly me?: MeResponse;
  readonly counts?: StaffClientRequestCounts;
  readonly lines?: readonly ClientRequestMessage[];
  readonly notes?: readonly ClientRequestNote[];
  readonly routes?: Readonly<Record<string, Route>>;
}

const page = (items: readonly unknown[]) => ok({ items, nextCursor: null });

/** One request's page: what was said, the team's notes and whom it can be given to. */
const routesOf = (
  request: StaffClientRequestDetail,
  lines: readonly ClientRequestMessage[],
  notes: readonly ClientRequestNote[],
): [string, Route][] => [
  [pathOf(request), () => ok(request)],
  [`${pathOf(request)}/messages`, () => page(lines)],
  [`${pathOf(request)}/notes`, () => page(notes)],
  [
    `${pathOf(request)}/people`,
    () =>
      ok({
        items: [
          { ...ZOYA, isOnTeam: true },
          { id: id("d9"), name: "Asha Admin", isOnTeam: false },
        ],
      }),
  ],
];

/** The API of the families' requests; each list has those of the view it asks for, and of the words. */
export function queueApi(
  requests: readonly StaffClientRequestDetail[],
  {
    me = onBothWeddings(priyasMe()),
    counts = COUNTS,
    lines = [],
    notes = [],
    routes = {},
  }: QueueAnswers = {},
): WeddingsApi {
  const api = weddingsApi(me, {
    [`${ADMIN}/counts`]: () => ok(counts),
    [`${ADMIN}/askers`]: () => ok({ items: [ANANYA, KABIR] }),
    ...Object.fromEntries(requests.flatMap((request) => routesOf(request, lines, notes))),
    ...routes,
  });
  const listed: { readonly query: URLSearchParams }[] = [];
  return {
    get sent() {
      return [
        ...api.sent,
        ...listed.map(({ query }) => ({ method: "GET", path: REQUESTS, query, body: undefined })),
      ];
    },
    fetch: (input, init) => {
      const { pathname, searchParams } = new URL(String(input));
      const isList = pathname === REQUESTS && (init?.method ?? "GET") === "GET";
      if (!isList) return api.fetch(input, init);
      listed.push({ query: searchParams });
      const words = searchParams.get("search")?.toLowerCase() ?? "";
      const found = ofView(searchParams.get("view"), requests);
      return Promise.resolve(
        page(found.filter(({ title }) => title.toLowerCase().includes(words))),
      );
    },
  };
}
