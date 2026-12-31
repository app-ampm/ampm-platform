import { errors, type NotificationPage, type SavedHotelPage } from "@ampm/core";
import { QueryClient, type InfiniteData } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { atOnce, readAgain, withLines } from "./at-once";
import { showRead } from "./hooks/use-own-notifications";
import { showSaved } from "./hooks/use-saved-hotel-ids";
import { readTasksAgain, TASKS_QUERY_KEY } from "./hooks/use-tasks";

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

  /** Two changes of one list on their way together, each to be ended by hand. */
  async function twoAtOnce() {
    const queries = start();
    const marks = () => queries.getQueryData(["marks"]);
    const mark = (name: string) => {
      const ended = {
        resolve: (_answer: string): void => undefined,
        reject: (_error: Error): void => undefined,
      };
      const answer = new Promise<string>((resolve, reject) =>
        Object.assign(ended, { resolve, reject }),
      );
      const put = () =>
        void queries.setQueryData<string[]>(["marks"], (old = []) => [...old, name]);
      const sent = atOnce(queries, ["marks"], put, () => answer).catch(() => "taken off");
      return {
        resolve: (said: string) => ended.resolve(said),
        reject: (error: Error) => ended.reject(error),
        sent,
      };
    };
    const b = mark("b");
    await vi.waitFor(() => expect(marks()).toEqual(["a", "b"]));
    const c = mark("c");
    await vi.waitFor(() => expect(marks()).toEqual(["a", "b", "c"]));
    return { queries, marks, b, c };
  }

  it("takes off only what isn't made, however the changes on their way end", async () => {
    const { marks, b, c } = await twoAtOnce();
    b.reject(errors.network());
    await b.sent;
    expect(marks()).toEqual(["a", "c"]);
    c.reject(errors.network());
    await c.sent;
    expect(marks()).toEqual(["a"]);
  });

  it("leaves one that is made when the other isn't", async () => {
    const { marks, b, c } = await twoAtOnce();
    c.reject(errors.network());
    await c.sent;
    expect(marks()).toEqual(["a", "b"]);
    b.resolve("taken");
    await b.sent;
    expect(marks()).toEqual(["a", "b"]);

    const again = await twoAtOnce();
    again.b.resolve("taken");
    await again.b.sent;
    again.c.reject(errors.network());
    await again.c.sent;
    expect(again.marks()).toEqual(["a", "b"]);
  });

  it("reads the list again once the last of them has ended, not under the others", async () => {
    const { queries, b, c } = await twoAtOnce();
    const isOld = () => queries.getQueryState(["marks"])?.isInvalidated;
    b.resolve("taken");
    await b.sent;
    void readAgain(queries, ["marks"]);
    expect(isOld()).toBe(false);
    c.resolve("taken");
    await c.sent;
    void readAgain(queries, ["marks"]);
    expect(isOld()).toBe(true);
  });
});

describe("readTasksAgain", () => {
  it("leaves the tasks as they are shown while a move is on its way", async () => {
    const queries = new QueryClient();
    queries.setQueryData([...TASKS_QUERY_KEY, "list"], ["open"]);
    const isOld = () => queries.getQueryState([...TASKS_QUERY_KEY, "list"])?.isInvalidated;
    let end = (_answer: string): void => undefined;
    const sent = atOnce(
      queries,
      TASKS_QUERY_KEY,
      () => undefined,
      () => new Promise<string>((resolve) => (end = resolve)),
    );
    await new Promise((resolve) => setTimeout(resolve));
    readTasksAgain(queries);
    expect(isOld()).toBe(false);
    end("moved");
    await sent;
    readTasksAgain(queries);
    expect(isOld()).toBe(true);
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
