import type { TaskList } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { dayIn, SA, startTasks, type TasksSuite } from "./tasks-suite.js";

/** The task list goes on where it stood, whatever happened to its tasks between two pages. */
describe("The task list, page by page (e2e)", () => {
  let tasks: TasksSuite;

  beforeAll(async () => {
    tasks = await startTasks("E2E-TaskPages");
  });
  afterAll(async () => tasks.suite.close());

  async function page(wedding: string, query = "", cursor: string | null = null) {
    const from = cursor === null ? "" : `&cursor=${encodeURIComponent(cursor)}`;
    const res = await tasks.at(SA, "get", `?projectId=${wedding}&limit=2${query}${from}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const { items, nextCursor } = res.body.data as TaskList;
    return { items, titles: items.map(({ title }) => title), nextCursor };
  }

  /** Four tasks, due one day after the other. */
  async function four(name: string): Promise<string> {
    const wedding = await tasks.functions.wedding(name);
    for (const [index, title] of ["One", "Two", "Three", "Four"].entries())
      await tasks.give({ title, projectId: wedding, dueDate: dayIn(index + 1) });
    return wedding;
  }

  it("goes on after a task that was done meanwhile", async () => {
    const wedding = await four("Done");
    const first = await page(wedding);
    expect(first.titles).toEqual(["One", "Two"]);
    await tasks.move(SA, first.items[1]?.id ?? "", "completed");
    expect((await page(wedding, "", first.nextCursor)).titles).toEqual(["Three", "Four"]);
  });

  it("goes on after a task that was put off meanwhile", async () => {
    const wedding = await four("Later");
    const first = await page(wedding);
    const { id } = first.items[1] ?? { id: "" };
    const dueDate = dayIn(9);
    const patched = await tasks.at(SA, "patch", `/${id}`, { dueDate });
    expect(patched.status, JSON.stringify(patched.body)).toBe(200);
    expect((await page(wedding, "", first.nextCursor)).titles).toEqual(["Three", "Four"]);
  });

  it("shows each once among all of them, though some change between two pages", async () => {
    const wedding = await four("All");
    const first = await page(wedding, "&state=any");
    // The last of the first page and one that hasn't been shown yet.
    const rows = await tasks.suite.prisma.task.findMany({
      where: { projectId: wedding },
      select: { id: true },
    });
    const unseen = rows.find(({ id }) => first.items.every((item) => item.id !== id));
    for (const id of [first.items[1]?.id, unseen?.id])
      expect((await tasks.move(SA, id ?? "", "in_progress")).status).toBe(200);
    const second = await page(wedding, "&state=any", first.nextCursor);
    expect([...first.titles, ...second.titles].toSorted()).toEqual(["Four", "One", "Three", "Two"]);
    expect(second.nextCursor).toBeNull();
  });

  it("goes through what is closed, the last one first", async () => {
    const wedding = await four("Closed");
    const { items } = await page(wedding, "&state=open");
    const rest = await page(wedding, "&state=open", (await page(wedding)).nextCursor);
    for (const { id } of [...items, ...rest.items]) await tasks.move(SA, id, "completed");
    const first = await page(wedding, "&state=closed");
    const second = await page(wedding, "&state=closed", first.nextCursor);
    expect([...first.titles, ...second.titles]).toEqual(["Four", "Three", "Two", "One"]);
  });

  it("refuses a place it never gave", async () => {
    const wedding = await tasks.functions.wedding("None");
    for (const cursor of ["nonsense", `c.1.${"0".repeat(36)}`]) {
      const res = await tasks.at(SA, "get", `?projectId=${wedding}&cursor=${cursor}`);
      expect(res.status).toBe(400);
    }
  });
});
