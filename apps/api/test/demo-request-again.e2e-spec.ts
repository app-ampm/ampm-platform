import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DemoRequestSweep } from "../src/modules/crm/leads/demo-request.sweep.js";
import { startDemoRequests } from "./demo-requests.js";

// The code comes back in the answer (D-147), as it never does in production: no message arrives in a test run.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

const TAG = "E2E-DemoAgain";
const MINUTE = 60_000;

/**
 * Whoever asks for the demo and is known already, and what Sales makes of the leads (Flow 1, D-442): somebody who has a
 * demo goes back to it, a client is told to sign in, and a demo Sales ended stays ended; an address somebody else uses is
 * never told; and Sales hears of whoever never got in.
 */
describe("The demo from the website, asked for again, and Sales (e2e)", () => {
  let site: Awaited<ReturnType<typeof startDemoRequests>>;

  beforeAll(async () => {
    site = await startDemoRequests(TAG);
  });
  afterAll(() => site.stop());

  it("lets whoever has a demo back into it, and keeps them one lead", async () => {
    const contact = { phone: site.freshPhone() };
    const first = await site.open("Back", contact);
    const { userId } = await site.enter(first.opened.entry);
    const demoLead = await site.leadOf(first.requestId);
    const again = await site.reopenLater("Back again", contact, { requirements: "By the sea" });
    expect((await site.enter(again.opened.entry)).userId).toBe(userId);
    expect(await site.leadOf(again.requestId)).toMatchObject({
      ...{ status: "closed", closedReason: "merged", duplicateOfLeadId: demoLead.id },
    });
    const activity = await site.prisma.leadActivity.findFirst({
      where: { leadId: demoLead.id },
      orderBy: { createdAt: "desc" },
    });
    expect(activity?.summary).toContain("By the sea");
  });

  it("moves the demo of a lead that came to nothing to their new one", async () => {
    const contact = { phone: site.freshPhone() };
    const first = await site.open("Closed", contact);
    const { userId } = await site.enter(first.opened.entry);
    const old = await site.leadOf(first.requestId);
    await site.prisma.lead.update({
      where: { id: old.id },
      data: { status: "closed", closedReason: "No answer", closedAt: new Date() },
    });
    const again = await site.reopenLater("Closed again", contact);
    const lead = await site.leadOf(again.requestId);
    expect(lead.status).toBe("demo_offered");
    expect((await site.demoOf(lead.id)).userId).toBe(userId);
  });

  it("keeps a demo that Sales ended closed, and tells Sales they asked", async () => {
    const contact = { phone: site.freshPhone() };
    const first = await site.open("Ended", contact);
    const old = await site.leadOf(first.requestId);
    await site
      .http()
      .post(`/crm/leads/${old.id}/demo/revoke`)
      .set("authorization", await site.sm())
      .expect(200);
    const again = await site.reopenLater("Ended again", contact);
    expect(again.opened).toEqual({ outcome: "ended" });
    const lead = await site.leadOf(again.requestId);
    expect(await site.notices(lead.id, "crm.demo_requested")).toBeGreaterThan(0);
    expect(await site.demoOf(lead.id)).toBeNull();
  });

  it("tells a client to sign in, and never says that an address is somebody else's", async () => {
    const phone = site.freshPhone();
    const email = site.freshEmail();
    await site.prisma.user.create({
      data: {
        ...{ userType: "client", status: "active", name: `${TAG} Client`, email, phone },
        identitySubject: `local:demo-request-${randomUUID()}`,
      },
    });
    expect((await site.open("Client", { phone, email })).opened).toEqual({ outcome: "client" });
    // Somebody's own mobile with a client's email: a demo of their own, on the mobile alone.
    const stranger = site.freshPhone();
    const taken = site.freshEmail();
    await site.prisma.user.create({
      data: {
        ...{ userType: "client", status: "active", name: `${TAG} Client two`, email: taken },
        identitySubject: `local:demo-request-${randomUUID()}`,
      },
    });
    const other = await site.open("Stranger", { phone: stranger, email: taken });
    expect(other.opened.outcome).toBe("open");
    const lead = await site.leadOf(other.requestId);
    expect(await site.demoOf(lead.id)).toMatchObject({ phone: stranger, email: null });
    expect(await site.notices(lead.id, "crm.demo_welcome")).toBe(0);
  });

  it("tells Sales once of whoever didn't get in, and forgets the addresses after an hour", async () => {
    const sweep = site.app.get(DemoRequestSweep);
    const { requestId } = (await site.ask("Waiting", { phone: site.freshPhone() })).body.data;
    const lead = await site.leadOf(requestId);
    const at = (minutes: number) => new Date(Date.now() + minutes * MINUTE);
    await sweep.run(at(5));
    expect(await site.notices(lead.id, "crm.demo_requested")).toBe(0);
    await sweep.run(at(16));
    const told = await site.notices(lead.id, "crm.demo_requested");
    expect(told).toBeGreaterThan(0);
    await sweep.run(at(21));
    expect(await site.notices(lead.id, "crm.demo_requested")).toBe(told);
    await sweep.run(at(61));
    expect(
      await site.prisma.demoRequest.findUniqueOrThrow({ where: { id: requestId } }),
    ).toMatchObject({
      ...{ phone: null, email: null, endedAt: expect.any(Date) },
    });
    expect((await site.post(`/crm/demo-requests/${requestId}/code`)).status).toBe(409);
  });

  it("lets Sales edit a lead whose demo opened by itself before anybody has taken it", async () => {
    const { requestId } = await site.open("Unowned", { phone: site.freshPhone() });
    const { id } = await site.leadOf(requestId);
    const patch = async (body: object) =>
      site
        .http()
        .patch(`/crm/leads/${id}`)
        .set("authorization", await site.sm())
        .send(body);
    const edited = await patch({ guestEstimate: 220 });
    expect(edited.status).toBe(200);
    expect(edited.body.data.contactConfirmedBy).toBe("mobile");
    expect((await patch({ status: "follow_up" })).status).toBe(400);
    // Another mobile than the one they confirmed is not a confirmed one.
    const changed = await patch({ phone: site.freshPhone() });
    expect(changed.body.data).toMatchObject({ contactConfirmedAt: null, contactConfirmedBy: null });
  });
});
