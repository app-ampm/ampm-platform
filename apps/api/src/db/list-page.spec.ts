import { describe, expect, it, vi } from "vitest";

import {
  BY_NAME,
  byDay,
  byId,
  byMoment,
  byNumber,
  byWord,
  NEWEST_FIRST,
  readPage,
  thenBy,
  within,
  type Order,
  type PageRead,
} from "./list-page.js";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const at = new Date("2027-01-02T03:04:05.678Z");
const next = new Date("2027-01-02T03:04:05.679Z");

/** What the database is asked for after a page that ended at this row. */
async function restAfter<Row>(order: Order<Row>, row: Row): Promise<PageRead["after"]> {
  const { nextCursor } = await readPage(order, { limit: 1 }, async () => [row, row]);
  const find = vi.fn(async (_page: PageRead): Promise<Row[]> => []);
  await readPage(order, { limit: 1, cursor: nextCursor ?? "" }, find);
  return find.mock.calls[0]?.[0].after ?? {};
}

const refused = (cursor: string, order: Order<never> = NEWEST_FIRST) =>
  expect(readPage(order, { limit: 1, cursor }, async () => [])).rejects.toMatchObject({
    code: "validation_failed",
    details: [{ path: "cursor", message: "That page cursor is not valid" }],
  });
const holding = (...place: unknown[]) => Buffer.from(JSON.stringify(place)).toString("base64url");

describe("a page of a list", () => {
  const rows = [3, 2, 1].map((n) => ({ id: `${ID.slice(0, -1)}${n}`, createdAt: at }));

  it("asks for one more than it shows, and says where the next one starts only when there is one", async () => {
    const find = vi.fn(async (_page: PageRead) => rows);
    const full = await readPage(NEWEST_FIRST, { limit: 2 }, find);
    expect(find).toHaveBeenCalledWith({
      after: {},
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 3,
    });
    expect(full.rows).toEqual(rows.slice(0, 2));
    expect(full.nextCursor).toMatch(/^[\w-]+$/);
    expect(await readPage(NEWEST_FIRST, { limit: 3 }, find)).toEqual({ rows, nextCursor: null });
    expect(await readPage(NEWEST_FIRST, { limit: 3 }, async () => [])).toEqual({
      rows: [],
      nextCursor: null,
    });
  });

  it("goes on after the place itself, so nothing has to stand there any more", async () => {
    expect(await restAfter(NEWEST_FIRST, { id: ID, createdAt: at })).toEqual({
      OR: [
        { AND: [{ createdAt: { lt: at } }] },
        { AND: [{ createdAt: { gte: at, lt: next } }, { id: { lt: ID } }] },
      ],
    });
  });

  it("goes on after a name as it is written, in any script", async () => {
    const name = ' O’Hara "Lake" महल 🎉 ';
    expect(await restAfter(BY_NAME, { id: ID, name })).toEqual({
      OR: [{ AND: [{ name: { gt: name } }] }, { AND: [{ name }, { id: { gt: ID } }] }],
    });
  });
});

describe("what a list is sorted by", () => {
  it("starts after the whole millisecond of a moment, the earliest first", async () => {
    const order = thenBy(byMoment("detectedAt", "asc"), byId("asc"));
    expect(await restAfter(order, { id: ID, detectedAt: at })).toEqual({
      OR: [
        { AND: [{ detectedAt: { gte: next } }] },
        { AND: [{ detectedAt: { gte: at, lt: next } }, { id: { gt: ID } }] },
      ],
    });
  });

  it("puts what has no day after every day, whichever way the days go", async () => {
    const dueDate = new Date("2027-01-02T00:00:00.000Z");
    const order = thenBy(byDay("dueDate", "desc", { nulls: "last" }), byId("desc"));
    expect(order.orderBy[0]).toEqual({ dueDate: { sort: "desc", nulls: "last" } });
    expect(await restAfter(order, { id: ID, dueDate })).toEqual({
      OR: [
        { AND: [{ OR: [{ dueDate: { lt: dueDate } }, { dueDate: null }] }] },
        { AND: [{ dueDate }, { id: { lt: ID } }] },
      ],
    });
    expect(await restAfter(order, { id: ID, dueDate: null })).toEqual({
      OR: [{ AND: [{ dueDate: null }, { id: { lt: ID } }] }],
    });
  });

  it("takes the words in the order they are declared in, or the other way round", async () => {
    const words = ["low", "medium", "high"] as const;
    const up = await restAfter(byWord("priority", words, "asc"), { priority: "medium" });
    const down = await restAfter(byWord("priority", words, "desc"), { priority: "high" });
    expect(up).toEqual({ OR: [{ AND: [{ priority: { in: ["high"] } }] }] });
    expect(down).toEqual({ OR: [{ AND: [{ priority: { in: ["medium", "low"] } }] }] });
  });

  it("reaches into the record a row belongs to", async () => {
    const dateFrom = new Date("2027-01-02T00:00:00.000Z");
    const order = thenBy(within("project", byDay("dateFrom", "desc")), byId("desc"));
    expect(order.orderBy).toEqual([{ project: { dateFrom: "desc" } }, { id: "desc" }]);
    expect(await restAfter(order, { id: ID, project: { dateFrom } })).toEqual({
      OR: [
        { AND: [{ project: { dateFrom: { lt: dateFrom } } }] },
        { AND: [{ project: { dateFrom } }, { id: { lt: ID } }] },
      ],
    });
  });
});

describe("a cursor the list never gave", () => {
  it("is refused when it isn't a place at all", async () => {
    await refused(ID);
    await refused("");
    await refused(holding());
    await refused(holding(at.getTime()));
    await refused(holding(at.getTime(), ID, ID));
    await refused(Buffer.from("null").toString("base64url"));
  });

  it("is refused when a value of it could never have been sorted by", async () => {
    await refused(holding(at.getTime(), "not an id"));
    await refused(holding("yesterday", ID));
    await refused(holding(null, ID));
    await refused(holding(9e15, ID));
    await refused(holding("a null\u0000character", ID), BY_NAME);
    await refused(holding(2 ** 31, ID), thenBy(byNumber("sortOrder"), byId("asc")));
    await refused(holding("urgent"), byWord("priority", ["low", "high"], "asc"));
  });
});
