import type { ZodType } from "zod";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  reportPath,
  useAnswerReport,
  useBudgetReport,
  useClosingReport,
  useFunctionReport,
  useGuestReport,
  useHotelRequestReport,
  useMarginReport,
  useProgressReport,
  useReportFile,
  useVendorReport,
} from "./use-reports";

/* The reports (D-342): what each asks for, what is kept beside its rows, and that a file is of what was on show. */

const WEDDING = "0192f1a0-0000-7000-8000-0000000f0003";
const CURSOR = "0192f1a0-0000-7000-8000-0000000f0004";

interface Options {
  readonly mutationFn: (request: object) => Promise<unknown>;
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: { readonly pageParam?: string }) => Promise<unknown>;
  readonly getNextPageParam: (page: object) => unknown;
  readonly enabled?: boolean;
  readonly staleTime?: number;
}

const seen = vi.hoisted(() => ({
  options: null as unknown,
  asked: [] as string[],
  schemas: [] as unknown[],
  pages: undefined as unknown,
}));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return { data: seen.pages, refetch: vi.fn(), fetchNextPage: vi.fn() };
  };
  return { keepPreviousData: () => undefined, useInfiniteQuery: keep, useMutation: keep };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    get: async (path: string, schema: ZodType) => {
      seen.asked.push(path);
      seen.schemas.push(schema);
    },
  }),
}));

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => {
  seen.asked.length = 0;
  seen.schemas.length = 0;
  seen.pages = undefined;
});

describe("the reports", () => {
  it("each asks its own address, for as much as it was narrowed to", async () => {
    const all = [
      useOptionsOf(() => useProgressReport()),
      useOptionsOf(() => useAnswerReport({ projectId: WEDDING, state: "late", weddings: "all" })),
      useOptionsOf(() => useGuestReport({ projectId: WEDDING })),
      useOptionsOf(() => useBudgetReport({ weddings: "finished" })),
      useOptionsOf(() => useMarginReport({ weddings: "current" })),
      useOptionsOf(() => useVendorReport({ projectId: WEDDING })),
      useOptionsOf(() => useFunctionReport({ projectId: WEDDING })),
      useOptionsOf(() => useClosingReport({ weddings: "all" })),
      useOptionsOf(() => useHotelRequestReport({ from: "2026-10-01", to: "2026-12-24" })),
    ];
    for (const { queryFn } of all) await queryFn({});
    expect(seen.asked).toEqual([
      "/projects-admin/reports/weddings",
      `/projects-admin/reports/answers?weddings=all&projectId=${WEDDING}&state=late`,
      `/projects-admin/reports/guests?projectId=${WEDDING}`,
      "/projects-admin/reports/budgets?weddings=finished",
      "/projects-admin/reports/margins?weddings=current",
      `/projects-admin/reports/vendors?projectId=${WEDDING}`,
      `/projects-admin/reports/functions?projectId=${WEDDING}`,
      "/projects-admin/reports/closing?weddings=all",
      "/projects-admin/reports/hotel-requests?from=2026-10-01&to=2026-12-24",
    ]);
    // Nine different shapes: a report on what families pay is never read as the one on what AMPM keeps.
    expect(new Set(seen.schemas).size).toBe(9);
    expect(new Set(all.map(({ queryKey }) => queryKey[2])).size).toBe(9);
  });

  it("is read afresh each time it is opened, and not at all by whoever may not run it", () => {
    expect(useOptionsOf(() => useProgressReport())).toMatchObject({ enabled: true, staleTime: 0 });
    expect(useOptionsOf(() => useMarginReport({}, { enabled: false })).enabled).toBe(false);
  });

  it("asks for the next rows after the last one read", async () => {
    const { queryFn, getNextPageParam } = useOptionsOf(() => useBudgetReport({ weddings: "all" }));
    expect(getNextPageParam({ nextCursor: CURSOR })).toBe(CURSOR);
    expect(getNextPageParam({ nextCursor: null })).toBeUndefined();
    await queryFn({ pageParam: CURSOR });
    expect(seen.asked).toEqual([`/projects-admin/reports/budgets?weddings=all&cursor=${CURSOR}`]);
  });

  it("gives every row read so far, and the sums of the first page, which are of all of them", () => {
    expect(useProgressReport()).toMatchObject({ summary: null, items: [], truncated: false });
    const page = (id: string, weddings: number) => ({
      items: [{ id }],
      summary: { weddings },
      truncated: true,
      nextCursor: null,
    });
    seen.pages = { pages: [page("one", 2), page("two", 9)] };
    const report = useProgressReport();
    expect(report.items).toEqual([{ id: "one" }, { id: "two" }]);
    expect(report).toMatchObject({ summary: { weddings: 2 }, truncated: true });
  });
});

describe("a report's file", () => {
  it("is asked for with what was on show", async () => {
    const { mutationFn } = useOptionsOf(() => useReportFile());
    await mutationFn({ report: "answers", filters: { weddings: "all", state: "waiting" } });
    expect(seen.asked).toEqual([
      "/projects-admin/reports/answers/export?weddings=all&state=waiting",
    ]);
  });
});

describe("reportPath", () => {
  it("leaves out what was not given", () => {
    expect(reportPath("vendors", { projectId: undefined, weddings: "all" })).toBe(
      "/projects-admin/reports/vendors?weddings=all",
    );
  });
});
