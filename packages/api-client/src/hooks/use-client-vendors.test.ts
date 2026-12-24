import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAnswerVendor,
  useChooseVendor,
  useClientVendorPriceFile,
  useClientVendorPrices,
  useClientVendors,
  useClientVendorWork,
  useNoVendorSuits,
  useWeddingOfVendor,
} from "./use-client-vendors";
import { useVendorConversation, useWriteAboutVendor } from "./use-vendor-conversation";

/* The vendors of a family's own wedding: what is asked for and where it is kept, and what is read again. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const SECOND = "0192f1a0-0000-7000-8000-0000000a0002";
const OPTION = "0192f1a0-0000-7000-8000-0000000f0001";
const APPROVAL = "0192f1a0-0000-7000-8000-0000000f0002";
const VENDORS = `/projects/weddings/${PROJECT}/vendors`;
const PRICES = `/projects/weddings/${PROJECT}/vendor-proposals`;
const WEDDINGS = ["projects", "weddings"];
const KEY = [...WEDDINGS, PROJECT, "vendors"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSettled?: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}
interface Result {
  readonly data?: { readonly items: readonly { readonly id: string }[] };
  readonly isError: boolean;
  readonly error: Error | null;
  readonly refetch: () => void;
}
interface Queries {
  readonly queries: readonly Query[];
  readonly combine: (results: readonly Result[]) => unknown;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  results: [] as unknown[],
  list: null as unknown,
  fetchPage: null as ((cursor: string | undefined) => Promise<unknown>) | null,
  invalidated: [] as unknown[],
  request: vi.fn(async (_path: string, _options: object) => ({ url: "/documents/links/abc" })),
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: unknown) => {
    seen.query = options;
    return {};
  },
  useQueries: (options: Queries) => {
    seen.query = options.queries;
    return options.combine(seen.results as Result[]);
  },
  useMutation: (options: unknown) => {
    seen.mutation = options;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
  }),
}));
vi.mock("./use-cursor-list", () => ({
  useCursorList: (key: unknown, fetchPage: (cursor: string | undefined) => Promise<unknown>) => {
    seen.list = key;
    seen.fetchPage = fetchPage;
    return {};
  },
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    mediaUrl: (path: string) => `https://api.example.com${path}`,
    get: async (path: string) => seen.asked.push(path),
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
  seen.invalidated = [];
  seen.asked = [];
  seen.results = [];
  seen.request.mockClear();
});

describe("what a family reads", () => {
  it.each([
    ["the vendors they were sent", () => useClientVendors(PROJECT), VENDORS, KEY],
    ["every price", () => useClientVendorPrices(PROJECT), PRICES, [...KEY, "prices"]],
    [
      "a vendor's work",
      () => useClientVendorWork(PROJECT, OPTION),
      `${VENDORS}/${OPTION}/work`,
      [...KEY, OPTION, "work"],
    ],
  ])("is %s, at its own address and under its own key", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("waits until the wedding is known", () => {
    expect(useQueryOf(() => useClientVendors("")).enabled).toBe(false);
    expect(useQueryOf(() => useClientVendorPrices("")).enabled).toBe(false);
  });
});

describe("which wedding a vendor is on", () => {
  const read = (...ids: readonly string[]): Result => ({
    data: { items: ids.map((id) => ({ id })) },
    isError: false,
    error: null,
    refetch: vi.fn(),
  });
  const waiting: Result = { isError: false, error: null, refetch: vi.fn() };
  const useFound = (...results: readonly Result[]) => {
    seen.results = [...results];
    return useWeddingOfVendor(OPTION, [PROJECT, SECOND]);
  };

  it("is the one whose vendors hold it, read under the list's own key", () => {
    expect(useFound(read(), read(OPTION)).projectId).toBe(SECOND);
    const [first] = seen.query as readonly Query[];
    expect(first?.queryKey).toEqual(KEY);
  });

  it("is not known while one is still to be read, and none once all are", () => {
    expect(useFound(read(), waiting).projectId).toBeUndefined();
    expect(useFound(read(), read()).projectId).toBeNull();
  });

  it("carries what went wrong, and asks every one again", () => {
    const error = new Error("down");
    const failed: Result = { isError: true, error, refetch: vi.fn() };
    const found = useFound(failed, waiting);
    expect(found.error).toBe(error);
    found.refetch();
    expect(failed.refetch).toHaveBeenCalledOnce();
    expect(waiting.refetch).toHaveBeenCalledOnce();
  });
});

describe("what a family answers", () => {
  const useAnswer = () => useAnswerVendor(PROJECT);
  const useChoice = () => useChooseVendor(PROJECT);
  const useNone = () => useNoVendorSuits(PROJECT);

  it.each([
    [
      "for later or no",
      useAnswer,
      { optionId: OPTION, decision: "declined", comment: "Too loud" },
      `${VENDORS}/${OPTION}/decision`,
      { decision: "declined", comment: "Too loud" },
    ],
    [
      "yes, before there is a price",
      useChoice,
      { optionId: OPTION, approvalId: null },
      `${VENDORS}/${OPTION}/decision`,
      { decision: "selected" },
    ],
    [
      "yes to the price that waits",
      useChoice,
      { optionId: OPTION, approvalId: APPROVAL },
      `/approvals/${APPROVAL}/decision`,
      { decision: "approved" },
    ],
    [
      "none of them",
      useNone,
      { optionIds: [OPTION], comment: "Quieter" },
      `${VENDORS}/none`,
      { optionIds: [OPTION], comment: "Quieter" },
    ],
  ])("sends %s, then reads what it changes again", async (_what, useHook, given, path, body) => {
    const { mutationFn, onSettled } = useMutationOf(useHook);
    await mutationFn(given);
    expect(seen.request).toHaveBeenCalledWith(
      path,
      expect.objectContaining({ method: "POST", body }),
    );
    onSettled?.();
    expect(seen.invalidated).toContainEqual(WEDDINGS);
    expect(seen.invalidated).toHaveLength(2);
  });

  it("opens the file of a price at the API's own address", async () => {
    const { mutationFn } = useMutationOf(() => useClientVendorPriceFile(PROJECT));
    await expect(mutationFn(APPROVAL)).resolves.toEqual({
      url: "https://api.example.com/documents/links/abc",
    });
    expect(seen.request.mock.calls[0]?.[0]).toBe(`${PRICES}/${APPROVAL}/file/link`);
  });
});

describe("what is said about a vendor", () => {
  const STAFF_KEY = ["projects-admin", "weddings", PROJECT, "vendors"];
  const at = (side: "client" | "staff") => ({ projectId: PROJECT, optionId: OPTION, side });

  it.each([
    ["client", VENDORS, KEY],
    ["staff", `/projects-admin/weddings/${PROJECT}/vendors`, STAFF_KEY],
  ] as const)("is read by the %s on its own side, a page at a time", async (side, path, key) => {
    useVendorConversation(at(side));
    await seen.fetchPage?.(undefined);
    await seen.fetchPage?.("c 1");
    expect(seen.asked).toEqual([
      `${path}/${OPTION}/comments`,
      `${path}/${OPTION}/comments?cursor=c%201`,
    ]);
    expect(seen.list).toEqual([...key, OPTION, "comments"]);
  });

  it("reads the conversation again after a message, and for the team who waits as well", async () => {
    const useFamilys = () => useWriteAboutVendor(at("client"));
    const written = useMutationOf(useFamilys);
    await written.mutationFn("Hello");
    expect(seen.request).toHaveBeenCalledWith(
      `${VENDORS}/${OPTION}/comments`,
      expect.objectContaining({ method: "POST", body: { body: "Hello" } }),
    );
    written.onSettled?.();
    const useTeams = () => useWriteAboutVendor(at("staff"));
    useMutationOf(useTeams).onSettled?.();
    expect(seen.invalidated).toEqual([[...KEY, OPTION, "comments"], STAFF_KEY]);
  });
});
