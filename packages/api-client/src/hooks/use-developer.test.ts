import { afterEach, describe, expect, it, vi } from "vitest";

import {
  useFailures,
  useLookForUpdates,
  usePhoneApps,
  useProviderKeys,
  useRemoveProviderKeys,
  useSaveProviderKeys,
  useStartUpdate,
  useUpdatesBoard,
} from "./use-developer";

/* The Developer page (D-436, D-437): where each change goes, and that no key stays on this side. */

const seen = vi.hoisted(() => ({
  options: null as unknown,
  asked: [] as string[],
  again: [] as unknown[],
  set: [] as unknown[],
  request: vi.fn(async () => ({})),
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
      invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.again.push(queryKey),
      setQueryData: (queryKey: unknown) => seen.set.push(queryKey),
    }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => {
      seen.asked.push(path);
    },
  }),
}));

interface Options {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
  readonly refetchInterval: (query: object) => number;
  readonly gcTime: number;
}

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

const BOARD = ["admin", "developer", "updates"];
const PHONES = ["admin", "developer", "apps"];
const KEYS = ["admin", "developer", "keys"];

afterEach(() => {
  seen.asked = [];
  seen.again = [];
  seen.set = [];
  seen.request.mockClear();
});

describe("what runs and what is new", () => {
  it("is read more often while something is being done", async () => {
    const { queryFn, refetchInterval } = useOptionsOf(useUpdatesBoard);
    await queryFn({});
    expect(seen.asked).toEqual(["/admin/developer/updates"]);
    const every = (data?: object) => refetchInterval({ state: { data } });
    expect(every({ current: { id: "j1" } })).toBeLessThan(every({ current: null }));
    expect(every()).toBe(every({ current: null }));
  });

  it("is looked at again on request, and Expo's side with it", async () => {
    const { mutationFn, onSuccess } = useOptionsOf(useLookForUpdates);
    await mutationFn(undefined);
    const sent = expect.objectContaining({ method: "POST" });
    expect(seen.request).toHaveBeenCalledWith("/admin/developer/updates/look", sent);
    onSuccess({});
    expect([seen.set, seen.again]).toEqual([[BOARD], [PHONES]]);
  });

  it("shows a job at once, and is read again when one was refused", async () => {
    const { mutationFn, onSuccess, onError } = useOptionsOf(useStartUpdate);
    const body = { kind: "app_update", message: "A date" };
    await mutationFn(body);
    const sent = expect.objectContaining({ method: "POST", body });
    expect(seen.request).toHaveBeenCalledWith("/admin/developer/updates/jobs", sent);
    onSuccess({});
    expect(seen.set).toEqual([BOARD]);
    onError();
    expect(seen.again).toEqual([BOARD]);
  });

  it("asks Expo again once another job has ended", async () => {
    const { queryKey, queryFn } = useOptionsOf(() => usePhoneApps("j1"));
    await queryFn({});
    expect([queryKey, seen.asked]).toEqual([[...PHONES, "j1"], ["/admin/developer/updates/apps"]]);
  });
});

describe("what failed", () => {
  it("is read when the page opens (D-452)", async () => {
    const { queryKey, queryFn } = useOptionsOf(useFailures);
    await queryFn({});
    expect([queryKey, seen.asked]).toEqual([
      ["admin", "developer", "failures"],
      ["/admin/developer/failures"],
    ]);
  });
});

describe("the providers' keys", () => {
  it("are forgotten with the page", async () => {
    const { queryFn, gcTime } = useOptionsOf(useProviderKeys);
    await queryFn({});
    expect([seen.asked, gcTime]).toEqual([["/admin/developer/keys"], 0]);
  });

  it("go to AMPM and stay nowhere here", async () => {
    const { mutationFn, onSuccess, gcTime } = useOptionsOf(useSaveProviderKeys);
    const body = { set: "whatsapp", values: { accessToken: "synthetic" }, code: "123456" };
    await mutationFn(body);
    const sent = expect.objectContaining({ method: "PUT", body });
    expect(seen.request).toHaveBeenCalledWith("/admin/developer/keys", sent);
    onSuccess({});
    expect([gcTime, seen.set, seen.again]).toEqual([0, [KEYS], [PHONES]]);
  });

  it("are taken away with a request of their own", async () => {
    const { mutationFn } = useOptionsOf(useRemoveProviderKeys);
    await mutationFn({ set: "expo" });
    const sent = expect.objectContaining({ method: "POST", body: { set: "expo" } });
    expect(seen.request).toHaveBeenCalledWith("/admin/developer/keys/remove", sent);
  });
});
