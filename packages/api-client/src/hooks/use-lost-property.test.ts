import { afterEach, describe, expect, it, vi } from "vitest";

import { useDepartures, useSayDeparted } from "./use-departures";
import {
  useAddLostItem,
  useAddLostItemPhoto,
  useChangeLostItem,
  useLostProperty,
  useMoveLostItem,
  useRemoveLostItemPhoto,
} from "./use-lost-property";

/* Once a wedding's guests go home (D-424, D-425): where each write goes, and that the page it answers with is kept. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const ITEM = "0192f1a0-0000-7000-8000-0000000d0001";
const PHOTO = "0192f1a0-0000-7000-8000-0000000e0001";
const WEDDING = `/projects-admin/weddings/${PROJECT}`;
const LOST = `${WEDDING}/lost-property`;
const keyOf = (part: string) => ["projects-admin", "weddings", PROJECT, part];

interface Options {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly refetchInterval?: number | false;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  invalidated: [] as unknown[],
  kept: [] as unknown[],
  asked: [] as string[],
  request: vi.fn(async (_path: string, _options: object) => ({})),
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
    upload: seen.request,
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
});

describe("the hooks of what comes after a wedding", () => {
  it("reads who goes home, again and again while that is asked for, and what was found", async () => {
    const leaving = useOptionsOf(() => useDepartures(PROJECT, { refetchInterval: 60_000 }));
    await leaving.queryFn({});
    expect(leaving).toMatchObject({ queryKey: keyOf("departures"), refetchInterval: 60_000 });
    const found = useOptionsOf(() => useLostProperty(PROJECT));
    await found.queryFn({});
    expect(found.queryKey).toEqual(keyOf("lost-property"));
    expect(seen.asked).toEqual([`${WEDDING}/departures`, LOST]);
  });

  const left = { guestIds: [ITEM], outcome: "left" };
  const move = { version: 2, status: "returned", owner: { name: "Sunny" } };
  it.each([
    ["says who left", useSayDeparted, left, { method: "PUT", body: left }, `${WEDDING}/departures`],
    [
      "writes one down",
      useAddLostItem,
      { what: "Ring" },
      { method: "POST", body: { what: "Ring" } },
      LOST,
    ],
    [
      "changes one",
      useChangeLostItem,
      { itemId: ITEM, change: { version: 1, keptAt: null } },
      { method: "PATCH", body: { version: 1, keptAt: null } },
      `${LOST}/${ITEM}`,
    ],
    [
      "gives one back",
      useMoveLostItem,
      { itemId: ITEM, move },
      { method: "PUT", body: move },
      `${LOST}/${ITEM}/status`,
    ],
    [
      "adds a browser's photo",
      useAddLostItemPhoto,
      { itemId: ITEM, photoId: PHOTO, picture: { file: "bytes" } },
      { body: "bytes", contentType: "application/octet-stream" },
      `${LOST}/${ITEM}/photos/${PHOTO}`,
    ],
    [
      "adds a phone's photo",
      useAddLostItemPhoto,
      { itemId: ITEM, photoId: PHOTO, picture: { base64: "AQID" } },
      { body: new Uint8Array([1, 2, 3]) },
      `${LOST}/${ITEM}/photos/${PHOTO}`,
    ],
    [
      "takes a photo off",
      useRemoveLostItemPhoto,
      { itemId: ITEM, photoId: PHOTO },
      { method: "DELETE" },
      `${LOST}/${ITEM}/photos/${PHOTO}`,
    ],
  ] as const)("%s, and keeps the answer", async (_name, useHook, given, sent, path) => {
    const options = useOptionsOf(() => useHook(PROJECT));
    await options.mutationFn(given);
    expect(seen.request.mock.calls).toEqual([[path, expect.objectContaining(sent)]]);
    options.onSuccess({ items: [] });
    const key = keyOf(
      path === LOST || path.startsWith(`${LOST}/`) ? "lost-property" : "departures",
    );
    expect(seen.kept).toEqual([[key, { items: [] }]]);
    options.onError();
    expect(seen.invalidated).toEqual([key]);
  });
});
