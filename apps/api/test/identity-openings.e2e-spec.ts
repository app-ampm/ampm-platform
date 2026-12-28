import { addDays, type OpenedIdentityDocument } from "@ampm/core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import {
  PASSPORT,
  PM,
  SA,
  startIdentity,
  TODAY,
  type IdentityScene,
  type IdentitySuite,
} from "./identity-suite.js";

const REASON = "The hotel asked for it at the desk";

/**
 * Opening a guest's identity document (AC-12.10, permission-matrix §5.10 and P-5, D-392): who may and when, what is
 * written down, and whom it tells.
 */
describe("Opening an identity document (e2e)", () => {
  let identity: IdentitySuite;
  let at: IdentityScene;
  const prisma = () => identity.rooming.suite.prisma;

  beforeAll(async () => (identity = await startIdentity("E2E-IdentityOpen")));
  beforeEach(async () => (at = await identity.scene()));
  afterEach(() => identity.rooming.guestList(true));
  afterAll(async () => identity.close());

  it("shows what it is, with a link that works once, and writes down who opened it", async () => {
    const id = await at.kept();
    const res = await at.open(identity.given.subject, id);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    const opened: OpenedIdentityDocument = res.body.data;
    expect(opened).toMatchObject({
      reference: "A123",
      issuingCountry: "India",
      expiresOn: PASSPORT.expiresOn,
      isPicture: true,
    });
    const lasts = Date.parse(opened.link.expiresAt) - Date.now();
    expect(lasts).toBeLessThanOrEqual(5 * 60 * 1000);
    const file = await identity.follow(opened);
    expect(file.status).toBe(200);
    expect(file.headers["content-type"]).toBe("image/jpeg");
    expect((await identity.follow(opened)).status).toBe(404);
    const after = { guestId: at.guestId, way: "granted", reason: null };
    expect(await identity.reads(id)).toEqual([
      { actorUserId: identity.given.userId, projectId: at.id, afterJson: after },
    ]);
  });

  it("tells every Super Admin each time, in the app and with no name", async () => {
    const id = await at.kept();
    const admin = await identity.rooming.suite.userId(SA);
    await at.open(identity.given.subject, id);
    await at.open(identity.given.subject, id);
    const told = await prisma().notification.findMany({
      where: { templateKey: "identity.opened", entityId: at.id, recipientId: admin },
      select: { recipientId: true, channel: true, entityType: true },
    });
    expect(told).toEqual([
      { recipientId: admin, channel: "in_app", entityType: "wedding_project" },
      { recipientId: admin, channel: "in_app", entityType: "wedding_project" },
    ]);
  });

  it("is the Super Admin's only with a reason, which stays with the event", async () => {
    const id = await at.kept();
    expect((await at.listed(SA)).body.data).toMatchObject({
      canAdd: false,
      items: [{ id, way: "break_glass" }],
    });
    const refused = await at.open(SA, id);
    expect(refused.status).toBe(400);
    expect(refused.body.error.details).toMatchObject([{ path: "reason" }]);
    expect(await identity.reads(id)).toEqual([]);
    expect((await at.open(SA, id, REASON)).status).toBe(200);
    expect(await identity.reads(id)).toMatchObject([
      { afterJson: { way: "break_glass", reason: REASON } },
    ]);
    // They are told of their own look too, there being no other Super Admin to tell (AC-10.9).
    const recipientId = await identity.rooming.suite.userId(SA);
    const told = { templateKey: "identity.opened", entityId: at.id, recipientId };
    expect(await prisma().notification.count({ where: told })).toBe(1);
    expect((await at.start(SA)).status).toBe(404);
  });

  it("is Hospitality's around the guest's check-in, and of that guest alone", async () => {
    const [asha = NOBODY, ravi = NOBODY] = at.guestIds;
    const ashas = await at.kept(asha);
    const ravis = await at.kept(ravi);
    await at.sleeps(asha, addDays(TODAY, 30));
    const { subject } = identity.rooming.hospitality;
    await at.weds(TODAY);
    const seen = async () =>
      (await at.listed(subject)).body.data.items.map(({ id }: { id: string }) => id);
    expect(await seen()).toEqual([]);
    expect((await at.open(subject, ashas)).status).toBe(404);
    for (const [by, isIn] of [
      [-2, false],
      [-1, true],
      [0, true],
      [1, true],
      [2, false],
    ] as const) {
      await at.sleeps(asha, addDays(TODAY, by));
      expect(await seen(), `${by}`).toEqual(isIn ? [ashas] : []);
      expect((await at.open(subject, ashas)).status, `${by}`).toBe(isIn ? 200 : 404);
    }
    expect((await at.open(subject, ravis)).status).toBe(404);
    expect(await identity.reads(ravis)).toEqual([]);
    const room = { changedBy: expect.any(String), changedAt: expect.any(String) };
    expect((await identity.reads(ashas)).map(({ afterJson }) => afterJson)).toEqual(
      Array.from({ length: 3 }, () => ({ guestId: asha, way: "check_in", reason: null, room })),
    );
  });

  it("is not Hospitality's away from the wedding's own days, whatever a room says", async () => {
    const id = await at.kept();
    const { subject } = identity.rooming.hospitality;
    await at.sleeps(at.guestId, TODAY);
    await at.weds(addDays(TODAY, 8));
    expect((await at.listed(subject)).body.data.items).toEqual([]);
    expect((await at.open(subject, id)).status).toBe(404);
    await at.weds(addDays(TODAY, 7));
    expect((await at.open(subject, id)).status).toBe(200);
  });

  it("asks Hospitality why, where they changed the guest's room themselves that day", async () => {
    const id = await at.kept();
    const { subject, userId } = identity.rooming.hospitality;
    await at.weds(TODAY);
    await at.sleeps(at.guestId, TODAY);
    const asked = async () => (await at.listed(subject)).body.data.items[0].asksWhy;
    expect(await asked()).toBe(false);
    const occupants = { some: { guestId: at.guestId } };
    await prisma().roomAllocation.updateMany({ where: { occupants }, data: { updatedBy: userId } });
    expect(await asked()).toBe(true);
    expect((await at.open(subject, id)).status).toBe(400);
    expect(await identity.reads(id)).toEqual([]);
    expect((await at.open(subject, id, "The desk asked for it")).status).toBe(200);
    expect((await identity.reads(id))[0]?.afterJson).toMatchObject({
      reason: "The desk asked for it",
      room: { changedBy: userId },
    });
  });

  it("is nobody else's, and says nothing of whether there is one", async () => {
    const id = await at.kept();
    const outsiders = [PM, "local:cd", "local:vc", "local:sm", "local:fa", "local:ht"];
    // On the wedding's RSVP team, and never let.
    for (const subject of [...outsiders, identity.rooming.rsvp.subject]) {
      const answers = await Promise.all([
        at.listed(subject),
        at.start(subject),
        at.attach(subject, id),
        at.open(subject, id, REASON),
        at.open(subject, NOBODY, REASON),
      ]);
      expect(
        answers.map(({ status }) => status),
        subject,
      ).toEqual([404, 404, 404, 404, 404]);
    }
    expect(await identity.reads(id)).toEqual([]);
  });

  it("stays within its own wedding", async () => {
    const id = await at.kept();
    const other = await identity.rooming.hosted("Elsewhere");
    const place = {
      userId: identity.given.userId,
      projectRole: "staff",
      status: "active",
    } as const;
    await prisma().projectMember.create({
      data: { projectId: other.id, ...place, canReadIdentity: true },
    });
    expect((await at.open(identity.given.subject, id, null, other.id)).status).toBe(404);
    expect((await at.attach(identity.given.subject, id, undefined, other.id)).status).toBe(409);
    expect((await at.open(SA, id, REASON, other.id)).status).toBe(404);
  });

  it("ends when the guest is taken off the list, or the guests are switched off", async () => {
    const id = await at.kept();
    const gone = await identity.rooming.on(
      identity.rooming.rsvp.subject,
      "delete",
      at.id,
      `/households/${at.homeId}`,
    );
    expect(gone.status, JSON.stringify(gone.body)).toBeLessThan(300);
    expect((await at.open(identity.given.subject, id)).status).toBe(404);
    await identity.rooming.guestList(false);
    expect((await at.open(SA, id, REASON)).status).toBe(404);
  });

  it("is not on the list of every file, whoever looks", async () => {
    const id = await at.kept();
    const file = await prisma().document.findFirstOrThrow({
      where: { ownerType: "identity_document", ownerId: id },
    });
    expect(file).toMatchObject({ documentType: "identity", visibility: "internal" });
    expect(file.title).toBe("Identity document");
    const call = (path: string) =>
      identity.rooming.suite.call(SA, "get", `/documents-admin/documents${path}`);
    const all = await call("?limit=100");
    expect(all.status).toBe(200);
    expect(JSON.stringify(all.body)).not.toContain(file.id);
    expect((await call(`/${file.id}`)).status).toBe(404);
    expect((await call("?documentType=identity")).status).toBe(400);
  });
});
