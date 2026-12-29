import { randomUUID } from "node:crypto";

import { DEMO_REQUEST_ERRORS, SIGN_IN_ERRORS } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startDemoRequests } from "./demo-requests.js";

// The code comes back in the answer (D-147), as it never does in production: no message arrives in a test run.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

const TAG = "E2E-DemoRequest";

const wrongFor = (code: string) => (code === "000000" ? "111111" : "000000");

/**
 * The demo asked for on the website and opened without anybody at AMPM (Flow 1, D-442): the lead is there at once; the
 * right code opens a demo and signs them in to it; mobiles from any country and an email alone do as well; a wrong, spent
 * or late code opens nothing.
 */
describe("The demo from the website (e2e)", () => {
  let site: Awaited<ReturnType<typeof startDemoRequests>>;

  beforeAll(async () => {
    site = await startDemoRequests(TAG);
  });
  afterAll(() => site.stop());

  it("keeps the lead at once, opens the demo on the right code and signs them in", async () => {
    const contact = site.both();
    const asked = await site.ask("Opens", contact, { requirements: "A lake" });
    expect(asked.status).toBe(201);
    expect(asked.body.data).toEqual({
      ...{ requestId: expect.any(String), expiresInSeconds: 300, resendAfterSeconds: 30 },
      ...{ by: ["sms", "email"], screenCode: expect.stringMatching(/^\d{6}$/) },
    });
    const { requestId, screenCode } = asked.body.data;
    const lead = await site.leadOf(requestId);
    expect(lead).toMatchObject({
      ...{ status: "new", requestedDemo: true, ownerUserId: null, contactConfirmedAt: null },
      ...contact,
    });
    // One code, to both addresses, kept nowhere as it is.
    const sent = await site.prisma.notification.findMany({
      where: { entityId: requestId },
      orderBy: { channel: "asc" },
    });
    expect(sent.map(({ channel }) => channel).sort()).toEqual(["email", "sms"]);
    expect(JSON.stringify(sent)).not.toContain(screenCode);
    expect(await site.notices(lead.id, "crm.demo_requested")).toBe(0);

    const opened = await site.verify(requestId, screenCode);
    expect(opened.body.data).toEqual({ outcome: "open", entry: expect.any(String) });
    expect(await site.prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).toMatchObject({
      ...{ status: "demo_offered", ownerUserId: null, contactConfirmedBy: "either" },
      contactConfirmedAt: expect.any(Date),
    });
    expect(await site.demoOf(lead.id)).toMatchObject({
      ...{ ...contact, status: "active", isSelfOpened: true, lastSignInAt: null },
    });
    const sales = await site.prisma.user.findFirstOrThrow({
      where: { email: "sales@example.com" },
    });
    expect(
      await site.prisma.notification.count({
        where: {
          ...{ entityId: lead.id, recipientId: sales.id },
          ...{ templateKey: "crm.demo_opened", channel: "in_app" },
        },
      }),
    ).toBe(1);
    // Which of the two was proved isn't known, and the email may be a stranger's: no way back is written to it.
    expect(await site.notices(lead.id, "crm.demo_welcome")).toBe(0);

    const me = await site.enter(opened.body.data.entry);
    expect(me.type).toBe("demo");
    // Signing in moves the lead on, so that Sales sees who looked.
    expect((await site.leadOf(requestId)).status).toBe("demo_accessed");
    // The entry and the code each work once, and the addresses kept for the code are gone.
    const again = await site.post("/auth/demo/enter", { entry: opened.body.data.entry });
    expect(again.body.error.message).toBe(SIGN_IN_ERRORS.demoEntrySpent);
    expect((await site.verify(requestId, screenCode)).body.error.message).toBe(
      DEMO_REQUEST_ERRORS.invalidCode,
    );
    expect(
      await site.prisma.demoRequest.findUniqueOrThrow({ where: { id: requestId } }),
    ).toMatchObject({
      phone: null,
      email: null,
    });
  });

  it("opens for a mobile from abroad, and for an email alone, who both sign in with it again", async () => {
    const phone = site.freshBritish();
    const abroad = await site.open("Abroad", { phone, email: site.freshEmail() });
    expect((await site.leadOf(abroad.requestId)).contactConfirmedBy).toBe("either");
    const email = site.freshEmail();
    const byEmail = await site.open("Email", { email });
    const emailLead = await site.leadOf(byEmail.requestId);
    expect(emailLead.contactConfirmedBy).toBe("email");
    expect(await site.notices(emailLead.id, "crm.demo_welcome")).toBe(1);
    for (const address of [{ phone }, { email }]) {
      const asked = await site.post("/auth/client/code", address);
      const { screenCode } = asked.body.data;
      const granted = await site.post("/auth/client/sign-in", { ...address, code: screenCode });
      expect(granted.status).toBe(200);
    }
  });

  it("opens nothing for wrong codes, and burns the code after five", async () => {
    const asked = await site.ask("Wrong", { email: site.freshEmail() });
    const { requestId, screenCode } = asked.body.data;
    const guesses = await Promise.all(
      Array.from({ length: 8 }, () => site.verify(requestId, wrongFor(screenCode))),
    );
    for (const guess of guesses) {
      expect(guess.status).toBe(401);
      expect(guess.body.error.message).toBe(DEMO_REQUEST_ERRORS.invalidCode);
    }
    expect((await site.verify(requestId, screenCode)).status).toBe(401);
    expect(
      (await site.prisma.demoRequest.findUniqueOrThrow({ where: { id: requestId } })).attempts,
    ).toBe(5);
    const lead = await site.leadOf(requestId);
    expect(lead).toMatchObject({ status: "new", contactConfirmedAt: null });
    expect(await site.demoOf(lead.id)).toBeNull();
  });

  it("opens one demo for a code sent twice at the same moment", async () => {
    const { requestId, screenCode } = (await site.ask("Twice", { email: site.freshEmail() })).body
      .data;
    const both = await Promise.all([
      site.verify(requestId, screenCode),
      site.verify(requestId, screenCode),
    ]);
    expect(both.map(({ status }) => status).sort()).toEqual([200, 401]);
    const { id } = await site.leadOf(requestId);
    expect(await site.prisma.clientAccount.count({ where: { leadId: id } })).toBe(1);
  });

  it("refuses a late code, an unknown request, and one without the bot check", async () => {
    const { requestId, screenCode } = (await site.ask("Late", { email: site.freshEmail() })).body
      .data;
    await site.prisma.demoRequest.update({
      where: { id: requestId },
      data: { codeExpiresAt: new Date(Date.now() - 1000) },
    });
    expect((await site.verify(requestId, screenCode)).status).toBe(401);
    expect((await site.verify(randomUUID(), "123456")).body.error.message).toBe(
      DEMO_REQUEST_ERRORS.invalidCode,
    );
    expect((await site.ask("NoBot", { email: site.freshEmail() }, { botToken: "" })).status).toBe(
      400,
    );
  });

  it("needs the email, and saves nothing of somebody who gave only a mobile (AC-01.3)", async () => {
    const phone = site.freshPhone();
    for (const contact of [{}, { phone }, { phone, email: "" }]) {
      const refused = await site.ask("Mobile only", contact);
      expect(refused.status).toBe(400);
      expect(refused.body.error.details).toEqual([
        { path: "email", message: "Enter a full email address, such as name@email.com" },
      ]);
    }
    expect(await site.prisma.lead.count({ where: { name: `${TAG} Mobile only` } })).toBe(0);
  });

  it("corrects the lead of a mistyped address instead of making a second one", async () => {
    const first = await site.ask("Typo", { email: site.freshEmail() });
    const wrong = first.body.data.requestId as string;
    const lead = await site.leadOf(wrong);
    const email = site.freshEmail();
    const { requestId } = await site.open("Corrected", { email }, { replaces: wrong });
    expect(await site.leadOf(requestId)).toMatchObject({
      id: lead.id,
      email,
      name: `${TAG} Corrected`,
    });
    expect((await site.verify(wrong, first.body.data.screenCode)).status).toBe(401);
    // Nobody can rewrite a lead that somebody else has already confirmed.
    const other = await site.ask("Other", { email: site.freshEmail() }, { replaces: requestId });
    expect((await site.leadOf(other.body.data.requestId)).id).not.toBe(lead.id);
  });

  it("sends another code after the pause, three in all, and only the last one works", async () => {
    const asked = await site.ask("Again", { email: site.freshEmail() });
    const { requestId, screenCode } = asked.body.data;
    const early = await site.post(`/crm/demo-requests/${requestId}/code`);
    expect(early.status).toBe(429);
    expect(early.body.error.message).toBe(DEMO_REQUEST_ERRORS.tooSoon);
    const codes = [screenCode];
    for (let i = 0; i < 2; i += 1) {
      site.limits.letTimeGoBy();
      const again = await site.post(`/crm/demo-requests/${requestId}/code`);
      expect(again.status).toBe(200);
      expect(again.body.data).toMatchObject({ requestId, by: ["email"] });
      codes.push(again.body.data.screenCode);
    }
    site.limits.letTimeGoBy();
    const spent = await site.post(`/crm/demo-requests/${requestId}/code`);
    expect(spent.status).toBe(409);
    expect(spent.body.error.message).toBe(DEMO_REQUEST_ERRORS.startAgain);
    const [first, , last] = codes;
    if (first !== last) expect((await site.verify(requestId, first)).status).toBe(401);
    expect((await site.verify(requestId, last)).status).toBe(200);
  });

  it("enters nothing but a demo", async () => {
    const refused = await site.post("/auth/demo/enter", { entry: "not-an-entry" });
    expect(refused.status).toBe(401);
    expect(refused.body.error.message).toBe(SIGN_IN_ERRORS.demoEntrySpent);
  });
});
