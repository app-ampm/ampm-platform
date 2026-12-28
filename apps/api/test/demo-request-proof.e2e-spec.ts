import { randomUUID } from "node:crypto";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { startDemoRequests } from "./demo-requests.js";

// The code comes back in the answer (D-147), as it never does in production: no message arrives in a test run.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

const TAG = "E2E-DemoProof";

/**
 * What a right code proves (D-442). One code goes to the mobile and the email, so it proves one of the two and never says
 * which: a slip of the finger, or a stranger's address given on purpose, must open nobody's demo and no client's account,
 * and must not be a way to learn who AMPM knows.
 */
describe("What the code of the website's demo proves (e2e)", () => {
  let site: Awaited<ReturnType<typeof startDemoRequests>>;

  beforeAll(async () => {
    site = await startDemoRequests(TAG);
  });
  afterEach(() => {
    site.limits.isMobileUsedUp = false;
  });
  afterAll(() => site.stop());

  const both = () => ({ phone: site.freshPhone(), email: site.freshEmail() });
  const signIn = (address: object, code: string | undefined) =>
    site.post("/auth/client/sign-in", { ...address, code });
  /** The ways the sign-in codes of this login went. */
  const waysTo = async (userId: string) =>
    (
      await site.prisma.notification.findMany({
        where: { recipientId: userId, templateKey: "auth.client_otp" },
        select: { channel: true },
      })
    ).map(({ channel }) => channel);

  it("is the email alone when the code went to the email alone", async () => {
    site.limits.isMobileUsedUp = true;
    const contact = both();
    const asked = await site.ask("Email only", contact);
    expect(asked.body.data.by).toEqual(["email"]);
    const { requestId, screenCode } = asked.body.data;
    expect((await site.verify(requestId, screenCode)).body.data.outcome).toBe("open");
    const lead = await site.leadOf(requestId);
    // Sales still has the mobile to ring.
    expect(lead).toMatchObject({ phone: contact.phone, contactConfirmedBy: "email" });
    expect(await site.demoOf(lead.id)).toMatchObject({ phone: null, email: contact.email });
    expect(await site.notices(lead.id, "crm.demo_welcome")).toBe(1);
  });

  it("asks for an email, and saves nothing, when no code can go to the mobile", async () => {
    site.limits.isMobileUsedUp = true;
    const phone = site.freshPhone();
    const refused = await site.ask("Unreached", { phone });
    expect(refused.status).toBe(400);
    expect(refused.body.error.details[0].path).toBe("email");
    expect(await site.prisma.lead.count({ where: { phone } })).toBe(0);
  });

  it("leaves the demo to the address that is proved alone, and ends the sessions of the other", async () => {
    const { phone, email } = both();
    const { requestId, opened } = await site.open("Settles", { phone, email });
    const { token, userId } = await site.enter(opened.entry);
    const lead = await site.leadOf(requestId);
    // Asked for with the email it goes there alone, and works with the email alone.
    const code = await site.codeFor({ email });
    expect(await waysTo(userId)).toEqual(["email"]);
    expect((await signIn({ phone }, code)).status).toBe(401);
    expect((await signIn({ email }, code)).status).toBe(200);
    expect(await site.demoOf(lead.id)).toMatchObject({ phone: null, email });
    expect((await site.meOf(token)).status).toBe(401);
    // Whoever has the mobile, theirs or a stranger's, gets nothing any more.
    expect(await site.codeFor({ phone })).toBeUndefined();
    expect(await site.codeFor({ email })).toMatch(/^\d{6}$/);
  });

  it("gives a mobile's owner the demo that somebody else had opened on it", async () => {
    const phone = site.freshPhone();
    const theirs = await site.open("Other", { phone, email: site.freshEmail() });
    const other = await site.enter(theirs.opened.entry);
    const owner = await site.reopenLater("Owner", { phone });
    const me = await site.enter(owner.opened.entry);
    expect(me.userId).toBe(other.userId);
    expect((await site.meOf(other.token)).status).toBe(401);
    const lead = await site.leadOf(theirs.requestId);
    expect(await site.demoOf(lead.id)).toMatchObject({ phone, email: null });
    // On the lead that Sales follows, not on the one that was closed.
    expect(lead.contactConfirmedBy).toBe("mobile");
    expect(await site.leadOf(owner.requestId)).toMatchObject({
      ...{ closedReason: "merged", contactConfirmedBy: null },
    });
  });

  it("sends no code to a demo nobody opened, as the sample one, whichever address is typed", async () => {
    const phone = site.freshPhone();
    const email = site.freshEmail();
    const { opened } = await site.open("Sample", { phone, email });
    const { userId } = await site.enter(opened.entry);
    await site.prisma.user.update({ where: { id: userId }, data: { createdBy: null } });
    expect(await site.codeFor({ email })).toBeUndefined();
    expect(await site.codeFor({ phone })).toBeUndefined();
  });

  it("tells nobody whether the other address is somebody's", async () => {
    const known = site.freshPhone();
    const client = await site.prisma.user.create({
      data: {
        ...{ userType: "client", status: "active", name: `${TAG} Client`, phone: known },
        ...{ email: site.freshEmail(), identitySubject: `local:demo-proof-${randomUUID()}` },
      },
    });
    const seen = [];
    for (const phone of [known, site.freshPhone()]) {
      const { opened } = await site.open("Curious", { phone, email: site.freshEmail() });
      const me = await site.enter(opened.entry);
      await site.codeFor({ phone });
      seen.push({ outcome: opened.outcome, phone: me.phone, mail: await waysTo(me.userId) });
    }
    const [taken, free] = seen;
    expect(taken).toEqual({ outcome: "open", phone: null, mail: [] });
    // The mobile's own holder is texted; nothing of it comes to the one who asked.
    expect(free).toEqual({ outcome: "open", phone: null, mail: ["sms"] });
    expect((await waysTo(client.id)).sort()).toEqual(["email", "sms"]);
  });

  it("answers an email that AMPM stopped writing to as any other", async () => {
    const email = site.freshEmail();
    await site.prisma.emailSuppression.create({ data: { address: email, reason: "complained" } });
    const asked = await site.ask("Suppressed", { email });
    expect(asked.status).toBe(201);
    expect(asked.body.data.by).toEqual(["email"]);
    expect((await site.leadOf(asked.body.data.requestId)).email).toBe(email);
    await site.prisma.emailSuppression.delete({ where: { address: email } });
  });

  it("keeps the mobile of a demo Sales ended off the next one", async () => {
    const phone = site.freshPhone();
    const first = await site.open("Ended", { phone });
    const { id } = await site.leadOf(first.requestId);
    expect((await site.sales("post", `${id}/demo/revoke`)).status).toBe(200);
    const email = site.freshEmail();
    const next = await site.reopenLater("Ended, with an email", { phone, email });
    const lead = await site.leadOf(next.requestId);
    expect(await site.demoOf(lead.id)).toMatchObject({ phone: null, email });
  });

  describe("at Convert (D-208)", () => {
    const convert = async (leadId: string, email: string) => {
      const primaryContact = { email, relation: "bride" };
      const done = await site.sales("post", `${leadId}/convert`, { primaryContact });
      expect(done.status).toBe(201);
      return done.body.data;
    };

    it("keeps somebody in who proved the email they sign in with, and adds the lead's mobile", async () => {
      site.limits.isMobileUsedUp = true;
      const { phone, email } = both();
      const { requestId, opened } = await site.open("Proved", { phone, email });
      const { token, userId } = await site.enter(opened.entry);
      const converted = await convert((await site.leadOf(requestId)).id, email);
      expect(converted).toMatchObject({ demoCarriedOver: true, primaryContact: { phone, email } });
      expect(await site.prisma.user.findUniqueOrThrow({ where: { id: userId } })).toMatchObject({
        ...{ userType: "client", phone, email },
      });
      expect((await site.meOf(token)).status).toBe(200);
    });

    it("signs out whoever may have come in by another's address, and takes what Sales confirmed", async () => {
      const wrong = both();
      const { requestId, opened } = await site.open("Unproved", wrong);
      const { token, userId } = await site.enter(opened.entry);
      const { id } = await site.leadOf(requestId);
      const phone = site.freshPhone();
      expect((await site.sales("patch", id, { phone })).status).toBe(200);
      await convert(id, wrong.email);
      expect((await site.meOf(token)).status).toBe(401);
      expect((await site.prisma.user.findUniqueOrThrow({ where: { id: userId } })).phone).toBe(
        phone,
      );
      expect(await site.codeFor({ phone: wrong.phone })).toBeUndefined();
      const code = await site.codeFor({ phone });
      expect((await signIn({ phone }, code)).status).toBe(200);
    });

    it("leaves out a mobile that another client signs in with", async () => {
      const { phone, email } = both();
      site.limits.isMobileUsedUp = true;
      const { requestId, opened } = await site.open("Shared", { phone, email });
      const { userId } = await site.enter(opened.entry);
      await site.prisma.user.create({
        data: {
          ...{ userType: "client", status: "active", name: `${TAG} Partner`, phone },
          ...{ email: site.freshEmail(), identitySubject: `local:demo-proof-${randomUUID()}` },
        },
      });
      const converted = await convert((await site.leadOf(requestId)).id, email);
      expect(converted.primaryContact.phone).toBe(phone);
      expect(
        (await site.prisma.user.findUniqueOrThrow({ where: { id: userId } })).phone,
      ).toBeNull();
    });
  });
});
