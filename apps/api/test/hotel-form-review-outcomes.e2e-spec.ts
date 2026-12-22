import { HOTEL_FORM_ERRORS } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CONTACT, draftCalls, firstSave, PROPERTY } from "./hotel-form-draft-suite.js";
import { decider, mergeCalls } from "./hotel-form-merge-suite.js";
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
import { newSuiteHotel, requestCalls, secretOf } from "./hotel-info-requests-suite.js";

const REASON = "E2E synthetic reason staff keep to themselves";
const NOTE = "E2E: please add the new banquet hall.";
const DAY = 24 * 60 * 60 * 1000;
/** Past the link's 30 days and every extension the policy allows (60 days more). */
const LONG_AGO = 100 * DAY;

/*
 * What the hotel and staff see after the review decides (e2e, D-279): a form AMPM turned down says it is
 * closed, never why; one opened again after a merge emails the hotel, shows the note in the form and gives
 * an ended link its time back, as asking for changes does (D-280); and a person who asked for removal is named as such to staff until their
 * details are cleared. Synthetic data only.
 */
describe("After the review of a hotel's form (e2e, D-279)", () => {
  let suite: FormSuite;
  const form = draftCalls(() => suite);
  const open = formCalls(() => suite);
  const staff = requestCalls(() => suite);
  const review = mergeCalls(() => suite);
  const decide = decider(() => suite);

  beforeAll(async () => {
    suite = await startFormSuite("e2e-hf-outcomes-");
  });

  afterAll(async () => {
    await stopFormSuite(suite);
  });

  /** Fills in and submits the form a link opens to. */
  async function submit(secret: string): Promise<string> {
    const { sessionToken } = await signIn(suite, secret, freshMobile());
    await form.save(sessionToken, "property", firstSave(PROPERTY)).expect(200);
    await form.save(sessionToken, "contact", firstSave(CONTACT)).expect(200);
    await form.submit(sessionToken, await form.reviewedBody(sessionToken)).expect(200);
    return sessionToken;
  }

  it("tells the hotel AMPM closed a form it turned down, and never why", async () => {
    const link = await testLink(suite);
    const sessionToken = await submit(link.secret);
    await review.claim("ht", link.id).expect(200);
    await review.reject("ht", link.id, REASON).expect(200);

    const opened = await open.open(link.secret).expect(200);
    expect(opened.body.data).toMatchObject({ state: "closed", expiresAt: null });
    const code = await open.codes(claimFor(link.secret, freshMobile())).expect(404);
    expect(code.body.error.message).toBe(HOTEL_FORM_ERRORS.closed);
    const me = await open.me(sessionToken).expect(401);
    expect(me.body.error).toMatchObject({
      message: HOTEL_FORM_ERRORS.closed,
      details: [{ path: "reason", message: "closed" }],
    });
    expect(JSON.stringify([opened.body, code.body, me.body])).not.toContain(REASON);

    await suite.prisma.hotelInfoRequest.update({
      where: { id: link.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect((await open.open(link.secret).expect(200)).body.data.state).toBe("not_active");
  });

  /** Lets a request's link end, `ago` milliseconds before now. */
  async function endLink(id: string, ago: number): Promise<void> {
    await suite.prisma.hotelInfoRequest.update({
      where: { id },
      data: { expiresAt: new Date(Date.now() - ago) },
    });
  }

  it("asks for changes on a form whose link has ended: the hotel's link works again (D-280)", async () => {
    const link = await testLink(suite);
    await submit(link.secret);
    await endLink(link.id, DAY);
    expect((await open.open(link.secret).expect(200)).body.data.state).toBe("not_active");

    const asked = await review.requestChanges("ht", link.id, NOTE).expect(200);
    expect(new Date(asked.body.data.expiresAt).getTime()).toBeGreaterThan(Date.now() + 29 * DAY);
    expect((await open.open(link.secret).expect(200)).body.data.state).toBe("ready");
    const { sessionToken } = await signIn(suite, link.secret, freshMobile());
    const draft = (await form.draft(sessionToken).expect(200)).body.data;
    expect(draft.request).toMatchObject({
      status: "changes_requested",
      changesRequestedNote: NOTE,
    });
  });

  it("refuses to ask for changes on a link past every extension, and leaves the form as it was", async () => {
    const link = await testLink(suite);
    await submit(link.secret);
    await endLink(link.id, LONG_AGO);
    const refused = await review.requestChanges("ht", link.id, NOTE).expect(409);
    expect(refused.body.error.message).toContain("send the hotel a new form");
    const row = await suite.prisma.hotelInfoRequest.findUniqueOrThrow({ where: { id: link.id } });
    expect(row).toMatchObject({ status: "submitted", changesRequestedNote: null });
  });

  /** A draft hotel's form, merged. */
  async function merged(suffix: string): Promise<{ id: string; secret: string }> {
    const hotelId = await newSuiteHotel(suite, suffix, { status: "draft" });
    const recipientEmail = `${suite.prefix}${suffix}@hotel.example`;
    const created = await staff
      .create("sa", { target: "existing", hotelId, isTest: true, recipientEmail })
      .expect(201);
    const id: string = created.body.data.request.id;
    const secret = secretOf(created.body.data.link.url);
    await submit(secret);
    await review.claim("ht", id).expect(200);
    const { planHash, seen } = await decide(id);
    await review.merge("ht", id, { planHash, seen }).expect(200);
    return { id, secret };
  }

  it("opens a merged form again: the note in the form, an email without it, and a link that works", async () => {
    const { id, secret } = await merged("reopened");
    await endLink(id, DAY);
    const reopened = await review.reopen("ht", id, { note: NOTE }).expect(200);
    expect(new Date(reopened.body.data.expiresAt).getTime()).toBeGreaterThan(Date.now());

    expect((await open.open(secret).expect(200)).body.data.state).toBe("ready");
    const { sessionToken } = await signIn(suite, secret, freshMobile());
    const draft = (await form.draft(sessionToken).expect(200)).body.data;
    expect(draft.request).toMatchObject({
      status: "changes_requested",
      changesRequestedNote: NOTE,
    });

    const emails = await suite.prisma.notification.findMany({
      where: { recipientId: id, templateKey: "hotel_form.changes" },
    });
    expect(emails).toHaveLength(1);
    expect(JSON.stringify(emails)).not.toContain(NOTE);
  });

  it("opens a merged form again without a note, or a body at all", async () => {
    const { id } = await merged("no-note");
    await review.reopen("ht", id).expect(200);
    const row = await suite.prisma.hotelInfoRequest.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ status: "changes_requested", changesRequestedNote: null });
  });

  it("names who asked for removal to staff, in the review and in the contributor tool", async () => {
    const link = await testLink(suite);
    const sessionToken = await submit(link.secret);
    const before = (await review.submission("ht", link.id).expect(200)).body.data;
    expect(before.contributors[0].removalRequestedAt).toBeNull();
    await form.withdraw(sessionToken, { kind: "all", requestRemoval: true }).expect(200);

    const after = (await review.submission("ht", link.id).expect(200)).body.data;
    expect(after.contributors[0].removalRequestedAt).toEqual(expect.any(String));
    const found = await request(suite.app.getHttpServer())
      .get("/admin/hotel-intake/contributors")
      .query({ q: after.contributors[0].fullName })
      .set("Authorization", suite.bearer.sa)
      .expect(200);
    const item = found.body.data.items.find(
      (row: { requestId: string }) => row.requestId === link.id,
    );
    expect(item).toMatchObject({
      removalRequestedAt: after.contributors[0].removalRequestedAt,
      maskedAt: null,
    });
  });
});
