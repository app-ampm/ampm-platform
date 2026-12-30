import type { TaskOptions } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { messageOf } from "./functions-suite.js";
import { closedMeanwhile } from "./locks.js";
import { PM, SA, startTasks, type TasksSuite } from "./tasks-suite.js";
import type { Login } from "./weddings-suite.js";

const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);

/** Who reaches which task (permission-matrix §4 and §5.13), and what they do with it. */
describe("Who reaches a task (e2e)", () => {
  let tasks: TasksSuite;
  let wedding: string;
  let other: string;
  let manager: Login;
  let designer: Login;
  let seller: Login;
  let outsider: Login;
  /** On the first wedding, the manager's to do; on the second; and on none, the designer's. */
  let theirs: string;
  let elsewhere: string;
  let own: string;

  beforeAll(async () => {
    tasks = await startTasks("E2E-TaskAccess");
    const { suite, functions } = tasks;
    wedding = await functions.wedding("Kapoor");
    other = await functions.wedding("Shah");
    manager = await suite.staff("manager", "project_manager", wedding);
    designer = await suite.staff("designer", "creative", wedding);
    seller = await suite.staff("seller", "sales");
    outsider = await suite.staff("outsider", "rsvp_team");
    theirs = (await tasks.give({ projectId: wedding, ownerUserId: manager.userId })).id;
    elsewhere = (await tasks.give({ projectId: other })).id;
    own = (await tasks.give({ title: "Your leave form", ownerUserId: designer.userId })).id;
  });
  afterAll(async () => tasks.suite.close());

  const statusOf = async (subject: string, id: string) =>
    (await tasks.at(subject, "get", `/${id}`)).status;

  it("someone on a wedding reaches its tasks and their own, and no others", async () => {
    expect(await statusOf(designer.subject, theirs)).toBe(200);
    expect(await statusOf(designer.subject, own)).toBe(200);
    expect(await statusOf(designer.subject, elsewhere)).toBe(404);
    const titles = await tasks.titles(designer.subject, "limit=50");
    expect(titles.sort()).toEqual(["Confirm the cars", "Your leave form"]);
    expect(await tasks.titles(designer.subject, "who=mine")).toEqual(["Your leave form"]);
    const { weddings } = await tasks.overview(designer.subject);
    expect(weddings).toMatchObject([{ id: wedding, open: 1 }]);
  });

  it("someone on no wedding still sees their own, and nothing else (§4)", async () => {
    expect(await tasks.titles(outsider.subject, "")).toEqual([]);
    const { id } = await tasks.give({ title: "Theirs", ownerUserId: outsider.userId });
    expect(await tasks.titles(outsider.subject, "")).toEqual(["Theirs"]);
    expect(await statusOf(outsider.subject, theirs)).toBe(404);
    expect((await tasks.move(outsider.subject, id, "completed")).status).toBe(200);
  });

  it("Sales reach what they do or gave out, on any wedding, and not their colleagues'", async () => {
    expect(await statusOf(seller.subject, theirs)).toBe(404);
    const gave = await tasks.give(
      { title: "Send the brief", projectId: wedding, ownerUserId: seller.userId },
      seller.subject,
    );
    expect(await tasks.titles(seller.subject, "")).toEqual(["Send the brief"]);
    const removed = await tasks.at(seller.subject, "delete", `/${gave.id}`);
    expect(removed.status, "their role takes none off").toBe(404);
    expect((await tasks.move(seller.subject, gave.id, "cancelled")).status).toBe(200);
  });

  it("a task of a wedding someone has left goes with it, and shows it has nobody", async () => {
    const leaver = await tasks.suite.staff("leaver", "creative", wedding);
    const { id } = await tasks.give({ projectId: wedding, ownerUserId: leaver.userId });
    expect(await statusOf(leaver.subject, id)).toBe(200);
    await tasks.suite.prisma.projectMember.updateMany({
      where: { userId: leaver.userId },
      data: { status: "removed" },
    });
    expect(await statusOf(leaver.subject, id)).toBe(404);
    expect((await tasks.move(leaver.subject, id, "completed")).status).toBe(404);
    expect(await tasks.read(manager.subject, id)).toMatchObject({ isUnattended: true });
    expect(await tasks.read(manager.subject, theirs)).toMatchObject({ isUnattended: false });
  });

  it("no client or demo user reaches any of it", async () => {
    const kiara = await tasks.suite.family("kiara", wedding);
    for (const subject of [kiara.subject, "local:prospect"]) {
      for (const path of ["", "/overview", "/options", `/${theirs}`, `/${theirs}/comments`]) {
        expect([403, 404], `${subject} ${path}`).toContain(
          (await tasks.at(subject, "get", path)).status,
        );
      }
      expect([403, 404]).toContain((await tasks.move(subject, theirs, "completed")).status);
    }
  });

  describe("giving one out", () => {
    const options = async (subject: string, projectId?: string) => {
      const res = await tasks.at(
        subject,
        "get",
        `/options${projectId ? `?projectId=${projectId}` : ""}`,
      );
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return res.body.data as TaskOptions;
    };

    it("a team member gives out on their weddings alone, to those on them", async () => {
      const forTeam = await options(designer.subject, wedding);
      expect(forTeam.weddings).toEqual([{ id: wedding, name: "E2E-TaskAccess Kapoor" }]);
      expect(forTeam.canBeOnNoWedding).toBe(false);
      const team = forTeam.people.filter(({ isOnTeam }) => isOnTeam).map(({ id }) => id);
      expect(team).toEqual(expect.arrayContaining([manager.userId, designer.userId]));
      expect(forTeam.people.map(({ id }) => id)).not.toContain(outsider.userId);
      expect(forTeam.people).toContainEqual(
        expect.objectContaining({ id: seller.userId, isOnTeam: false }),
      );

      const body = { title: "x", ownerUserId: designer.userId };
      const none = await tasks.at(designer.subject, "post", "", body);
      expect(none.body.error.details[0].path).toBe("projectId");
      const notOnIt = await tasks.at(designer.subject, "post", "", { ...body, projectId: other });
      expect(notOnIt.status).toBe(404);
      expect((await tasks.at(designer.subject, "get", `/options?projectId=${other}`)).status).toBe(
        404,
      );
    });

    it("Sales give them out on any wedding or none, and are not shown who else is on it", async () => {
      const forSales = await options(seller.subject, wedding);
      expect(forSales.canBeOnNoWedding).toBe(true);
      expect(forSales.weddings.map(({ id }) => id)).toEqual(
        expect.arrayContaining([wedding, other]),
      );
      const ids = forSales.people.map(({ id }) => id);
      expect(ids).not.toContain(designer.userId);
      const anyone = await options(seller.subject);
      expect(anyone.people.map(({ id }) => id)).toContain(outsider.userId);
    });

    it("refuses someone whose account is switched off", async () => {
      const gone = await tasks.suite.staff("gone", "creative", wedding);
      await tasks.suite.prisma.user.update({
        where: { id: gone.userId },
        data: { status: "disabled" },
      });
      const { people } = await options(SA, wedding);
      expect(people.map(({ id }) => id)).not.toContain(gone.userId);
    });
  });

  describe("the talk about it and its files", () => {
    it("is the talk of those who can open the task, oldest first", async () => {
      const say = (subject: string, body: string) =>
        tasks.at(subject, "post", `/${theirs}/comments`, { body });
      expect((await say(designer.subject, "Which gate?")).status).toBe(201);
      expect((await say(manager.subject, "The north one")).status).toBe(201);
      expect((await say(outsider.subject, "Me too")).status).toBe(404);
      const { body } = await tasks.at(designer.subject, "get", `/${theirs}/comments`);
      expect(body.data.items).toMatchObject([
        { body: "Which gate?", author: { id: designer.userId } },
        { body: "The north one", author: { id: manager.userId } },
      ]);
      expect(body.data.items[0].author).not.toHaveProperty("email");
    });

    it("keeps files for the team, taken off by whoever added them or runs the wedding", async () => {
      const added = await tasks.upload(designer.subject, theirs, "Car list", PDF);
      expect(added.status, JSON.stringify(added.body)).toBe(201);
      const [file] = added.body.data.files;
      expect(file).toMatchObject({ title: "Car list", mimeType: "application/pdf" });
      const link = `/${theirs}/files/${file.id}/link`;
      expect((await tasks.at(manager.subject, "post", link)).body.data.url).toBeTruthy();
      expect((await tasks.at(outsider.subject, "post", link)).status).toBe(404);
      expect((await tasks.at(SA, "post", `/${own}/files/${file.id}/link`)).status).toBe(404);
      const stored = await tasks.suite.prisma.document.findUniqueOrThrow({
        where: { id: file.id },
      });
      expect(stored).toMatchObject({ visibility: "internal", projectId: wedding });

      const driver = await tasks.suite.staff("driver", "hospitality", wedding);
      const off = `/${theirs}/files/${file.id}`;
      expect((await tasks.at(driver.subject, "delete", off)).status).toBe(403);
      expect((await tasks.at(manager.subject, "delete", off)).body.data.files).toEqual([]);
      const refused = await tasks.upload(designer.subject, theirs, "x", Buffer.from("MZ not it"));
      expect(refused.status).toBeGreaterThanOrEqual(400);
      expect((await tasks.upload(outsider.subject, theirs, "x", PDF)).status).toBe(404);
    });

    it("keeps its files as they are when the wedding is closed meanwhile", async () => {
      const { functions, suite, upload } = tasks;
      const over = await functions.wedding("Closing now");
      const { id } = await tasks.give({ projectId: over });
      const added = await upload(SA, id, "Car list", PDF);
      const [file] = added.body.data.files;
      const off = await closedMeanwhile(suite.prisma, over, () =>
        tasks.at(SA, "delete", `/${id}/files/${file.id}`),
      );
      expect([off.status, messageOf(off)]).toEqual([409, "This wedding is closed"]);
      const open = { status: "planning", closedAt: null } as const;
      await suite.prisma.weddingProject.update({ where: { id: over }, data: open });
      const late = await closedMeanwhile(suite.prisma, over, () => upload(SA, id, "x", PDF));
      expect(late.status).toBe(409);
      expect((await tasks.read(SA, id)).files).toMatchObject([{ id: file.id }]);
    });
  });

  describe("what people are told", () => {
    it("tells whoever is given one, and never someone of what they did themselves", async () => {
      expect(await tasks.heard(manager.userId, theirs)).toContain("task.given");
      const mine = await tasks.give(
        { projectId: wedding, ownerUserId: manager.userId },
        manager.subject,
      );
      expect(await tasks.heard(manager.userId, mine.id)).toEqual([]);
      const body = { ownerUserId: designer.userId };
      await tasks.at(manager.subject, "patch", `/${mine.id}`, body);
      expect(await tasks.heard(designer.userId, mine.id)).toEqual(["task.given"]);
    });

    it("tells whoever gave it and whoever runs the wedding that it is stuck", async () => {
      const { id } = await tasks.give(
        { projectId: wedding, ownerUserId: designer.userId },
        manager.subject,
      );
      await tasks.move(designer.subject, id, "blocked", "No answer from the garage");
      expect(await tasks.heard(manager.userId, id)).toEqual(["task.stuck"]);
      expect(await tasks.heard(await tasks.suite.userId(PM), id)).toEqual(["task.stuck"]);
      expect(await tasks.heard(designer.userId, id)).toEqual(["task.given"]);
    });

    it("tells whoever waited once the last thing is done, and of a comment", async () => {
      const give = (ownerUserId: string) =>
        tasks.give({ projectId: wedding, ownerUserId }, manager.subject);
      const print = await give(designer.userId);
      const [proof, paper] = [await give(manager.userId), await give(manager.userId)];
      for (const { id } of [proof, paper]) {
        await tasks.at(manager.subject, "post", `/${print.id}/waits-for`, { taskId: id });
      }
      await tasks.move(manager.subject, proof.id, "completed");
      expect(await tasks.heard(designer.userId, print.id)).toEqual(["task.given"]);
      await tasks.move(manager.subject, paper.id, "completed");
      expect(await tasks.heard(designer.userId, print.id)).toEqual(["task.given", "task.ready"]);
      await tasks.at(manager.subject, "post", `/${print.id}/comments`, { body: "Go" });
      expect(await tasks.heard(designer.userId, print.id)).toEqual([
        "task.given",
        "task.ready",
        "task.comment",
      ]);
    });
  });
});
