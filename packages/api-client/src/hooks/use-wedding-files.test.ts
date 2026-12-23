import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddClientFile,
  useClientFileLink,
  useClientFiles,
  useProgrammeFileLink,
} from "./use-client-files";
import {
  useAddWeddingFile,
  useMoveWeddingFile,
  useWeddingFileLink,
  useWeddingFiles,
} from "./use-wedding-files";

/* A wedding's files (D-339): where each part lives, and that a change's own answer is what the page then shows. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const FILE = "0192f1a0-0000-7000-8000-0000000f0001";
const TEAMS = `/projects-admin/weddings/${PROJECT}/files`;
const TEAM_KEY = ["projects-admin", "weddings", PROJECT, "files"];
const THEIRS = `/projects/weddings/${PROJECT}/files`;
const THEIR_KEY = ["projects", "weddings", PROJECT, "files"];

interface Options {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  kept: [] as unknown[],
  asked: [] as string[],
  request: vi.fn(async () => ({ url: "/documents/links/abc" })),
  upload: vi.fn(async () => ({ items: [] })),
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return {
    useQuery: keep,
    useMutation: keep,
    useQueryClient: () => ({
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
      setQueryData: (...given: unknown[]) => seen.kept.push(given),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    upload: seen.upload,
    get: async (path: string) => seen.asked.push(path),
    mediaUrl: (url: string) => `https://api.test${url}`,
  }),
}));

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.invalidated = [];
  seen.kept = [];
  seen.asked = [];
  seen.request.mockClear();
  seen.upload.mockClear();
});

describe("a wedding's files (D-339)", () => {
  it.each([
    ["the team's", () => useWeddingFiles(PROJECT), TEAMS, TEAM_KEY],
    ["the family's", () => useClientFiles(PROJECT), THEIRS, THEIR_KEY],
  ])("are read at %s own address, under the wedding's", async (_whose, useHook, path, key) => {
    const { queryKey, queryFn } = useOptionsOf(useHook);
    await queryFn({});
    expect([seen.asked, queryKey]).toEqual([[path], key]);
  });

  it("are sent as they are, with what each is and is called in the address", async () => {
    const file = new Blob(["x"]);
    const raw = expect.objectContaining({ body: file, contentType: "application/octet-stream" });
    const named = { type: "guest_list", title: "Our side" };
    await useOptionsOf(() => useAddWeddingFile(PROJECT)).mutationFn({ ...named, file });
    await useOptionsOf(() => useAddWeddingFile(PROJECT)).mutationFn({
      ...named,
      replaces: FILE,
      file,
    });
    await useOptionsOf(() => useAddClientFile(PROJECT)).mutationFn({ ...named, file });
    const query = "type=guest_list&title=Our+side";
    expect(seen.upload.mock.calls).toEqual([
      [`${TEAMS}?${query}`, raw],
      [`${TEAMS}?${query}&replaces=${FILE}`, raw],
      [`${THEIRS}?${query}`, raw],
    ]);
  });

  it.each([
    ["share", `${TEAMS}/${FILE}/share`, "POST"],
    ["take-back", `${TEAMS}/${FILE}/take-back`, "POST"],
    ["remove", `${TEAMS}/${FILE}`, "DELETE"],
  ])("can be moved: %s", async (move, path, method) => {
    await useOptionsOf(() => useMoveWeddingFile(PROJECT)).mutationFn({ fileId: FILE, move });
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method }));
  });

  it.each([
    ["an upload", () => useAddWeddingFile(PROJECT), TEAM_KEY],
    ["a move", () => useMoveWeddingFile(PROJECT), TEAM_KEY],
    ["a family's upload", () => useAddClientFile(PROJECT), THEIR_KEY],
  ])("show the answer of %s, and are read again after a refusal", (_what, useHook, key) => {
    const { onSuccess, onError } = useOptionsOf(useHook);
    onSuccess({ items: [] });
    expect([seen.kept, seen.invalidated]).toEqual([[[key, { items: [] }]], []]);
    onError();
    expect(seen.invalidated).toEqual([key]);
  });

  it.each([
    ["the team", () => useWeddingFileLink(PROJECT), `${TEAMS}/${FILE}/link`],
    ["the family", () => useClientFileLink(PROJECT), `${THEIRS}/${FILE}/link`],
  ])(
    "open for %s by a link of their own, resolved against the API",
    async (_who, useHook, path) => {
      const url = "https://api.test/documents/links/abc";
      expect(await useOptionsOf(useHook).mutationFn(FILE)).toEqual({ url });
      expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method: "POST" }));
    },
  );

  it("have the programme among them, made when it is asked for", async () => {
    const body = { as: "pdf", functionId: null };
    const path = `/projects/weddings/${PROJECT}/programme/link`;
    const answer = await useOptionsOf(() => useProgrammeFileLink(PROJECT)).mutationFn(body);
    expect(answer).toEqual({ url: "https://api.test/documents/links/abc" });
    expect(seen.request).toHaveBeenCalledWith(
      path,
      expect.objectContaining({ method: "POST", body }),
    );
  });
});
