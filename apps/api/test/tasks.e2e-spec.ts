import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, NOBODY } from "./functions-suite.js";
import { dayIn, PM, SA, startTasks, type TasksSuite } from "./tasks-suite.js";

/** Giving tasks out, finding them and keeping them right (TW-70, TW-71, slice 2c). */
describe("The team's tasks (e2e)", () => {
  let tasks: TasksSuite;
  let wedding: string;
  let other: string;

  beforeAll(async () => {
    tasks = await startTasks("E2E-Tasks");
    wedding = await tasks.functions.wedding("Kapoor");
    other = await tasks.functions.wedding("Shah");
  });
  afterAll(async () => tasks.suite.close());

  describe("the board", () => {
    beforeAll(async () => {
      const give = (title: string, extra: object) =>
        tasks.give({ title, projectId: wedding, ...extra });
      await give("No day, urgent", { priority: "urgent" });
      await give("No day", {});
      await give("Today, no time", { dueDate: dayIn(0) });
      await give("Today at 14:00", { dueDate: dayIn(0), dueTime: "14:00" });
      await give("Today at 9:30", { dueDate: dayIn(0), dueTime: "09:30" });
      await give("In seven days", { dueDate: dayIn(7) });
      await give("In eight days", { dueDate: dayIn(8) });
      await tasks.give({ title: "Shah's", projectId: other, dueDate: dayIn(2) });
      // A day that has passed can't be given, so one that is late was given earlier.
      const late = await give("Late", { dueDate: dayIn(1) });
      const dueDate = new Date(`${dayIn(-2)}T00:00:00.000Z`);
      await tasks.suite.prisma.task.update({ where: { id: late.id }, data: { dueDate } });
    });

    const inOrder = [
      "Late",
      "Today at 9:30",
      "Today at 14:00",
      "Today, no time",
      "In seven days",
      "In eight days",
      "No day, urgent",
      "No day",
    ];

    it("lists what is open by the day and time it is due, and what has no day last", async () => {
      expect(await tasks.titles(SA, `projectId=${wedding}`)).toEqual(inOrder);
    });

    it("goes through all of them page by page, across the ones with no day or time", async () => {
      const seen: string[] = [];
      let cursor = "";
      do {
        const query = `?projectId=${wedding}&limit=1${cursor ? `&cursor=${cursor}` : ""}`;
        const { data } = (await tasks.at(SA, "get", query)).body;
        seen.push(...data.items.map(({ title }: { title: string }) => title));
        cursor = data.nextCursor ?? "";
      } while (cursor && seen.length < 20);
      expect(seen).toEqual(inOrder);
    });

    it("groups them by India's days", async () => {
      const when = (name: string) => tasks.titles(SA, `projectId=${wedding}&when=${name}`);
      expect(await when("late")).toEqual(["Late"]);
      expect(await when("today")).toEqual(["Today at 9:30", "Today at 14:00", "Today, no time"]);
      expect(await when("due")).toEqual(inOrder.slice(0, 4));
      expect(await when("week")).toEqual(["In seven days"]);
      expect(await when("later")).toEqual(["In eight days"]);
      expect(await when("undated")).toEqual(["No day, urgent", "No day"]);
    });

    it("counts them by those days, and every wedding whichever is asked about", async () => {
      const { counts, weddings } = await tasks.overview(SA, `projectId=${wedding}`);
      expect(counts).toEqual({ late: 1, today: 3, week: 1, later: 1, undated: 2 });
      const ours = weddings.filter(({ id }) => id === wedding || id === other);
      expect(ours).toEqual([
        { id: wedding, name: "E2E-Tasks Kapoor", open: 8, late: 1 },
        { id: other, name: "E2E-Tasks Shah", open: 1, late: 0 },
      ]);
      const mine = await tasks.overview(SA, `projectId=${wedding}&who=mine`);
      expect(mine.counts).toEqual({ late: 0, today: 0, week: 0, later: 0, undated: 0 });
    });

    it("finds one by its own words, its wedding's or who does it", async () => {
      expect(await tasks.titles(SA, "q=seven%20days")).toEqual(["In seven days"]);
      expect(await tasks.titles(SA, "q=tasks%20shah")).toEqual(["Shah's"]);
      const { name } = await tasks.suite.prisma.user.findUniqueOrThrow({
        where: { identitySubject: PM },
      });
      const byOwner = `projectId=${wedding}&q=${encodeURIComponent(name)}`;
      expect(await tasks.titles(SA, byOwner)).toHaveLength(8);
    });

    it("keeps what is done apart, the latest first", async () => {
      const [first, second] = [
        await tasks.give({ title: "Done first", projectId: other }),
        await tasks.give({ title: "Cancelled after", projectId: other }),
      ];
      await tasks.move(PM, first.id, "completed");
      await tasks.move(SA, second.id, "cancelled");
      const closed = `projectId=${other}&state=closed`;
      expect(await tasks.titles(SA, closed)).toEqual(["Cancelled after", "Done first"]);
      expect(await tasks.titles(SA, `projectId=${other}`)).toEqual(["Shah's"]);
    });
  });

  describe("giving one out", () => {
    it("answers with the whole task, and the audit keeps who gave it", async () => {
      const sangeet = await tasks.functions.add(wedding);
      const given = await tasks.give({
        projectId: wedding,
        functionId: sangeet.id,
        description: "Six cars, from the airport",
        dueDate: dayIn(3),
        dueTime: "18:00",
        priority: "high",
      });
      expect(given).toMatchObject({
        title: "Confirm the cars",
        status: "not_started",
        priority: "high",
        dueDate: dayIn(3),
        dueTime: "18:00",
        isUnattended: false,
        wedding: { id: wedding },
        function: { id: sangeet.id, name: "Sangeet", typeKey: "sangeet" },
        steps: [],
        links: { waitsFor: [], holdsUp: [] },
        files: [],
        closedAt: null,
      });
      const [made] = await auditsOf(tasks.suite, given.id);
      expect(made).toMatchObject({ action: "create", projectId: wedding });
    });

    it("may be on no wedding at all", async () => {
      const given = await tasks.give({ title: "Renew the licence" });
      expect(given).toMatchObject({ wedding: null, function: null });
    });

    it.each([
      ["a day that has passed", { dueDate: dayIn(-1) }, "dueDate"],
      ["a time with no day", { dueTime: "10:00" }, "dueDate"],
      ["a function with no wedding", { functionId: NOBODY }, "projectId"],
      ["someone who is not there", { ownerUserId: NOBODY }, "ownerUserId"],
    ])("refuses %s, on its field", async (_what, extra, field) => {
      const body = { title: "x", ownerUserId: await tasks.suite.userId(PM), ...extra };
      const refused = await tasks.at(SA, "post", "", body);
      expect(Object.keys(faultsOf(refused))).toEqual([field]);
    });

    it("refuses another wedding's function, one of the family, and staff who are not on the wedding", async () => {
      const theirs = await tasks.functions.add(other);
      const { userId: kiara } = await tasks.suite.family("kiara", wedding);
      const { userId: designer } = await tasks.suite.staff("designer", "creative", other);
      const give = async (extra: object) =>
        faultsOf(
          await tasks.at(SA, "post", "", {
            title: "x",
            projectId: wedding,
            ownerUserId: await tasks.suite.userId(PM),
            ...extra,
          }),
        );
      expect(await give({ functionId: theirs.id })).toHaveProperty("functionId");
      expect(await give({ ownerUserId: kiara })).toHaveProperty("ownerUserId");
      expect(await give({ ownerUserId: designer })).toHaveProperty("ownerUserId");
    });

    it("answers a wedding that is not there with a 404", async () => {
      const body = { title: "x", projectId: NOBODY, ownerUserId: await tasks.suite.userId(PM) };
      expect((await tasks.at(SA, "post", "", body)).status).toBe(404);
    });
  });

  describe("putting one right", () => {
    let id: string;
    beforeEach(async () => {
      id = (await tasks.give({ projectId: wedding, dueDate: dayIn(4), dueTime: "10:00" })).id;
    });

    it("changes only what is sent, and the audit keeps only that", async () => {
      const res = await tasks.at(SA, "patch", `/${id}`, { title: "Confirm six cars" });
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ title: "Confirm six cars", dueTime: "10:00" });
      const [, edit] = await auditsOf(tasks.suite, id);
      expect(edit).toMatchObject({
        action: "update",
        beforeJson: { title: "Confirm the cars" },
        afterJson: { title: "Confirm six cars" },
      });
      await tasks.at(SA, "patch", `/${id}`, { title: "Confirm six cars" });
      expect(await auditsOf(tasks.suite, id)).toHaveLength(2);
    });

    it("takes the time off with the day, and refuses a time without one", async () => {
      const res = await tasks.at(SA, "patch", `/${id}`, { dueDate: null });
      expect(res.body.data).toMatchObject({ dueDate: null, dueTime: null });
      const refused = await tasks.at(SA, "patch", `/${id}`, { dueTime: "11:00" });
      expect(faultsOf(refused)).toEqual({ dueDate: "Choose a day too" });
    });

    it("refuses a new day that has passed, and lets a late task be renamed", async () => {
      const refused = await tasks.at(SA, "patch", `/${id}`, { dueDate: dayIn(-1) });
      expect(faultsOf(refused)).toHaveProperty("dueDate");
      const dueDate = new Date(`${dayIn(-3)}T00:00:00.000Z`);
      await tasks.suite.prisma.task.update({ where: { id }, data: { dueDate } });
      expect((await tasks.at(SA, "patch", `/${id}`, { title: "Late cars" })).status).toBe(200);
    });

    it("changes nothing of a task that is done", async () => {
      await tasks.move(PM, id, "completed");
      expect((await tasks.at(SA, "patch", `/${id}`, { title: "x" })).status).toBe(409);
      expect((await tasks.at(SA, "post", `/${id}/steps`, { title: "x" })).status).toBe(409);
    });

    it("takes off one given by mistake, and keeps one that was started", async () => {
      const { subject } = await tasks.suite.staff("away", "project_manager", other);
      expect((await tasks.at(subject, "delete", `/${id}`)).status, "not theirs").toBe(404);
      expect((await tasks.at(SA, "delete", `/${id}`)).body.data).toEqual({ id });
      expect((await tasks.at(SA, "get", `/${id}`)).status).toBe(404);
      const started = await tasks.give({ projectId: wedding });
      await tasks.move(SA, started.id, "in_progress");
      expect((await tasks.at(SA, "delete", `/${started.id}`)).status).toBe(409);
    });
  });

  describe("its steps", () => {
    it("adds, ticks, renames and takes them off, in the order they were written", async () => {
      const { id } = await tasks.give({ projectId: wedding });
      const step = (method: "post" | "patch" | "delete", path: string, body?: object) =>
        tasks.at(SA, method, `/${id}/steps${path}`, body);
      await step("post", "", { title: "Ring the garage", dueDate: dayIn(1) });
      const two = await step("post", "", { title: "Send the list" });
      expect(two.status).toBe(201);
      const [ring, send] = two.body.data.steps;
      expect([ring.title, send.title]).toEqual(["Ring the garage", "Send the list"]);
      const ticked = await step("patch", `/${ring.id}`, { isDone: true });
      expect(ticked.body.data.steps[0]).toMatchObject({ isDone: true, dueDate: dayIn(1) });
      const [listed] = (await tasks.at(SA, "get", `?q=confirm&projectId=${wedding}`)).body.data
        .items as { id: string; steps: object }[];
      expect(listed).toBeDefined();
      const undone = await step("patch", `/${ring.id}`, { isDone: false, title: "Ring them" });
      expect(undone.body.data.steps[0]).toMatchObject({ isDone: false, title: "Ring them" });
      const left = await step("delete", `/${ring.id}`);
      expect(left.body.data.steps).toMatchObject([{ title: "Send the list" }]);
      expect((await step("patch", `/${ring.id}`, { isDone: true })).status).toBe(404);
    });
  });

  it("is not there while weddings are switched off", async () => {
    await tasks.suite.switchTo(false);
    try {
      expect((await tasks.at(SA, "get")).status).toBe(404);
      expect((await tasks.at(SA, "get", "/overview")).status).toBe(404);
    } finally {
      await tasks.suite.switchTo(true);
    }
  });
});
