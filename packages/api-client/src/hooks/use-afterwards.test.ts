import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useAfterwards,
  useSetWeddingGallery,
  useTellAmpm,
  useWeddingFeedback,
  useWeddingGallery,
} from "./use-afterwards";

/* What a family has once its wedding is over, and the team's two sides of it (D-428). */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const FAMILY = `/projects/weddings/${PROJECT}`;
const TEAM = `/projects-admin/weddings/${PROJECT}`;
const HOME_KEY = ["projects", "weddings", PROJECT, "afterwards"];
const GALLERY_KEY = ["projects-admin", "weddings", PROJECT, "gallery"];

interface Options {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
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
  it("reads the family's home, the link to their photos and what they said", async () => {
    const home = useOptionsOf(() => useAfterwards(PROJECT, { enabled: false }));
    await home.queryFn({});
    expect(home).toMatchObject({ queryKey: HOME_KEY, enabled: false });
    const gallery = useOptionsOf(() => useWeddingGallery(PROJECT));
    await gallery.queryFn({});
    expect(gallery.queryKey).toEqual(GALLERY_KEY);
    await useOptionsOf(() => useWeddingFeedback(PROJECT)).queryFn({});
    expect(seen.asked).toEqual([`${FAMILY}/afterwards`, `${TEAM}/gallery`, `${TEAM}/feedback`]);
  });

  it.each([
    {
      ...{ what: "tells AMPM how it was", useHook: useTellAmpm, key: HOME_KEY },
      ...{ path: `${FAMILY}/feedback`, method: "POST" },
      body: { rating: 5, keepDoing: null, mayQuote: false },
    },
    {
      ...{ what: "puts the link in", useHook: useSetWeddingGallery, key: GALLERY_KEY },
      ...{ path: `${TEAM}/gallery`, method: "PUT" },
      body: { gallery: { url: "https://photos.example.com/rhea", note: null } },
    },
  ])("$what, and shows the answer at once", async ({ useHook, key, path, method, body }) => {
    const options = useOptionsOf(() => useHook(PROJECT));
    await options.mutationFn(body);
    expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method, body }));
    options.onSuccess("answer");
    expect(seen.kept).toEqual([[key, "answer"]]);
    options.onError();
    expect(seen.invalidated).toEqual([key]);
  });
});
