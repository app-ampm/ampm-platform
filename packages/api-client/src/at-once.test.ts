import { errors, type NotificationPage, type SavedHotelPage } from "@ampm/core";
import { QueryClient, type InfiniteData } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { atOnce, withLines } from "./at-once";
import { showRead } from "./hooks/use-own-notifications";
import { showSaved } from "./hooks/use-saved-hotel-ids";

/* A press shows before AMPM has answered, and is taken off again when it wasn't taken (D-464). */

const listOf = <Page>(...pages: Page[]): InfiniteData<Page> => ({ pages, pageParams: pages });

describe("atOnce", () => {
  const start = () => {
    const queries = new QueryClient();
    queries.setQueryData(["marks"], ["a"]);
    return queries;
  };
  const put = (queries: QueryClient) => () => void queries.setQueryData(["marks"], ["a", "b"]);

  it("shows the change while it is on its way, and leaves it once it is taken", async () => {
    const queries = start();
    let end = (_answer: string): void => undefined;
    const sent = atOnce(queries, ["marks"], put(queries), () => new Promise((r) => (end = r)));
    await Promise.resolve();
    await new Promise((resolve) => setTimeout(resolve));
    expect(queries.getQueryData(["marks"])).toEqual(["a", "b"]);
    end("taken");
    await expect(sent).resolves.toBe("taken");
    expect(queries.getQueryData(["marks"])).toEqual(["a", "b"]);
  });

  it("takes it off again when it isn't", async () => {
    const queries = start();
    const refused = () => Promise.reject(errors.internal());
    await expect(atOnce(queries, ["marks"], put(queries), refused)).rejects.toMatchObject({
      code: "internal",
    });
    expect(queries.getQueryData(["marks"])).toEqual(["a"]);
  });
});

describe("withLines", () => {
  it("changes lines on every page, and leaves out what is given as null", () => {
    const list = listOf<Numbers>(
      { items: [1, 2], nextCursor: "2" },
      { items: [3], nextCursor: null },
    );
    type Numbers = { readonly items: number[]; readonly nextCursor: string | null };
    const next = withLines<number, Numbers>(list, (each) => (each === 2 ? null : each * 10));
    expect(next.pages.map(({ items }) => items)).toEqual([[10], [30]]);
  });
});

describe("what the pages hold", () => {
  it("has a hotel among the saved ones, or off their list", () => {
    const queries = new QueryClient();
    const saved = (id: string) => ({ id: `s-${id}`, hotel: { id } });
    const list = listOf({ items: [saved("h1"), saved("h2")], nextCursor: null });
    queries.setQueryData(["hotels", "saved", "ids"], { ids: ["h1", "h2"] });
    queries.setQueryData(["hotels", "saved", {}], list);
    showSaved(queries, "h3", true);
    expect(queries.getQueryData(["hotels", "saved", "ids"])).toEqual({ ids: ["h1", "h2", "h3"] });
    showSaved(queries, "h1", false);
    expect(queries.getQueryData(["hotels", "saved", "ids"])).toEqual({ ids: ["h2", "h3"] });
    const shown = queries.getQueryData<InfiniteData<SavedHotelPage>>(["hotels", "saved", {}]);
    expect(shown?.pages[0]?.items.map(({ hotel }) => hotel.id)).toEqual(["h2"]);
  });

  it("has one notice read, or all of them, and the badge with it", () => {
    const queries = new QueryClient();
    const notice = (id: string, status: string) => ({ id, status });
    const items = [notice("n1", "delivered"), notice("n2", "read"), notice("n3", "delivered")];
    const list = ["me", "notifications", "list", { limit: 30 }];
    const count = ["me", "notifications", "unread-count"];
    queries.setQueryData(list, listOf({ items, nextCursor: null }));
    queries.setQueryData(count, { unread: 7 });
    const statuses = () =>
      queries
        .getQueryData<InfiniteData<NotificationPage>>(list)
        ?.pages[0]?.items.map(({ status }) => status);
    showRead(queries, "n2");
    expect(queries.getQueryData(count)).toEqual({ unread: 7 });
    showRead(queries, "n1");
    expect(queries.getQueryData(count)).toEqual({ unread: 6 });
    expect(statuses()).toEqual(["read", "read", "delivered"]);
    showRead(queries, null);
    expect(queries.getQueryData(count)).toEqual({ unread: 0 });
    expect(statuses()).toEqual(["read", "read", "read"]);
  });
});
