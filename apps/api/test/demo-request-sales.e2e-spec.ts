import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DemoRequestSweep } from "../src/modules/crm/leads/demo-request.sweep.js";
import { startDemoRequests } from "./demo-requests.js";

// The code comes back in the answer (D-147), as it never does in production: no message arrives in a test run.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

const TAG = "E2E-DemoSales";
const MINUTE = 60_000;

/**
 * What Sales is told of the website's demo requests, and what becomes of its own work on their leads (D-442): nobody who
 * is in is reported as waiting, nobody is reported twice, and nothing planned on a lead is lost when two become one.
 */
describe("Sales and the demo requests of the website (e2e)", () => {
  let site: Awaited<ReturnType<typeof startDemoRequests>>;

  beforeAll(async () => {
    site = await startDemoRequests(TAG);
  });
  afterAll(() => site.stop());

  const at = (minutes: number) => new Date(Date.now() + minutes * MINUTE);
  const sweep = (minutes: number) => site.app.get(DemoRequestSweep).run(at(minutes));
  const waiting = (leadId: string) => site.notices(leadId, "crm.demo_requested");
  const asked = async (...args: Parameters<typeof site.ask>) => {
    site.limits.letTimeGoBy();
    const answer = await site.ask(...args);
    expect(answer.status).toBe(201);
    return answer.body.data as { requestId: string; screenCode: string };
  };

  it("makes one lead of a form sent twice, and doesn't report the first one", async () => {
    const contact = { email: site.freshEmail() };
    const first = await asked("Twice", contact);
    const { requestId } = await site.reopenLater("Twice again", contact);
    const kept = await site.leadOf(requestId);
    const left = await site.leadOf(first.requestId);
    expect(left).toMatchObject({ closedReason: "merged", duplicateOfLeadId: kept.id });
    await sweep(16);
    expect(await waiting(left.id)).toBe(0);
    expect((await site.verify(first.requestId, first.screenCode)).status).toBe(401);
  });

  it("doesn't report somebody Sales let in by hand", async () => {
    const { requestId } = await asked("By hand", { email: site.freshEmail() });
    const { id } = await site.leadOf(requestId);
    expect((await site.sales("post", `${id}/demo`)).status).toBe(200);
    await sweep(16);
    expect(await waiting(id)).toBe(0);
  });

  it("reports a lead once, though its form is corrected afterwards", async () => {
    const wrong = await asked("Corrects", { email: site.freshEmail() });
    const { id } = await site.leadOf(wrong.requestId);
    await sweep(16);
    const told = await waiting(id);
    expect(told).toBeGreaterThan(0);
    const right = await asked(
      "Corrects",
      { email: site.freshEmail() },
      { replaces: wrong.requestId },
    );
    expect((await site.leadOf(right.requestId)).id).toBe(id);
    await sweep(16);
    expect(await waiting(id)).toBe(told);
  });

  it("leaves a lead Sales has taken as it is, whatever is corrected", async () => {
    const wrong = await asked("Taken", { email: site.freshEmail() });
    const lead = await site.leadOf(wrong.requestId);
    const owner = await site.prisma.user.findFirstOrThrow({
      where: { email: "sales@example.com" },
    });
    await site.prisma.lead.update({ where: { id: lead.id }, data: { ownerUserId: owner.id } });
    const right = await asked("Taken", { email: site.freshEmail() }, { replaces: wrong.requestId });
    expect((await site.leadOf(right.requestId)).id).not.toBe(lead.id);
    expect((await site.leadOf(wrong.requestId)).email).toBe(lead.email);
  });

  it("moves a call planned on the second lead to the one that stays", async () => {
    const contact = { phone: site.freshPhone() };
    const first = await site.open("Planned", contact);
    const kept = await site.leadOf(first.requestId);
    const second = await asked("Planned again", contact);
    const { id } = await site.leadOf(second.requestId);
    const planned = await site.sales("post", `${id}/activities`, {
      ...{ activityType: "call", occurredAt: new Date().toISOString(), summary: "Ring on Monday" },
      nextFollowUpAt: at(3 * 24 * 60).toISOString(),
    });
    expect(planned.status).toBe(201);
    expect((await site.verify(second.requestId, second.screenCode)).status).toBe(200);
    const call = await site.prisma.leadActivity.findFirstOrThrow({
      where: { summary: "Ring on Monday", leadId: { in: [kept.id, id] } },
    });
    expect(call.leadId).toBe(kept.id);
  });

  it("confirms no address that the code didn't go to", async () => {
    const { requestId, screenCode } = await asked("Changed", { phone: site.freshPhone() });
    const { id } = await site.leadOf(requestId);
    expect((await site.sales("patch", id, { phone: site.freshPhone() })).status).toBe(200);
    expect((await site.verify(requestId, screenCode)).body.data.outcome).toBe("open");
    expect((await site.leadOf(requestId)).contactConfirmedBy).toBeNull();
  });

  it("lets a late code live its five minutes", async () => {
    const { requestId } = await asked("Late", { email: site.freshEmail() });
    await site.prisma.demoRequest.update({
      where: { id: requestId },
      data: { codeExpiresAt: at(63) },
    });
    const ended = async () =>
      (await site.prisma.demoRequest.findUniqueOrThrow({ where: { id: requestId } })).endedAt;
    await sweep(61);
    expect(await ended()).toBeNull();
    await sweep(64);
    expect(await ended()).not.toBeNull();
  });

  it("writes to the email a demo is opened by hand with, and to no other", async () => {
    const lead = await site.sales("post", "", {
      ...{ name: `${TAG} Invited`, source: "website" },
      ...{ phone: site.freshPhone(), email: site.freshEmail() },
    });
    const id = lead.body.data.id as string;
    expect((await site.sales("post", `${id}/demo`, { email: null })).status).toBe(200);
    expect(await site.notices(id, "crm.demo_granted")).toBe(0);
  });
});
