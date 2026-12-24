import { afterEach, describe, expect, it, vi } from "vitest";

import { useClientDesign, useClientDesigns, useWeddingOfDesign } from "./use-client-designs";
import { useDesignConversation, useWriteAboutDesign } from "./use-design-conversation";

/* A family's own designs, and what is said about them: what is asked for, where it is kept, what is read again. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const DESIGN = "0192f1a0-0000-7000-8000-0000000d0001";
const VERSION = "0192f1a0-0000-7000-8000-0000000d0002";
const OF = { projectId: PROJECT, designId: DESIGN };
const AT = { ...OF, versionId: VERSION };
const THEIRS = `/projects/weddings/${PROJECT}/designs`;
const OURS = `/projects-admin/weddings/${PROJECT}/designs`;
const SAID = `${DESIGN}/versions/${VERSION}/comments`;
const THEIR_KEY = ["projects", "weddings", PROJECT, "designs"];

interface Options {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSettled: () => void;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  list: { key: null as unknown, fetchPage: async (_cursor?: string): Promise<unknown> => null },
  invalidated: [] as unknown[],
  asked: [] as unknown[],
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return {
    useQuery: keep,
    useMutation: keep,
    useQueries: ({ queries }: { queries: readonly unknown[] }) => keep(queries[0]),
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
    }),
  };
});
vi.mock("./use-cursor-list", () => ({
  useCursorList: (key: unknown, fetchPage: (cursor?: string) => Promise<unknown>) => {
    seen.list = { key, fetchPage };
    return {};
  },
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    get: async (path: string) => seen.asked.push(path),
    request: async (path: string, { body }: { body: unknown }) => seen.asked.push([path, body]),
  }),
}));

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.invalidated = [];
  seen.asked = [];
});

describe("the designs a family was shown", () => {
  it.each([
    ["the list", () => useClientDesigns(PROJECT), THEIRS, THEIR_KEY],
    ["one of them", () => useClientDesign(OF), `${THEIRS}/${DESIGN}`, [...THEIR_KEY, DESIGN]],
    // A message names the design alone: its wedding is found in the list, under the list's own key.
    ["its wedding", () => useWeddingOfDesign(DESIGN, [PROJECT]), THEIRS, THEIR_KEY],
  ])("are read at their own address: %s", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useOptionsOf(useHook);
    await queryFn({});
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("wait until the wedding is known", () => {
    expect(useOptionsOf(() => useClientDesigns("")).enabled).toBe(false);
    expect(useOptionsOf(() => useClientDesign({ ...OF, projectId: "" })).enabled).toBe(false);
  });
});

describe("what is said about a version", () => {
  it.each([
    ["client", THEIRS],
    ["staff", OURS],
  ] as const)("is read and written on the %s side at its own address", async (side, path) => {
    useDesignConversation({ ...AT, side });
    await seen.list.fetchPage("a b");
    const { mutationFn } = useOptionsOf(() => useWriteAboutDesign({ ...AT, side }));
    await mutationFn({ body: "Yes" });
    expect(seen.asked).toEqual([
      `${path}/${SAID}?cursor=a%20b`,
      [`${path}/${SAID}`, { body: "Yes" }],
    ]);
  });

  it("reads the team's designs again, for they say what waits for an answer", () => {
    useOptionsOf(() => useWriteAboutDesign({ ...AT, side: "staff" })).onSettled();
    expect(seen.invalidated).toEqual([["projects-admin", "weddings", PROJECT, "designs"]]);
  });

  it("reads only the conversation again for a family", () => {
    useOptionsOf(() => useWriteAboutDesign({ ...AT, side: "client" })).onSettled();
    expect(seen.invalidated).toEqual([[...THEIR_KEY, DESIGN, VERSION, "comments"]]);
  });
});
