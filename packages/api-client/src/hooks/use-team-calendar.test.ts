import { afterEach, describe, expect, it, vi } from "vitest";

import {
  TEAM_CALENDAR_REFRESH_MS,
  useCalendarLink,
  useEndCalendarLink,
  useMakeCalendarLink,
  useTeamCalendar,
} from "./use-team-calendar";

/* The team's calendar (D-341): what it asks for, and that a link just made is given to whoever asked and not kept. */

const LINK = "/projects-admin/calendar/link";
const MADE_AT = "2026-11-06T06:30:00.000Z";

interface Options {
  readonly mutationFn: () => Promise<unknown>;
  readonly onSuccess: (answer: unknown) => void;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly gcTime?: number;
  readonly staleTime?: number;
  readonly refetchInterval?: number;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  kept: [] as unknown[],
  asked: [] as string[],
  request: vi.fn(async (): Promise<unknown> => ({ madeAt: null })),
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return {
    keepPreviousData: () => undefined,
    useQuery: keep,
    useMutation: keep,
    useQueryClient: () => ({ setQueryData: (...given: unknown[]) => seen.kept.push(given) }),
  };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    get: async (path: string) => seen.asked.push(path),
    mediaUrl: (url: string) => `https://api.test${url}`,
  }),
}));

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.kept.length = 0;
  seen.asked.length = 0;
  seen.request.mockClear();
});

describe("the team's calendar", () => {
  it("asks for the days shown, afresh each time and while they stay on screen", async () => {
    const days = { from: "2026-11-01", to: "2026-11-30" };
    const options = useOptionsOf(() => useTeamCalendar(days));
    await options.queryFn({});
    expect(seen.asked).toEqual(["/projects-admin/calendar?from=2026-11-01&to=2026-11-30"]);
    expect(options).toMatchObject({ staleTime: 0, refetchInterval: TEAM_CALENDAR_REFRESH_MS });
    // Under the tasks, whose every change reads it again.
    expect(options.queryKey).toEqual(["tasks", "late", "calendar", days.from, days.to]);
  });

  it("asks for no days when told not to", () => {
    const days = { from: "2026-11-01", to: "2026-11-30" };
    expect(useOptionsOf(() => useTeamCalendar(days)).enabled).toBe(true);
    expect(useOptionsOf(() => useTeamCalendar(days, { enabled: false })).enabled).toBe(false);
  });

  it("asks whether there is a link only once somebody wants to know", () => {
    expect(useOptionsOf(() => useCalendarLink({ enabled: false })).enabled).toBe(false);
    expect(useOptionsOf(() => useCalendarLink()).enabled).toBe(true);
  });

  it("gives a new link by its whole address, and keeps only when it was made", async () => {
    const path = "/calendar-feeds/cal_x.ics";
    seen.request.mockResolvedValueOnce({ madeAt: MADE_AT, path });
    const options = useOptionsOf(() => useMakeCalendarLink());
    const made = await options.mutationFn();
    expect(seen.request).toHaveBeenCalledWith(LINK, expect.objectContaining({ method: "POST" }));
    expect(made).toEqual({ madeAt: MADE_AT, url: `https://api.test${path}` });
    options.onSuccess(made);
    expect(seen.kept).toEqual([[["calendar-link"], { madeAt: MADE_AT }]]);
    expect(options.gcTime).toBe(0);
  });

  it("ends the link, and then knows there is none", async () => {
    const options = useOptionsOf(() => useEndCalendarLink());
    options.onSuccess(await options.mutationFn());
    expect(seen.request).toHaveBeenCalledWith(LINK, expect.objectContaining({ method: "DELETE" }));
    expect(seen.kept).toEqual([[["calendar-link"], { madeAt: null }]]);
  });
});
