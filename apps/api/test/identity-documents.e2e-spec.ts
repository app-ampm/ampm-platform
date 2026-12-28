import { readFile } from "node:fs/promises";

import { addDays } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import {
  PASSPORT,
  PM,
  startIdentity,
  TODAY,
  type IdentityScene,
  type IdentitySuite,
} from "./identity-suite.js";

/**
 * Taking a guest's identity document (AC-10.9, permission-matrix §5.10 and P-5, D-392): what is taken and what is not,
 * where it lies, and who is let work with them. Opening one is `identity-openings.e2e-spec.ts`.
 */
describe("Identity documents (e2e)", () => {
  let identity: IdentitySuite;
  let at: IdentityScene;
  const prisma = () => identity.rooming.suite.prisma;

  beforeAll(async () => (identity = await startIdentity("E2E-Identity")));
  beforeEach(async () => (at = await identity.scene()));
  afterAll(async () => identity.close());

  describe("taking one", () => {
    it("keeps it sealed, and says only that it is there", async () => {
      const id = await at.kept();
      const { data } = (await at.listed(identity.given.subject)).body;
      expect(data).toEqual({
        isAsked: true,
        canAdd: true,
        items: [
          {
            ...{ id, guestId: at.guestId, kind: "passport", otherName: null },
            ...{ sentBy: "team", sentAt: expect.any(String), way: "granted", asksWhy: false },
          },
        ],
      });
      const { restricted, ordinary } = await identity.files();
      expect(ordinary).toEqual([]);
      expect(restricted.length).toBeGreaterThan(0);
      for (const file of restricted) {
        const bytes = await readFile(file);
        expect(bytes.subarray(0, 9).toString()).toBe("AMPMSEAL1");
        expect(bytes.includes(Buffer.from([0xff, 0xd8, 0xff]))).toBe(false);
      }
    });

    it("never takes an Aadhaar card, a whole number, one that ran out, or one without a yes", async () => {
      const refused = async (extra: object) => {
        const res = await at.start(identity.given.subject, { ...PASSPORT, ...extra });
        expect(res.status, JSON.stringify(extra)).toBe(400);
        return res.body.error.details.map(({ path }: { path: string }) => path);
      };
      expect(await refused({ kind: "aadhaar" })).toEqual(["kind"]);
      expect(await refused({ kind: "other", otherName: "Aadhar card" })).toEqual(["otherName"]);
      expect(await refused({ reference: "A1234567" })).toEqual(["reference"]);
      expect(await refused({ expiresOn: addDays(TODAY, -1) })).toEqual(["expiresOn"]);
      expect(await refused({ hasConsent: false })).toEqual(["hasConsent"]);
      expect(await prisma().identityDocument.count({ where: { guestId: at.guestId } })).toBe(0);
    });

    it("takes a picture or a page alone, and nothing that is not one", async () => {
      const { id } = (await at.start(identity.given.subject)).body.data;
      const res = await at.attach(
        identity.given.subject,
        id,
        Buffer.from("PK\u0003\u0004 not a picture"),
      );
      expect(res.status).toBe(400);
      expect((await at.listed(identity.given.subject)).body.data.items).toEqual([]);
      expect((await at.attach(identity.given.subject, id)).status).toBe(201);
      expect((await at.attach(identity.given.subject, id)).status).toBe(404);
    });

    it("puts a new one in the place of the old, which nobody opens any more", async () => {
      const old = await at.kept();
      const next = await at.kept(at.guestId, { ...PASSPORT, kind: "voter_id", expiresOn: null });
      const { items } = (await at.listed(identity.given.subject)).body.data;
      expect(items).toMatchObject([{ id: next, kind: "voter_id" }]);
      expect((await at.open(identity.given.subject, old)).status).toBe(404);
      const rows = await prisma().identityDocument.findMany({
        where: { guestId: at.guestId },
        select: { id: true, deletedAt: true, fileDocumentId: true },
        orderBy: { createdAt: "asc" },
      });
      // Nothing is deleted by itself (Q17): its file waits for the approval of its deletion.
      expect(rows).toEqual([
        { id: old, deletedAt: expect.any(Date), fileDocumentId: expect.any(String) },
        { id: next, deletedAt: null, fileDocumentId: expect.any(String) },
      ]);
    });

    it("may be proposed for deletion thirty days after the guest leaves", async () => {
      const day = async (id: string) =>
        (await prisma().identityDocument.findUniqueOrThrow({ where: { id } })).retentionUntil
          ?.toISOString()
          .slice(0, 10);
      const { dateTo } = await prisma().weddingProject.findUniqueOrThrow({
        where: { id: at.id },
      });
      expect(await day(await at.kept())).toBe(addDays(dateTo.toISOString().slice(0, 10), 30));
      const [, second = NOBODY] = at.guestIds;
      await at.sleeps(second, "2027-12-01");
      expect(await day(await at.kept(second))).toBe("2028-01-02");
    });

    it("is for the wedding's own guests, while it asks and while it is open", async () => {
      expect((await at.start(identity.given.subject, PASSPORT, NOBODY)).status).toBe(404);
      const id = (await at.start(identity.given.subject)).body.data.id;
      expect((await at.asks(false)).status).toBe(200);
      expect((await at.start(identity.given.subject)).status).toBe(409);
      expect((await at.attach(identity.given.subject, id)).status).toBe(409);
      expect((await at.listed(identity.given.subject)).body.data).toMatchObject({
        isAsked: false,
        canAdd: false,
      });
      expect((await at.asks()).status).toBe(200);
      const closed = { where: { id: at.id }, data: { status: "closed" } } as const;
      await prisma().weddingProject.update(closed);
      expect((await at.start(identity.given.subject)).status).toBe(409);
      expect((await at.attach(identity.given.subject, id)).status).toBe(409);
    });
  });

  describe("who may", () => {
    it("is let by the Super Admin alone, one of the RSVP team at a time", async () => {
      const { userId } = identity.rooming.rsvp;
      for (const subject of [PM, identity.rooming.rsvp.subject, identity.given.subject]) {
        expect([403, 404], subject).toContain((await at.allow(userId, true, subject)).status);
      }
      const members = (await at.allow(userId)).body.data.items;
      const of = (id: string) => members.find((m: { userId: string }) => m.userId === id);
      expect(of(userId)).toMatchObject({ mayBeGivenIdentity: true, readsIdentity: true });
      expect(of(identity.rooming.hospitality.userId)).toMatchObject({ mayBeGivenIdentity: false });
      expect((await at.allow(identity.rooming.hospitality.userId)).status).toBe(409);
      expect((await at.allow(NOBODY)).status).toBe(404);
      const seat = { projectId_userId: { projectId: at.id, userId } };
      const { id: entityId } = await prisma().projectMember.findUniqueOrThrow({
        where: seat,
      });
      const events = await prisma().auditEvent.findMany({
        where: { entityType: "project_member", entityId, action: "update" },
        select: { afterJson: true },
      });
      expect(events).toEqual([{ afterJson: { userId, canReadIdentity: true } }]);
    });

    it("ends at once when it is taken back, or when they leave the team", async () => {
      const id = await at.kept();
      expect((await at.allow(identity.given.userId, false)).status).toBe(200);
      expect((await at.open(identity.given.subject, id)).status).toBe(404);
      expect((await at.allow(identity.given.userId)).status).toBe(200);
      expect((await at.open(identity.given.subject, id)).status).toBe(200);
      expect(
        (await identity.rooming.on(PM, "delete", at.id, `/team/${identity.given.userId}`)).status,
      ).toBe(200);
      const back = await identity.rooming.on(PM, "post", at.id, "/team", {
        userId: identity.given.userId,
      });
      expect(back.status).toBe(201);
      expect((await at.open(identity.given.subject, id)).status).toBe(404);
    });

    it("lets the Super Admin alone begin to ask, and anyone who writes the settings stop", async () => {
      expect((await at.asks(false, PM)).status).toBe(200);
      expect((await at.asks(true, PM)).status).toBe(403);
      expect((await at.asks(true)).status).toBe(200);
      const read = (await identity.rooming.on(PM, "get", at.id, "/guest-settings")).body.data;
      expect(read).toMatchObject({ asksIdentity: true, canAskIdentity: true });
    });
  });
});
