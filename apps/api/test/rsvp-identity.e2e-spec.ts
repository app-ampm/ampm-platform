import { RSVP_NOTICE_VERSION, RSVP_NOTICES, type RsvpHousehold } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { jpeg } from "./designs-suite.js";
import { PASSPORT } from "./identity-suite.js";
import { setUpStores, type TestStores } from "./restricted-store.js";
import { startReplies, type OpenedPage, type RepliesSuite } from "./rsvp-reply-suite.js";
import type { RsvpSuite } from "./rsvp-suite.js";

/** A guest sends an identity document from their own page (AC-10.9, D-393). Every person and picture is invented. */
describe("A guest's identity document, from their own page (e2e)", () => {
  let stores: TestStores;
  let on: RepliesSuite;
  let rsvp: RsvpSuite;
  let picture: Buffer;

  const asks = (asksIdentity: boolean) =>
    rsvp.suite.prisma.weddingGuestSettings.update({
      where: { projectId: on.projectId },
      data: { asksIdentity },
    });
  /** A household of two whose reply is in: Asha comes to the haldi, and Kabir to the sangeet. */
  const replied = async (): Promise<OpenedPage> => {
    const page = await on.opened();
    const res = await on.send(page.session, on.replyOf(page.household));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return page;
  };
  const idOf = ({ household }: OpenedPage, at: number) => household.guests[at]?.id ?? "";
  const start = (page: OpenedPage, more: object = {}, document: object = {}) => {
    const body = { guestId: idOf(page, 0), noticeVersion: RSVP_NOTICE_VERSION, ...more };
    const said = { ...PASSPORT, ...document };
    return rsvp.guest("post", "identity", { ...body, document: said }, page.session);
  };
  const send = (session: string, id: string, bytes = picture) =>
    request(rsvp.suite.app.getHttpServer())
      .post(`/rsvp/identity/${id}/file`)
      .set("authorization", `Bearer ${session}`)
      .set("content-type", "application/octet-stream")
      .send(bytes);
  const shown = async ({ session }: OpenedPage) =>
    (await rsvp.guest("get", "household", undefined, session)).body.data as RsvpHousehold;
  const kept = (guestId: string) =>
    rsvp.suite.prisma.identityDocument.findMany({ where: { guestId } });
  const refusal = (res: { status: number; body: { error?: { details?: object[] } } }) => [
    res.status,
    res.body.error?.details?.[0],
  ];
  const because = (message: string) => [409, { path: "reason", message }];

  beforeAll(async () => {
    stores = await setUpStores();
    on = await startReplies("E2E-OwnIdentity");
    ({ rsvp } = on);
    picture = await jpeg();
  });
  beforeEach(async () => {
    rsvp.forgetTries();
    await asks(true);
  });
  afterAll(async () => {
    await rsvp.suite.close();
    await stores.close();
  });

  it("AC-10.9: is asked for only where the wedding needs one, and once the reply is in", async () => {
    const page = await on.opened();
    expect((await shown(page)).identity).toBeNull();
    expect(refusal(await start(page))).toEqual(because("changed"));
    await on.send(page.session, on.replyOf(page.household));
    expect((await shown(page)).identity).toEqual([
      { guestId: idOf(page, 0), isReceived: false },
      { guestId: idOf(page, 1), isReceived: false },
    ]);
    const { id } = (await start(page)).body.data;
    await asks(false);
    expect((await shown(page)).identity).toBeNull();
    expect(refusal(await start(page))).toEqual(because("changed"));
    expect(refusal(await send(page.session, id))).toEqual(because("changed"));
    expect(await kept(idOf(page, 0))).toMatchObject([{ receivedAt: null, fileDocumentId: null }]);
  });

  it("AC-10.9: is sealed apart with their consent, and reads back only that it came", async () => {
    const page = await replied();
    const before = await stores.files();
    const noticeVersion = RSVP_NOTICES.hi.version;
    const started = await start(page, { noticeVersion });
    expect(started.status, JSON.stringify(started.body)).toBe(201);
    const { id } = started.body.data;
    const res = await send(page.session, id);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data.identity).toEqual([
      { guestId: idOf(page, 0), isReceived: true },
      { guestId: idOf(page, 1), isReceived: false },
    ]);
    expect(JSON.stringify(res.body)).not.toMatch(/A123|passport/i);
    expect(await kept(idOf(page, 0))).toMatchObject([
      { id, reference: "A123", collectedBy: null, consentNotice: noticeVersion },
    ]);
    const after = await stores.files();
    expect(after.restricted).toHaveLength(before.restricted.length + 1);
    expect(after.ordinary).toEqual(before.ordinary);

    const events = await rsvp.suite.prisma.auditEvent.findMany({
      where: { entityType: "identity_document", entityId: id },
    });
    expect(events.map(({ action, actorUserId }) => [action, actorUserId])).toEqual([
      ["create", null],
      ["update", null],
    ]);
    expect(JSON.stringify(events)).not.toContain("A123");
  });

  it("is sent once: after that only the RSVP team changes it", async () => {
    const page = await replied();
    const first = (await start(page)).body.data.id;
    // They began again before the picture went, over a bad line: it is the same one.
    expect((await start(page, {}, { reference: "9999" })).body.data.id).toBe(first);
    expect((await send(page.session, first)).status).toBe(200);
    expect(refusal(await start(page))).toEqual(because("received"));
    expect(refusal(await send(page.session, first))).toEqual(because("changed"));
    expect(await kept(idOf(page, 0))).toMatchObject([{ id: first, reference: "9999" }]);
  });

  it("GP-41: is never an Aadhaar card, a whole number, or one that has run out", async () => {
    const page = await replied();
    const refused = [
      { kind: "aadhaar" },
      { kind: "other", otherName: "Aadhar card" },
      { reference: "1234 5678 9012" },
      { expiresOn: "2020-01-31" },
      { hasConsent: false },
    ];
    for (const said of refused) {
      const res = await start(page, {}, said);
      expect(res.status, JSON.stringify(said)).toBe(400);
      expect(res.body.error.details[0].path).toMatch(/^document\./);
    }
    expect(refusal(await start(page, { noticeVersion: "older" }))).toEqual(because("notice"));
    expect(await kept(idOf(page, 0))).toEqual([]);
  });

  it("AC-10.6: is of their own household, for a grown-up of it who comes", async () => {
    const [page, other] = [await replied(), await replied()];
    expect(refusal(await start(page, { guestId: idOf(other, 0) }))).toEqual(because("changed"));
    const { id } = (await start(other)).body.data;
    expect(refusal(await send(page.session, id))).toEqual(because("changed"));

    const { prisma } = rsvp.suite;
    const [asha, kabir] = [idOf(page, 0), idOf(page, 1)];
    await prisma.guest.update({ where: { id: asha }, data: { ageBand: "child", age: 9 } });
    const answer = { where: { guestId: kabir }, data: { status: "not_attending" as const } };
    await prisma.guestFunctionAttendance.updateMany(answer);
    expect((await shown(page)).identity).toEqual([]);
    for (const guestId of [asha, kabir]) {
      expect(refusal(await start(page, { guestId }))).toEqual(because("changed"));
    }
  });

  it("needs the guest's own session, and takes only a picture or a PDF", async () => {
    const page = await replied();
    const { id } = (await start(page)).body.data;
    expect((await send("rvs_nobody", id)).status).toBe(401);
    const spreadsheet = await send(page.session, id, Buffer.from("name,number\nAsha,A123"));
    expect(spreadsheet.status).toBeGreaterThanOrEqual(400);
    expect(spreadsheet.status).toBeLessThan(500);
    expect((await shown(page)).identity?.[0]).toMatchObject({ isReceived: false });
    // The same page tries again with a picture, with nothing to fill in anew.
    expect((await send(page.session, id)).status).toBe(200);
  });

  it("is not there at all while the guest list is switched off", async () => {
    const page = await replied();
    await rsvp.guestList(false);
    expect((await start(page)).status).toBe(404);
    await rsvp.guestList(true);
  });
});
