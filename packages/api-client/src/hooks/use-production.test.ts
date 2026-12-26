import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAddArtist,
  useAddArtistFile,
  useAddProductionItem,
  useArtistFees,
  useArtistFileLink,
  useChangeArtist,
  useChangeProductionItem,
  useMoveArtist,
  useMoveProductionItem,
  useProduction,
  useRemoveArtist,
  useRemoveArtistFile,
  useRemoveProductionItem,
  useSetArtistFee,
} from "./use-production";

/* Who performs and what a stage needs (D-405): where each write goes, and what is read again after it. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const ACT = "0192f1a0-0000-7000-8000-0000000b0001";
const ITEM = "0192f1a0-0000-7000-8000-0000000c0001";
const FILE = "0192f1a0-0000-7000-8000-0000000d0001";
const BASE = `/projects-admin/weddings/${PROJECT}/production`;
const WEDDING = ["projects-admin", "weddings", PROJECT];
const KEY = [...WEDDING, "production"];
const FEES = [...KEY, "fees"];

interface Options {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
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
  request: vi.fn(async (_path: string, _options: object) => ({ url: "/link" })),
  upload: vi.fn(async (_path: string, _options: object) => ({})),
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
    mediaUrl: (url: string) => `https://api.test${url}`,
    get: async (path: string) => seen.asked.push(path),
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

describe("a wedding's artists and production", () => {
  it("are read under the wedding, and what an act is paid apart", async () => {
    const page = useOptionsOf(() => useProduction(PROJECT));
    await page.queryFn({});
    expect(page.queryKey).toEqual(KEY);
    const fees = useOptionsOf(() => useArtistFees(PROJECT, { enabled: true }));
    await fees.queryFn({});
    expect(fees.queryKey).toEqual(FEES);
    expect(seen.asked).toEqual([BASE, `${BASE}/artists/fees`]);
  });

  const body = { description: "Generator" };
  const move = { status: "tested", version: 2 };
  const act = `${BASE}/artists/${ACT}`;
  const item = `${BASE}/items/${ITEM}`;
  it.each([
    ["add an act", () => useAddArtist(PROJECT), body, "POST", `${BASE}/artists`, body],
    ["change", () => useChangeArtist(PROJECT), { artistId: ACT, change: body }, "PATCH", act, body],
    ["move", () => useMoveArtist(PROJECT), { artistId: ACT, move }, "PUT", `${act}/status`, move],
    ["remove", () => useRemoveArtist(PROJECT), ACT, "DELETE", act, undefined],
    ["add a thing", () => useAddProductionItem(PROJECT), body, "POST", `${BASE}/items`, body],
    [
      "change a thing",
      () => useChangeProductionItem(PROJECT),
      { itemId: ITEM, change: body },
      "PATCH",
      item,
      body,
    ],
    [
      "move a thing",
      () => useMoveProductionItem(PROJECT),
      { itemId: ITEM, move },
      "PUT",
      `${item}/status`,
      move,
    ],
    ["remove a thing", () => useRemoveProductionItem(PROJECT), ITEM, "DELETE", item, undefined],
    [
      "write what it is paid",
      () => useSetArtistFee(PROJECT),
      { artistId: ACT, fee: null },
      "PUT",
      `${act}/fee`,
      { fee: null },
    ],
    [
      "take a paper off",
      () => useRemoveArtistFile(PROJECT),
      { artistId: ACT, fileId: FILE },
      "DELETE",
      `${act}/files/${FILE}`,
      undefined,
    ],
  ])("%s at its own address", async (_what, useHook, given, method, path, sent) => {
    await useOptionsOf(useHook).mutationFn(given);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method }));
    expect(seen.request.mock.calls[0]?.[1]).toHaveProperty("schema");
    expect(seen.request.mock.calls[0]?.[1]).toMatchObject(sent === undefined ? {} : { body: sent });
  });

  it("sends a paper as it is, and says whether it is the rider", async () => {
    const add = useOptionsOf(() => useAddArtistFile(PROJECT));
    await add.mutationFn({ artistId: ACT, title: "Songs 1", isRider: false, file: "bytes" });
    expect(seen.upload).toHaveBeenCalledWith(
      `${act}/files?title=Songs+1&isRider=false`,
      expect.objectContaining({ body: "bytes", contentType: "application/octet-stream" }),
    );
    const link = useOptionsOf(() => useArtistFileLink(PROJECT, ACT));
    expect(await link.mutationFn(FILE)).toMatchObject({ url: "https://api.test/link" });
  });

  it("has the checks and the functions read again after a thing moved, and not after an act", () => {
    const answer = { functions: [], people: [], vendors: [] };
    useOptionsOf(() => useMoveArtist(PROJECT)).onSuccess(answer);
    expect(seen.kept).toEqual([[KEY, answer]]);
    expect(seen.invalidated).toEqual([]);
    const thing = useOptionsOf(() => useMoveProductionItem(PROJECT));
    thing.onSuccess(answer);
    expect(seen.invalidated).toContainEqual([...WEDDING, "readiness"]);
    expect(seen.invalidated).toContainEqual([...WEDDING, "functions"]);
    seen.invalidated = [];
    thing.onError();
    expect(seen.invalidated).toEqual([KEY]);
  });

  it("keeps what an act is paid under its own name", () => {
    const { onSuccess, onError } = useOptionsOf(() => useSetArtistFee(PROJECT));
    onSuccess({ items: [] });
    expect(seen.kept).toEqual([[FEES, { items: [] }]]);
    onError();
    expect(seen.invalidated).toEqual([FEES]);
  });
});
