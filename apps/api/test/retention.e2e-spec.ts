import { addDays, monthsAfter } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  RESTRICTED_STORE,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from "../src/storage/storage.types.js";
import { auditsOf, NOBODY } from "./functions-suite.js";
import type { KnownHome } from "./guest-data-suite.js";
import { PM, SA, TODAY, type IdentityScene } from "./identity-suite.js";
import { LONG_AGO, startRetention, type RetentionSuite } from "./retention-suite.js";
import { weddingFilesOn } from "./wedding-files-suite.js";

const WORD = "Thistlewood";
const PROSPECT = "Bramblewick Hale";

/**
 * AC-15.8 and AC-27.3, D-395: what AMPM has kept long enough is proposed to a Super Admin, and goes on their yes alone.
 * Every person in it is invented.
 */
describe("What was kept long enough (e2e)", () => {
  let old: RetentionSuite;
  /** A wedding of more than a year ago, and one whose guests left 25 days ago. */
  let home: KnownHome;
  let recent: IdentityScene;
  let documentId: string;

  beforeAll(async () => {
    old = await startRetention("E2E-Retention");
    home = await old.data.known(WORD);
    await old.ended(home.wedding.id, LONG_AGO.wedding);
    recent = await old.data.identity.scene();
    documentId = await recent.kept();
    await old.ended(recent.id, addDays(TODAY, -25));
  });
  afterAll(() => old.close());

  const suite = () => old.data.identity.rooming.suite;
  const files = async () => (await old.data.identity.files()).restricted.length;
  const headcount = async (id: string) =>
    (await old.data.identity.rooming.on(SA, "get", id, "/guests/headcount")).body.data;
  const kinds = async (id: string) => (await old.waiting(id)).map(({ kind }) => kind).toSorted();
  const idOf = async (id: string, kind: string) =>
    (await old.waiting(id)).find((row) => row.kind === kind)?.id ?? NOBODY;

  it("is the Super Admin's alone", async () => {
    const { rsvp, hospitality } = old.data.identity.rooming;
    for (const subject of [PM, "local:sm", rsvp.subject, hospitality.subject]) {
      const refused = [
        await old.list(subject),
        await old.approve([NOBODY], subject),
        await old.keep([NOBODY], {}, subject),
      ].map(({ status }) => status);
      expect(refused, subject).toEqual([404, 404, 404]);
    }
  });

  it("proposes what is due and deletes none of it, and tells the Super Admins once", async () => {
    const before = await files();
    const { proposed } = await old.look();
    expect(proposed).toBeGreaterThanOrEqual(3);
    const [identity, guests] = (await old.waiting(home.wedding.id)).toSorted((one, other) =>
      other.kind.localeCompare(one.kind),
    );
    expect(identity).toMatchObject({
      ...{ kind: "identity_documents", count: 3, isLate: true, kept: null },
      ...{ subject: expect.any(String), goesOn: addDays(LONG_AGO.wedding, 30) },
    });
    expect(guests).toMatchObject({ kind: "guests", count: 4, isLate: true });
    // Its guests stay for a year; their documents go in five days, and AMPM is asked in time.
    expect(await old.waiting(recent.id)).toMatchObject([
      { kind: "identity_documents", count: 1, isLate: false, goesOn: addDays(TODAY, 5) },
    ]);
    expect(await files()).toBe(before);
    expect((await old.data.found(WORD)).length).toBe(2);
    const told = await old.told("retention.due");
    expect(told).toBeGreaterThan(0);

    expect((await old.look()).proposed).toBe(0);
    expect(await old.told("retention.due")).toBe(told);
    expect(await old.told("retention.late")).toBe(0);
  });

  it("AC-27.3: never proposes the guests of a demo wedding, however long ago it was", async () => {
    const sample = await old.data.identity.scene();
    await old.ended(sample.id, LONG_AGO.wedding);
    const isDemo = (value: boolean) =>
      suite().prisma.weddingProject.update({
        where: { id: sample.id },
        data: { isDemo: value },
      });
    await isDemo(true);
    await old.look();
    expect(await old.waiting(sample.id)).toEqual([]);
    await isDemo(false);
    await old.look();
    expect(await kinds(sample.id)).toEqual(["guests"]);
  });

  it("reminds them of the late ones a week later", async () => {
    await old.look(new Date(Date.now() + 8 * 24 * 60 * 60 * 1000));
    expect(await old.told("retention.late")).toBeGreaterThan(0);
  });

  it("follows the rooms: whoever leaves later is asked about later", async () => {
    const stored = () =>
      suite().prisma.identityDocument.findUniqueOrThrow({
        where: { id: documentId },
        select: { retentionUntil: true },
      });
    expect((await stored()).retentionUntil).toEqual(new Date(addDays(TODAY, 5)));
    await recent.sleeps(recent.guestId, addDays(TODAY, -2));
    await old.look();
    expect((await stored()).retentionUntil).toEqual(new Date(addDays(TODAY, 30)));
    expect(await old.waiting(recent.id)).toEqual([]);
    expect((await old.approve([await idOf(recent.id, "identity_documents")])).body.data).toEqual({
      items: [{ id: NOBODY, outcome: "skipped", count: 0 }],
    });
  });

  it("keeps something longer for a reason, and asks again after that day", async () => {
    const id = await idOf(home.wedding.id, "guests");
    expect((await old.keep([id], { reason: "  " })).status).toBe(400);
    expect((await old.keep([id], { days: 4000 })).status).toBe(400);
    const res = await old.keep([id]);
    expect(res.body.data).toEqual({ items: [{ id, outcome: "kept", count: 4 }] });
    const until = addDays(TODAY, 90);
    const kept = { until, reason: "The hotel asked us to wait", by: expect.any(String) };
    await old.look();
    expect((await old.waiting(home.wedding.id)).find((row) => row.id === id)).toMatchObject({
      kept,
    });
    expect((await auditsOf(suite(), id)).at(-1)).toMatchObject({
      action: "update",
      projectId: home.wedding.id,
      afterJson: { goes: false, until, retention: "guests" },
    });
    expect((await old.data.found(WORD)).length).toBe(2);

    await old.look(new Date(Date.now() + 91 * 24 * 60 * 60 * 1000));
    const again = await suite().prisma.retentionProposal.findMany({
      where: { projectId: home.wedding.id, kind: "guests" },
      orderBy: { createdAt: "asc" },
      select: { status: true },
    });
    expect(again).toEqual([{ status: "kept" }, { status: "open" }]);
  });

  it("carries out a yes that was cut off, without asking again", async () => {
    const id = await idOf(home.wedding.id, "identity_documents");
    const store = suite().app.get<StorageAdapter>(RESTRICTED_STORE);
    const away = vi.spyOn(store, "deleteObject").mockRejectedValue(new Error("the disk is away"));
    expect(await old.cleared([id])).toEqual([{ id, outcome: "failed", count: 0 }]);
    expect(await old.look()).toMatchObject({ unfinished: 1 });
    away.mockRestore();
    const { prisma } = suite();
    const its = { where: { projectId: home.wedding.id, erasedAt: null } };
    expect(await prisma.identityDocument.count(its)).toBe(3);
    // The yes stands, so it is still there to be pressed again, and cannot be taken for one to keep.
    expect(await old.waiting(home.wedding.id)).toContainEqual(
      expect.objectContaining({ kind: "identity_documents", isGoing: true, kept: null }),
    );
    expect((await old.keep([id])).body.data.items).toMatchObject([{ outcome: "skipped" }]);

    const before = await files();
    expect(await old.look()).toMatchObject({ unfinished: 0 });
    expect(await prisma.identityDocument.count(its)).toBe(0);
    expect(await files()).toBe(before - 3);
    const rows = await prisma.identityDocument.findMany({
      where: { projectId: home.wedding.id },
      select: { fileDocumentId: true, reference: true },
    });
    const emptied = { fileDocumentId: null, reference: "XXXX" };
    expect(rows).toEqual([emptied, emptied, emptied]);
    expect(await kinds(home.wedding.id)).not.toContain("identity_documents");
    const agreed = (await auditsOf(suite(), id)).filter(({ action }) => action === "approve");
    expect(agreed).toHaveLength(1);
    expect(agreed[0]).toMatchObject({ afterJson: { goes: true, items: 3 } });
    // Her name on the list is no part of it.
    expect((await old.data.found(WORD)).length).toBe(2);
  });

  it("clears the guests of a wedding: the numbers stay, and nobody's name does", async () => {
    const { id: projectId } = home.wedding;
    const { prisma } = suite();
    const list = { type: "guest_list", title: `The ${WORD}s` };
    const { id: fileId } = await weddingFilesOn(suite()).add(PM, projectId, list);
    const photoId = await old.besideTheList(projectId, WORD);
    const { storageKey } = await prisma.mediaAsset.findUniqueOrThrow({ where: { id: photoId } });
    const before = await headcount(projectId);
    const id = await idOf(projectId, "guests");
    expect(await old.cleared([id])).toEqual([{ id, outcome: "cleared", count: 4 }]);
    expect(await headcount(projectId)).toEqual(before);
    expect(await old.data.tablesWith(WORD)).toEqual([]);
    expect(await old.data.tablesWith("98200555")).toEqual([]);
    const file = await prisma.document.findUniqueOrThrow({ where: { id: fileId } });
    expect(file).toMatchObject({ title: "Guest list", deletedAt: expect.any(Date) });
    const store = suite().app.get<StorageAdapter>(STORAGE_ADAPTER);
    for (const key of [file.storageKey, storageKey]) {
      await expect(store.getObject(key)).rejects.toThrow();
    }
    // What went wrong is still counted, by its kind and by how bad it was.
    const incident = await prisma.incident.findFirstOrThrow({ where: { projectId } });
    expect(incident).toMatchObject({ category: "medical", severity: "critical", title: "Erased" });
    const where = { projectId, erasedAt: null };
    expect(await prisma.guest.count({ where })).toBe(0);
    expect(await prisma.familyGroup.count({ where })).toBe(0);
    // Not even the one that was kept until a later day needs an answer now.
    expect(await old.waiting(projectId)).toEqual([]);
    expect(await old.cleared([id])).toEqual([{ id, outcome: "skipped", count: 0 }]);
    // The guests of the other wedding are all there.
    expect(await prisma.guest.count({ where: { ...where, projectId: recent.id } })).toBe(2);
  });

  it("asks again about a wedding whose guests are gone, once something else names one", async () => {
    const { id: projectId } = home.wedding;
    await old.look();
    expect(await old.waiting(projectId)).toEqual([]);
    await old.besideTheList(projectId, WORD);
    await old.look();
    const [asked] = await old.waiting(projectId);
    expect(asked).toMatchObject({ kind: "guests", count: 0, isLate: true });
    const id = asked?.id ?? NOBODY;
    expect(await old.cleared([id])).toEqual([{ id, outcome: "cleared", count: 4 }]);
    expect(await old.data.tablesWith(WORD)).toEqual([]);
    await old.look();
    expect(await old.waiting(projectId)).toEqual([]);
    const [event] = (await auditsOf(suite(), projectId)).slice(-1);
    expect(event).toMatchObject({
      action: "delete",
      afterJson: { erased: true, reason: "retention", besideTheList: 4 },
    });
  });

  it("counts a wedding's guests from the day it was closed (D-429)", async () => {
    const { prisma, call } = suite();
    const keptFor = (guestMonths: number) =>
      call(SA, "put", "/admin/configurations/retention.periods", { value: { guestMonths } });
    const closedOn = (day: string) =>
      prisma.weddingProject.update({
        where: { id: recent.id },
        data: { status: "closed", closedAt: new Date(`${day}T06:00:00.000Z`) },
      });
    const theirs = async () =>
      (await old.waiting(recent.id)).filter(({ kind }) => kind === "guests");
    try {
      expect((await keptFor(1)).status).toBe(200);
      // Its last day is longer ago than that, and nobody has closed it.
      await old.ended(recent.id, addDays(TODAY, -100));
      await old.look();
      expect(await theirs()).toEqual([]);
      await closedOn(addDays(TODAY, -20));
      await old.look();
      expect(await theirs()).toEqual([]);
      const day = addDays(TODAY, -40);
      await closedOn(day);
      await old.look();
      expect(await theirs()).toMatchObject([{ goesOn: monthsAfter(day, 1), isLate: true }]);
    } finally {
      expect((await keptFor(12)).status).toBe(200);
    }
  });

  it("clears an enquiry that came to nothing, with its demo login, and still counts it", async () => {
    const { prisma } = suite();
    const { id: leadId, loginId } = await old.oldLead(PROSPECT, LONG_AGO.lead);
    const young = await old.oldLead("Marchbanks Lowe", addDays(TODAY, -30));
    await old.look();
    const [waiting] = await old.waiting(leadId);
    expect(waiting).toMatchObject({ kind: "leads", subject: PROSPECT, count: 1, isLate: true });
    expect(await old.waiting(young.id)).toEqual([]);

    const open = await suite().call(SA, "get", `/crm/leads/${leadId}`);
    expect(open.status).toBe(200);
    expect(await old.cleared([waiting?.id ?? ""])).toMatchObject([{ outcome: "cleared" }]);
    expect(await old.data.tablesWith(PROSPECT)).toEqual([]);
    expect(await old.data.tablesWith("bramblewick")).toEqual([]);
    expect((await suite().call(SA, "get", `/crm/leads/${leadId}`)).status).toBe(404);
    expect(await prisma.lead.findUniqueOrThrow({ where: { id: leadId } })).toMatchObject({
      ...{ status: "closed", name: "Erased", guestEstimate: 200, phone: null },
    });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: loginId } })).toMatchObject({
      ...{ status: "disabled", name: "Erased", phone: null },
    });
  });

  it("writes down when an enquiry is closed", async () => {
    const { prisma } = suite();
    const lead = await old.oldLead("Winterbourne Ash", TODAY);
    await prisma.lead.update({
      where: { id: lead.id },
      data: { status: "contacted", closedAt: null },
    });
    const sent = { status: "closed", closedReason: "Chose another planner" };
    const res = await suite().call("local:sm", "patch", `/crm/leads/${lead.id}`, sent);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const { closedAt } = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(closedAt?.toISOString().slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));
  });
});
