import { randomBytes } from "node:crypto";

import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { KeyRing } from "../src/identity/key-ring.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../src/identity/sign-in-keys.js";
import { CONTRIBUTOR_ENTITY } from "../src/modules/hotels/hotel-intake/hotel-intake-contributors.service.js";
import {
  claimFor,
  formCalls,
  freshMobile,
  signIn,
  startFormSuite,
  stopFormSuite,
  testLink,
  type FormSuite,
} from "./hotel-form-suite.js";
import type { Role } from "./hotel-info-requests-suite.js";
import { removeAuditEvents } from "./remove-audit-events.js";

const NAME = "Meera Synthetic Pillai";

/**
 * The Super Admin's contributor tool end to end (Slice 14c, D-201): find a contributor by name or mobile,
 * export what AMPM holds, correct a field, and mask them, which empties their row, ends their session,
 * clears their codes' and consents' addresses, and cannot be repeated or undone. Synthetic data only.
 */
describe("Hotel intake: the contributor tool (e2e)", () => {
  let suite: FormSuite;
  let personId: string;
  let mobile: string;
  let sessionToken: string;
  const http = () => request(suite.app.getHttpServer());
  const as = (role: Role) => suite.bearer[role];
  const search = (role: Role, q: string) =>
    http().get("/admin/hotel-intake/contributors").query({ q }).set("Authorization", as(role));

  beforeAll(async () => {
    suite = await startFormSuite("e2e-hi-contrib-");
    const link = await testLink(suite);
    mobile = freshMobile();
    ({ sessionToken } = await signIn(suite, link.secret, mobile, { fullName: NAME }));
    const person = await suite.prisma.hotelInfoRequestPerson.findFirstOrThrow({
      where: { requestId: link.id, fullName: NAME },
    });
    personId = person.id;
  });

  afterAll(async () => {
    await removeAuditEvents({ where: { entityId: personId } });
    await stopFormSuite(suite);
  });

  it("finds a contributor by name or mobile for the Super Admin alone", async () => {
    // The Hotel team may not read contributors at all, so the route is absent to it (a 404).
    await search("ht", "meera").expect(404);
    const byName = await search("sa", "meera synthetic").expect(200);
    expect(byName.headers["cache-control"]).toBe("no-store");
    expect(byName.body.data.items.map((row: { id: string }) => row.id)).toEqual([personId]);
    const byMobile = await search("sa", mobile.slice(-6)).expect(200);
    expect(byMobile.body.data.items[0]).toMatchObject({
      id: personId,
      phone: mobile,
      maskedAt: null,
    });
  });

  it("exports what AMPM holds, without a hash, and audits the export", async () => {
    const res = await http()
      .get(`/admin/hotel-intake/contributors/${personId}/export`)
      .set("Authorization", as("sa"))
      .expect(200);
    const data = res.body.data;
    expect(data.contributor).toMatchObject({ id: personId, fullName: NAME });
    expect(data.consents.length).toBeGreaterThan(0);
    expect(data.challenges[0]).toMatchObject({ userAgent: "E2E Synthetic Browser/1.0" });
    expect(JSON.stringify(data)).not.toMatch(/hash|hmac/i);
    const audits = await suite.prisma.auditEvent.count({
      where: { entityType: CONTRIBUTOR_ENTITY, entityId: personId, action: "export" },
    });
    expect(audits).toBe(1);
  });

  it("corrects a designation", async () => {
    const res = await http()
      .patch(`/admin/hotel-intake/contributors/${personId}`)
      .set("Authorization", as("sa"))
      .send({ designation: "Director of Sales" })
      .expect(200);
    expect(res.body.data.designation).toBe("Director of Sales");
    await http()
      .patch(`/admin/hotel-intake/contributors/${personId}`)
      .set("Authorization", as("sa"))
      .send({})
      .expect(400);
  });

  it("masks a contributor: row emptied, session ended, addresses cleared, never twice", async () => {
    const mask = () =>
      http()
        .post(`/admin/hotel-intake/contributors/${personId}/mask`)
        .set("Authorization", as("sa"))
        .send({ reason: "Asked to be removed by email" });
    const res = await mask().expect(200);
    expect(res.body.data.contributor).toMatchObject({ fullName: "", phone: "", designation: "" });
    expect(res.body.data.contributor.maskedAt).not.toBeNull();
    expect(res.body.data.contributor.removedAt).not.toBeNull();
    expect(res.body.data.cleared.challenges).toBeGreaterThan(0);

    await formCalls(() => suite)
      .me(sessionToken)
      .expect(401);
    const challenges = await suite.prisma.hotelInfoRequestChallenge.findMany({
      where: { personId },
      select: { ipAddress: true, userAgent: true },
    });
    expect(challenges.every((row) => row.ipAddress === null && row.userAgent === null)).toBe(true);
    const consents = await suite.prisma.hotelInfoRequestConsent.findMany({
      where: { personId },
      select: { ipAddress: true },
    });
    expect(consents.every((row) => row.ipAddress === null)).toBe(true);
    expect((await search("sa", "meera synthetic").expect(200)).body.data.items).toEqual([]);

    await mask().expect(409);
    await http()
      .patch(`/admin/hotel-intake/contributors/${personId}`)
      .set("Authorization", as("sa"))
      .send({ designation: "Manager" })
      .expect(409);
  });

  it("clears a code they asked for after AMPM's key was changed, as well as the ones before (D-480)", async () => {
    const link = await testLink(suite);
    const theirs = freshMobile();
    await signIn(suite, link.secret, theirs, { fullName: "Tara Synthetic Rao" });
    const { id } = await suite.prisma.hotelInfoRequestPerson.findFirstOrThrow({
      where: { requestId: link.id },
    });
    const keys = suite.app.get<SignInKeys>(SIGN_IN_KEYS);
    const { hotelFormAddress: before } = keys;
    const next = { number: 2, key: randomBytes(32) };
    Object.assign(keys, { hotelFormAddress: new KeyRing(next, before.all) });
    try {
      suite.store.clear();
      await formCalls(() => suite)
        .codes(claimFor(link.secret, theirs))
        .expect(200);
      const path = `/admin/hotel-intake/contributors/${id}/mask`;
      const body = { reason: "Asked to be removed by email" };
      const res = await http().post(path).set("Authorization", as("sa")).send(body).expect(200);
      expect(res.body.data.cleared.challenges).toBe(2);
    } finally {
      Object.assign(keys, { hotelFormAddress: before });
      await removeAuditEvents({ where: { entityId: id } });
    }
    const codes = await suite.prisma.hotelInfoRequestChallenge.findMany({
      where: { requestId: link.id },
      select: { claimedPhone: true, ipAddress: true, userAgent: true },
    });
    expect(codes).toEqual(Array(2).fill({ claimedPhone: null, ipAddress: null, userAgent: null }));
  });
});
