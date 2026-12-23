import { afterEach, describe, expect, it, vi } from "vitest";

import { useChatRequests, useChatWeddings, useMakeChatRequest } from "./use-chat-requests";
import {
  useAddRequestNote,
  useRequestNotes,
  useTeamRequestMessages,
  useWriteToFamily,
} from "./use-team-request-talk";
import {
  useCorrectRequest,
  useGiveRequest,
  useMoveRequest,
  useRequestAskers,
  useRequestPeople,
  useSetRequestCost,
  useTakeRequest,
  useTeamRequest,
  useTeamRequestCounts,
  useTeamRequests,
  useWriteRequestDown,
} from "./use-team-requests";

/* The families' requests as the team works on them (D-321): what is asked for, sent and read again after. */

const ID = "0192f1a0-0000-7000-8000-0000000f0001";
const WEDDING = "0192f1a0-0000-7000-8000-0000000f0002";
const PERSON = "0192f1a0-0000-7000-8000-0000000f0003";
const KEY = ["team-requests"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess?: (answer: unknown) => void;
  readonly onSettled?: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  invalidated: [] as unknown[],
  cached: [] as unknown[],
  sent: [] as unknown[][],
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => {
  const read = (options: unknown) => {
    seen.query = options;
    return {};
  };
  return {
    keepPreviousData: undefined,
    useQuery: read,
    useInfiniteQuery: read,
    useMutation: (options: unknown) => {
      seen.mutation = options;
      return {};
    },
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
      setQueryData: (...set: unknown[]) => seen.cached.push(set),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: async (path: string, { schema: _schema, ...rest }: { schema: unknown }) => {
      seen.sent.push([path, rest]);
      return { id: ID };
    },
    get: async (path: string) => {
      seen.asked.push(path);
      return {};
    },
  }),
}));

function useMutationOf(useHook: () => unknown): Mutation {
  useHook();
  return seen.mutation as Mutation;
}
function useQueryOf(useHook: () => unknown): Query {
  useHook();
  return seen.query as Query;
}

afterEach(() => {
  Object.assign(seen, { invalidated: [], cached: [], sent: [], asked: [] });
});

describe("reading the queue", () => {
  const ONE = `/requests/${ID}`;
  it.each([
    ["every wedding's", () => useTeamRequests(), "/requests", {}],
    [
      "one view of one wedding's",
      () => useTeamRequests({ projectId: WEDDING, view: "to_do" }),
      `/requests?projectId=${WEDDING}&view=to_do`,
      {},
    ],
    [
      "the page after one",
      () => useTeamRequests({ search: "lawn" }),
      `/requests?search=lawn&cursor=${ID}`,
      { pageParam: ID },
    ],
    ["the menu's count", () => useTeamRequestCounts(), "/counts", {}],
    [
      "one wedding's counts",
      () => useTeamRequestCounts(WEDDING),
      `/counts?projectId=${WEDDING}`,
      {},
    ],
    ["one of them", () => useTeamRequest(ID), ONE, {}],
    ["whom it can go to", () => useRequestPeople(ID), `${ONE}/people`, {}],
    ["a wedding's family", () => useRequestAskers(WEDDING), `/askers?projectId=${WEDDING}`, {}],
    ["the thread", () => useTeamRequestMessages(ID), `${ONE}/messages`, {}],
    [
      "the notes",
      () => useRequestNotes(ID),
      `${ONE}/notes?cursor=${WEDDING}`,
      { pageParam: WEDDING },
    ],
  ])("asks for %s under one key", async (_what, useHook, path, context) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn(context);
    expect(seen.asked).toEqual([`/client-requests-admin${path}`]);
    expect(queryKey.slice(0, 1)).toEqual(KEY);
  });

  it("asks nothing for somebody without the page", () => {
    expect(useQueryOf(() => useTeamRequestCounts(undefined, { enabled: false })).enabled).toBe(
      false,
    );
  });
});

describe("working on one", () => {
  const about = { title: "Eight", requestType: "question" as const, topic: null, functionId: null };
  const words = {
    projectId: WEDDING,
    askedByUserId: PERSON,
    requestType: "question",
    description: "Is there parking?",
  };
  it.each([
    ["takes it", () => useTakeRequest(), ID, `/${ID}/take`, { method: "POST" }],
    [
      "gives it to somebody",
      () => useGiveRequest(ID),
      PERSON,
      `/${ID}/give`,
      { method: "POST", body: { userId: PERSON } },
    ],
    [
      "answers it",
      () => useMoveRequest(ID),
      { status: "answered", message: "Yes" },
      `/${ID}/status`,
      { method: "POST", body: { status: "answered", message: "Yes" } },
    ],
    [
      "puts it right",
      () => useCorrectRequest(ID),
      about,
      `/${ID}`,
      { method: "PATCH", body: about },
    ],
    ["writes one down", () => useWriteRequestDown(), words, "", { method: "POST", body: words }],
    [
      "says what it costs",
      () => useSetRequestCost(ID),
      { cost: null },
      `/${ID}/cost`,
      { method: "PUT", body: { cost: null } },
    ],
  ])("%s, keeps the answer for its page, and reads it all again", async (...row) => {
    const [, useHook, given, path, options] = row;
    const { mutationFn, onSuccess, onSettled } = useMutationOf(useHook);
    const answer = await mutationFn(given);
    expect(seen.sent).toEqual([[`/client-requests-admin/requests${path}`, options]]);
    onSuccess?.(answer);
    expect(seen.cached).toEqual([[[...KEY, ID], answer]]);
    onSettled?.();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it("reads the budget and the tasks again once one with a cost has moved", () => {
    const { onSuccess } = useMutationOf(() => useMoveRequest(ID));
    onSuccess?.({ id: ID, cost: { isLarge: true }, wedding: { id: WEDDING } });
    expect(seen.invalidated).toEqual([
      ["projects-admin", "weddings", WEDDING, "budget"],
      ["tasks"],
    ]);
  });

  it("writes to the family and to the team by two different routes", async () => {
    const family = useMutationOf(() => useWriteToFamily(ID));
    await family.mutationFn("Nearly there");
    const team = useMutationOf(() => useAddRequestNote(ID));
    await team.mutationFn("They owe us a deposit");
    expect(seen.sent.map(([path]) => path)).toEqual([
      `/client-requests-admin/requests/${ID}/messages`,
      `/client-requests-admin/requests/${ID}/notes`,
    ]);
    team.onSuccess?.({});
    expect(seen.invalidated).toEqual([[...KEY, ID, "notes"]]);
  });
});

describe("a chat's requests", () => {
  it("are read beside the conversation, and only when asked for", async () => {
    await useQueryOf(() => useChatRequests(ID)).queryFn({});
    await useQueryOf(() => useChatWeddings(ID)).queryFn({});
    expect(seen.asked).toEqual([
      `/chat/conversations/${ID}/requests`,
      `/chat/conversations/${ID}/weddings`,
    ]);
    expect(useQueryOf(() => useChatRequests(ID, { enabled: false })).enabled).toBe(false);
  });

  it("are made of a message, and the chat and the queue are read again", async () => {
    const body = { messageId: PERSON, requestType: "question" };
    const { mutationFn, onSettled } = useMutationOf(() => useMakeChatRequest(ID));
    await mutationFn(body);
    expect(seen.sent).toEqual([[`/chat/conversations/${ID}/requests`, { method: "POST", body }]]);
    onSettled?.();
    expect(seen.invalidated).toEqual([["chat"], KEY]);
  });
});
