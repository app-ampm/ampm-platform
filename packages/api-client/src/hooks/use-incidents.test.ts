import { afterEach, describe, expect, it, vi } from "vitest";

import {
  INCIDENTS_REFRESH_MS,
  useChangeIncident,
  useGiveIncident,
  useIncidents,
  useMoveIncident,
  useNoteIncident,
  useReportIncident,
} from "./use-incidents";

/* What goes wrong at a wedding (D-411): where each write goes, and what is read again after it. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const INCIDENT = "0192f1a0-0000-7000-8000-0000000c0001";
const BASE = `/projects-admin/weddings/${PROJECT}/incidents`;
const KEY = ["projects-admin", "weddings", PROJECT, "incidents"];

interface Options {
  readonly mutationFn: (given: unknown) => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly onError: () => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly refetchInterval: number;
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

const HOLDER = { name: "Mr Solanki", phone: null };

describe("the hooks of a wedding's incidents", () => {
  it("reads all of a wedding's at once, and again while the page is open", async () => {
    const options = useOptionsOf(() => useIncidents(PROJECT));
    await options.queryFn({});
    expect(seen.asked).toEqual([BASE]);
    expect(options.queryKey).toEqual(KEY);
    expect(options.refetchInterval).toBe(INCIDENTS_REFRESH_MS);
  });

  it.each([
    ["reports one", useReportIncident, { title: "Late" }, "POST", "", { title: "Late" }],
    [
      "changes one",
      useChangeIncident,
      { incidentId: INCIDENT, change: { severity: "high" } },
      "PATCH",
      `/${INCIDENT}`,
      { severity: "high" },
    ],
    [
      "gives one to somebody",
      useGiveIncident,
      { incidentId: INCIDENT, give: { holder: HOLDER, nextCheckAt: null, version: 1 } },
      "PUT",
      `/${INCIDENT}/holder`,
      { holder: HOLDER, nextCheckAt: null, version: 1 },
    ],
    [
      "says where one is",
      useMoveIncident,
      { incidentId: INCIDENT, move: { status: "resolved", text: "Dry", version: 2 } },
      "PUT",
      `/${INCIDENT}/status`,
      { status: "resolved", text: "Dry", version: 2 },
    ],
    [
      "writes about one",
      useNoteIncident,
      { incidentId: INCIDENT, note: { text: "On the way" } },
      "POST",
      `/${INCIDENT}/notes`,
      { text: "On the way" },
    ],
  ] as const)("%s, and keeps the answer", async (_name, useHook, given, method, path, body) => {
    const options = useOptionsOf(() => useHook(PROJECT));
    await options.mutationFn(given);
    const sent = seen.request.mock.calls[0];
    expect(sent?.[0]).toBe(`${BASE}${path}`);
    expect(sent?.[1]).toMatchObject({ method, body });
    options.onSuccess({ incidents: [] });
    expect(seen.kept).toEqual([[KEY, { incidents: [] }]]);
    options.onError();
    expect(seen.invalidated).toEqual([KEY]);
  });
});
