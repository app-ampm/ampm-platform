import { InfiniteQueryObserver, type QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isReadAgain } from "./long-lists";
import { createQueryClient } from "./provider";

const NOW = new Date("2026-12-31T10:00:00Z");
const pages = (count: number) => ({
  pages: Array.from({ length: count }, (_, page) => ({ items: [page], nextCursor: String(page) })),
  pageParams: Array.from({ length: count }, (_, page) => (page === 0 ? undefined : String(page))),
});

beforeEach(() => vi.useFakeTimers({ now: NOW }));
afterEach(() => vi.useRealTimers());

describe("a long list on screen", () => {
  const read = (count: number, minutesAgo: number, isInvalidated = false) => ({
    state: {
      data: pages(count),
      dataUpdatedAt: NOW.getTime() - minutesAgo * 60_000,
      isInvalidated,
    },
  });
  const neverRead = { state: { data: undefined, dataUpdatedAt: 0, isInvalidated: false } };

  it.each([
    ["one that is as long as most", read(5, 1), true],
    ["a long one, a minute later", read(6, 1), false],
    ["a long one that was changed", read(6, 1, true), true],
    ["a long one, six minutes later", read(40, 6), true],
    ["one that was never read", neverRead, true],
  ])("is read again as it should: %s", (_, query, isRead) => {
    expect(isReadAgain(query)).toBe(isRead);
  });
});

describe("a long list nobody looks at any more", () => {
  const LEADS = ["leads"];
  const look = (client: QueryClient) =>
    new InfiniteQueryObserver(client, {
      queryKey: LEADS,
      queryFn: () => ({ items: [0], nextCursor: null }),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: () => null,
      staleTime: Infinity,
    }).subscribe(() => undefined);
  const kept = (client: QueryClient) =>
    client.getQueryData<ReturnType<typeof pages>>(LEADS)?.pages.length;

  it("keeps its first pages, as old as they were", () => {
    const client = createQueryClient();
    const readAt = NOW.getTime() - 60_000;
    client.setQueryData(LEADS, pages(40), { updatedAt: readAt });
    const leave = look(client);
    const leaveToo = look(client);
    leave();
    expect(kept(client)).toBe(40);
    leaveToo();
    expect(client.getQueryData(LEADS)).toEqual(pages(5));
    expect(client.getQueryState(LEADS)?.dataUpdatedAt).toBe(readAt);
  });

  it("is still one to read again when it was changed", async () => {
    const client = createQueryClient();
    client.setQueryData(LEADS, pages(40));
    const leave = look(client);
    await client.invalidateQueries({ queryKey: LEADS, refetchType: "none" });
    leave();
    expect(client.getQueryState(LEADS)?.isInvalidated).toBe(true);
  });

  it("stays whole on a phone, for when there is no signal", () => {
    const client = createQueryClient({ holdsAnswers: true });
    client.setQueryData(LEADS, pages(40));
    look(client)();
    expect(kept(client)).toBe(40);
  });
});
