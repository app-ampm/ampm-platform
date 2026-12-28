import type { FamilyAfterwards, FeedbackRequest } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, PM, SA, startClosing, type ClosingSuite } from "./closing-suite.js";
import { auditsOf, faultsOf, messageOf } from "./functions-suite.js";

const LINK = { url: "https://photos.example.com/whole", note: "The film comes by 28 March" };
const SAID: FeedbackRequest = {
  rating: 4,
  keepDoing: "Showing us every version before anything was built",
  mayQuote: false,
};

/** What a family has once its wedding is over: its photos, and the form that asks how it was (CP-40, CP-41, D-428). */
describe("After the wedding (e2e)", () => {
  let closing: ClosingSuite;

  beforeAll(async () => {
    closing = await startClosing("E2E-After");
  });
  afterAll(async () => closing.day.suite.close());

  const link = (subject: string, projectId: string, gallery: object | null) =>
    closing.day.on(subject, "put", projectId, "/gallery", { gallery });
  const at = (projectId: string, path: string) => `/projects/weddings/${projectId}/${path}`;
  const read = (subject: string, projectId: string) =>
    closing.day.suite.call(subject, "get", at(projectId, "afterwards"));
  const theirs = async (subject: string, projectId: string): Promise<FamilyAfterwards> => {
    const res = await read(subject, projectId);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const tell = (subject: string, projectId: string, body: object = SAID) =>
    closing.day.suite.call(subject, "post", at(projectId, "feedback"), body);
  const setStatus = (projectId: string, status: "live" | "closure") =>
    closing.day.suite.prisma.weddingProject.update({ where: { id: projectId }, data: { status } });

  it("CP-41: shows the family the link the team puts in, and tells them of it once", async () => {
    const { day, family, hanna, told } = closing;
    const projectId = await closing.over("Photos");
    expect(await theirs(family.subject, projectId)).toEqual({
      ...{ gallery: null, feedback: null, isAsked: true },
    });
    expect((await link(hanna.subject, projectId, LINK)).status).toBe(404);
    expect((await link("local:sm", projectId, LINK)).status).toBe(404);
    const http = await link(PM, projectId, { ...LINK, url: "http://photos.example.com" });
    expect(faultsOf(http)).toEqual({ "gallery.url": expect.stringContaining("https://") });

    const res = await link(PM, projectId, LINK);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect((await theirs(family.subject, projectId)).gallery).toEqual(LINK);
    expect(await told("wedding.photos_shared", family.subject, projectId)).toBe(1);

    const other = { url: "https://films.example.com/whole", note: null };
    expect((await link(SA, projectId, other)).body.data).toEqual({ gallery: other });
    expect((await link(SA, projectId, null)).status).toBe(200);
    expect((await theirs(family.subject, projectId)).gallery).toBeNull();
    // It is taken away from the family, and not from AMPM's records.
    const kept = { where: { projectId }, select: { url: true, deletedAt: true } };
    expect(await day.suite.prisma.weddingGallery.findUnique(kept)).toEqual({
      ...{ url: other.url, deletedAt: expect.any(Date) },
    });
    expect((await link(PM, projectId, LINK)).status).toBe(200);
    expect(await told("wedding.photos_shared", family.subject, projectId)).toBe(1);
    expect((await auditsOf(day.suite, projectId)).slice(-3)).toMatchObject([
      { action: "update", beforeJson: LINK, afterJson: other },
      { action: "delete", beforeJson: other, afterJson: null },
      { action: "create", beforeJson: null, afterJson: LINK },
    ]);
  });

  it("CP-40: hears each of the family once, and shows it to those who read it", async () => {
    const { day, family, hanna, told } = closing;
    const projectId = await closing.over("Feedback");
    const second = await day.suite.family("groom", projectId);
    await setStatus(projectId, "live");
    expect((await theirs(family.subject, projectId)).isAsked).toBe(false);
    expect(messageOf(await tell(family.subject, projectId))).toContain("once your wedding is over");
    await setStatus(projectId, "closure");

    expect((await tell(family.subject, projectId, { ...SAID, rating: 6 })).status).toBe(400);
    const [one, again] = await Promise.all([
      tell(family.subject, projectId),
      tell(family.subject, projectId),
    ]);
    expect([one.status, again.status].sort()).toEqual([201, 409]);
    const own = await theirs(family.subject, projectId);
    expect(own).toMatchObject({ feedback: SAID, isAsked: false });
    // One of them has said nothing yet, and is not shown what the other did.
    expect(await theirs(second.subject, projectId)).toMatchObject({
      feedback: null,
      isAsked: true,
    });
    const words = { rating: 5, keepDoing: null, mayQuote: true };
    expect((await tell(second.subject, projectId, words)).status).toBe(201);

    for (const subject of [PM, SA, "local:sm"]) {
      const res = await day.on(subject, "get", projectId, "/feedback");
      expect(res.body.data?.items, subject).toMatchObject([words, SAID]);
    }
    for (const subject of [hanna.subject, FA, "local:vc"]) {
      expect((await day.on(subject, "get", projectId, "/feedback")).status, subject).toBe(404);
    }
    expect(await told("wedding.feedback_given", PM, projectId)).toBe(2);
    expect(await told("wedding.feedback_given", hanna.subject, projectId)).toBe(0);
  });

  it("AC-15.5, AC-32.1: leaves a closed wedding to be read, with the form and a request for help", async () => {
    const { day, family } = closing;
    const { suite } = day;
    const projectId = await closing.over("Closed");
    await closing.approveAccount(projectId);
    await closing.settle(projectId);
    expect((await link(PM, projectId, LINK)).status).toBe(200);
    expect((await closing.move(PM, projectId, "close")).status).toBe(200);

    const wedding = await suite.call(family.subject, "get", `/projects/weddings/${projectId}`);
    const days = await closing.list(PM, projectId);
    expect(wedding.body.data).toMatchObject({
      ...{ status: "closed", closedOn: days.closedOn, readUntil: days.readUntil },
    });
    // Nothing new is put in, but a link that no longer belongs to them can go.
    expect((await link(PM, projectId, { ...LINK, note: null })).status).toBe(409);
    expect((await link(PM, projectId, LINK)).status).toBe(409);
    expect((await link(PM, projectId, null)).status).toBe(200);
    expect((await theirs(family.subject, projectId)).gallery).toBeNull();
    for (const path of ["functions", "designs", "files", "budget", "payments"]) {
      const res = await suite.call(family.subject, "get", at(projectId, path));
      expect(res.status, path).toBe(200);
    }
    const statement = at(projectId, "closing-statement/link");
    expect((await suite.call(family.subject, "post", statement)).status).toBe(201);
    const ask = (requestType: string) => {
      const body = { projectId, requestType, description: "Where is the album?" };
      return suite.call(family.subject, "post", "/client-requests", body);
    };
    expect((await ask("question")).status).toBe(409);
    expect((await ask("support")).status).toBe(201);
    expect((await tell(family.subject, projectId)).status).toBe(201);

    // The day after the last one, none of it is there.
    const clientAccessUntil = new Date(Date.now() - 1000);
    await suite.prisma.weddingProject.update({
      where: { id: projectId },
      data: { clientAccessUntil },
    });
    expect((await read(family.subject, projectId)).status).toBe(404);
    expect((await tell(family.subject, projectId)).status).toBe(404);
  });

  it("isn’t there for anyone else, nor while the wedding day is off", async () => {
    const { day, family } = closing;
    const projectId = await closing.over("Alone");
    const stranger = await day.suite.family("other");
    for (const subject of [stranger.subject, "local:demo", PM]) {
      expect((await read(subject, projectId)).status, subject).toBe(404);
      expect((await tell(subject, projectId)).status, subject).toBe(404);
    }
    const flags = "/admin/configurations/feature.flags";
    const on = { weddings: true, guests: true, wedding_day: true };
    await day.suite.call(SA, "put", flags, { value: { ...on, wedding_day: false } });
    expect((await read(family.subject, projectId)).status).toBe(404);
    expect((await link(PM, projectId, LINK)).status).toBe(404);
    await day.suite.call(SA, "put", flags, { value: on });
  });
});
