import { afterEach, describe, expect, it, vi } from "vitest";

import { useAddDesignNote, useDesignNotes } from "./use-design-notes";
import {
  useAddDesignPicture,
  useDeleteDesignPicture,
  useUpdateDesignPicture,
} from "./use-design-pictures";
import {
  useDeleteDesignVersion,
  useShareDesignVersion,
  useStartDesignVersion,
  useUpdateDesignVersion,
  useWithdrawDesignVersion,
} from "./use-design-versions";
import {
  useCreateDesign,
  useDeleteDesign,
  useDesign,
  useDesignPeople,
  useDesigns,
  useMoveDesign,
  useUpdateDesign,
} from "./use-designs";

/* A wedding's designs (D-336): where each part lives, and what is kept and read again after a change. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const DESIGN = "0192f1a0-0000-7000-8000-0000000d0001";
const VERSION = "0192f1a0-0000-7000-8000-0000000d0002";
const PICTURE = "0192f1a0-0000-7000-8000-0000000d0003";
const OF = { projectId: PROJECT, designId: DESIGN };
const OF_VERSION = { ...OF, versionId: VERSION };
const LIST = `/projects-admin/weddings/${PROJECT}/designs`;
const ONE = `${LIST}/${DESIGN}`;
const V = `${ONE}/versions/${VERSION}`;
const KEY = ["projects-admin", "weddings", PROJECT, "designs"];

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess?: (answer: unknown) => void;
  readonly onSettled?: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
  readonly refetchInterval?: (query: object) => number | false;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  invalidated: [] as unknown[],
  kept: [] as unknown[],
  request: vi.fn(async () => ({ id: "0192f1a0-0000-7000-8000-0000000d0003" })),
  upload: vi.fn(async () => ({})),
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: unknown) => {
    seen.query = options;
    return {};
  },
  useInfiniteQuery: (options: unknown) => {
    seen.query = options;
    return {};
  },
  useMutation: (options: unknown) => {
    seen.mutation = options;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
    setQueryData: (...given: unknown[]) => seen.kept.push(given),
  }),
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    upload: seen.upload,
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
  seen.kept = [];
  seen.asked = [];
  seen.request.mockClear();
  seen.upload.mockClear();
});

describe("what is read", () => {
  it.each([
    ["the designs", () => useDesigns(PROJECT), LIST, KEY],
    ["one of them", () => useDesign(OF), ONE, [...KEY, DESIGN]],
    [
      "who can work on one",
      () => useDesignPeople(PROJECT, { enabled: true }),
      `${LIST}/people`,
      [...KEY, "people"],
    ],
    [
      "its notes",
      () => useDesignNotes(OF_VERSION),
      `${V}/notes`,
      [...KEY, DESIGN, VERSION, "notes"],
    ],
  ])("asks for %s at its own address, under the designs'", async (_what, useHook, path, key) => {
    const { queryKey, queryFn } = useQueryOf(useHook);
    await queryFn({ pageParam: undefined });
    expect(seen.asked).toEqual([path]);
    expect(queryKey).toEqual(key);
  });

  it("asks for nothing its reader may not have", () => {
    expect(useQueryOf(() => useDesign(OF, { enabled: false })).enabled).toBe(false);
    expect(useQueryOf(() => useDesignPeople(PROJECT, { enabled: false })).enabled).toBe(false);
  });

  it("reads a design again by itself while a picture of it is being checked, and not after", () => {
    const { refetchInterval } = useQueryOf(() => useDesign(OF));
    const every = (...scans: string[]) =>
      refetchInterval?.({
        state: { data: { versions: [{ pictures: scans.map((scanStatus) => ({ scanStatus })) }] } },
      });
    expect(every("clean", "pending")).toBeGreaterThan(0);
    expect(every("clean", "rejected")).toBe(false);
    expect(refetchInterval?.({ state: {} })).toBe(false);
  });
});

describe("what is changed", () => {
  const body = { title: "Sangeet stage" };

  it.each([
    ["begins one", () => useCreateDesign(PROJECT), "POST", LIST],
    ["changes one", () => useUpdateDesign(OF), "PATCH", ONE],
    ["starts a version", () => useStartDesignVersion(OF), "POST", `${ONE}/versions`],
    ["changes a draft's words", () => useUpdateDesignVersion(OF_VERSION), "PATCH", V],
  ])("%s, keeps what comes back and reads the rest again", async (_what, useHook, method, path) => {
    const { mutationFn, onSuccess, onSettled } = useMutationOf(useHook);
    await mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method, body }));
    const answer = { id: DESIGN };
    onSuccess?.(answer);
    expect(seen.kept).toEqual([[[...KEY, DESIGN], answer]]);
    onSettled?.();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it.each([
    ["is shared", () => useShareDesignVersion(OF_VERSION), {}, "POST", `${V}/share`],
    [
      "is taken back",
      () => useWithdrawDesignVersion(OF_VERSION),
      undefined,
      "POST",
      `${V}/withdraw`,
    ],
    ["is put away", () => useMoveDesign(OF), "archive", "POST", `${ONE}/archive`],
    ["is brought back", () => useMoveDesign(OF), "restore", "POST", `${ONE}/restore`],
  ])("reads the approvals again when one %s", async (_what, useHook, given, method, path) => {
    const { mutationFn, onSettled } = useMutationOf(useHook);
    await mutationFn(given);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method }));
    onSettled?.();
    expect(seen.invalidated).toEqual([KEY, ["approvals-admin", "approvals"]]);
  });

  it.each([
    ["a design", () => useDeleteDesign(OF), ONE],
    ["a draft", () => useDeleteDesignVersion(OF_VERSION), V],
  ])("takes %s off at its own address", async (_what, useHook, path) => {
    await useMutationOf(useHook).mutationFn();
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method: "DELETE" }));
  });

  it("writes a picture down, then sends its bytes under the id it was given", async () => {
    const said = { mimeType: "image/png" as const, sizeBytes: 5, caption: "From the lawn" };
    const { mutationFn, onSettled } = useMutationOf(() => useAddDesignPicture(OF_VERSION));
    await mutationFn({ ...said, file: "bytes" });
    expect(seen.request).toHaveBeenCalledWith(
      `${V}/pictures`,
      expect.objectContaining({ method: "POST", body: said }),
    );
    expect(seen.upload.mock.calls[0]).toEqual(
      expect.arrayContaining([`${V}/pictures/${PICTURE}/upload`]),
    );
    onSettled?.();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it("changes and takes off a picture, and keeps a note, on its version", async () => {
    const picture = `${V}/pictures/${PICTURE}`;
    const words = { caption: "From the lake" };
    await useMutationOf(() => useUpdateDesignPicture(OF_VERSION)).mutationFn({
      pictureId: PICTURE,
      body: words,
    });
    await useMutationOf(() => useDeleteDesignPicture(OF_VERSION)).mutationFn(PICTURE);
    await useMutationOf(() => useAddDesignNote(OF_VERSION)).mutationFn("Keep it low");
    expect(seen.request.mock.calls).toEqual([
      [picture, expect.objectContaining({ method: "PATCH", body: words })],
      [picture, expect.objectContaining({ method: "DELETE" })],
      [`${V}/notes`, expect.objectContaining({ method: "POST", body: { body: "Keep it low" } })],
    ]);
  });
});
