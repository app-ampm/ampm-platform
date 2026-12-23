import type { ZodType } from "zod";
import { afterEach, describe, expect, it, vi } from "vitest";
import { booksFile, booksSummary } from "@ampm/core";

import { useBooks, useBooksFile } from "./use-books";

/* AMPM's books (D-343): the days that are asked for, and that no other days' sums stand in for them. */

const DAYS = { from: "2026-04-01", to: "2027-03-31" };

const seen = vi.hoisted(() => ({ options: null as unknown, asked: [] as unknown[] }));

vi.mock("@tanstack/react-query", () => {
  const keep = (options: unknown) => {
    seen.options = options;
    return {};
  };
  return { useQuery: keep, useMutation: keep };
});
vi.mock("../provider", () => ({
  useApiClient: () => ({
    get: async (path: string, schema: ZodType) => void seen.asked.push([path, schema]),
  }),
}));

interface Options {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly mutationFn: (days: object) => Promise<unknown>;
  readonly placeholderData?: unknown;
  readonly staleTime?: number;
}

function useOptionsOf(useHook: () => unknown): Options {
  useHook();
  return seen.options as Options;
}

afterEach(() => void (seen.asked.length = 0));

describe("the books of some days", () => {
  it("are read again each time, and never stood in for by other days' sums", async () => {
    const options = useOptionsOf(() => useBooks(DAYS));
    await options.queryFn({});
    const path = "/projects-admin/books?from=2026-04-01&to=2027-03-31";
    expect(seen.asked).toEqual([[path, booksSummary]]);
    expect(options).toMatchObject({
      queryKey: ["projects-admin", "books", DAYS.from, DAYS.to],
      staleTime: 0,
    });
    expect(options.placeholderData).toBeUndefined();
  });

  it("are taken as a file of the same days", async () => {
    await useOptionsOf(useBooksFile).mutationFn(DAYS);
    const path = "/projects-admin/books/export?from=2026-04-01&to=2027-03-31";
    expect(seen.asked).toEqual([[path, booksFile]]);
  });
});
