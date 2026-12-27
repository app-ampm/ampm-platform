import { createHmac, randomBytes, randomUUID } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { NotificationRepository } from "../src/modules/admin/notification/notification.repository.js";
import { startApi } from "./start-api.js";

const KEY = randomBytes(24);
const SECRET = `whsec_${KEY.toString("base64")}`;
/** Every fixture's svix-id, address and Message-ID carries this, so cleanup is self-contained. */
const TAG = `e2e-dlv-${randomUUID().slice(0, 8)}`;
const BOUNCED = `${TAG}-bounced@example.com`;

/**
 * Resend's delivery reports end to end (W2 slice 2d, D-213): only a correctly signed, fresh event is
 * stored; a permanent bounce or a complaint puts the address on the suppression list, which the send
 * path's repository then reports; the email's row moves by its Message-ID; a redelivery is a no-op.
 */
describe("Resend delivery reports (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const saved = process.env["RESEND_WEBHOOK_SECRET"];

  function report(id: string, body: object, opts: { key?: Buffer; at?: number } = {}) {
    const raw = JSON.stringify(body);
    const stamp = String(Math.floor((opts.at ?? Date.now()) / 1000));
    const signature = createHmac("sha256", opts.key ?? KEY)
      .update(`${id}.${stamp}.${raw}`)
      .digest("base64");
    return request(app.getHttpServer())
      .post("/notifications/webhooks/resend")
      .set("content-type", "application/json")
      .set("svix-id", id)
      .set("svix-timestamp", stamp)
      .set("svix-signature", `v1,${signature}`)
      .send(raw);
  }

  const event = (type: string, messageId: string, to: string, extra: object = {}) => ({
    type,
    created_at: new Date().toISOString(),
    data: { email_id: `em_${messageId}`, message_id: messageId, to: [to], subject: "x", ...extra },
  });

  async function sentRow(messageId: string): Promise<string> {
    const row = await prisma.notification.create({
      data: {
        recipientType: "external",
        recipientId: randomUUID(),
        channel: "email",
        templateKey: "hotel_form.link",
        status: "sent",
        providerRef: `<${messageId}>`,
        sentAt: new Date(),
      },
      select: { id: true },
    });
    return row.id;
  }

  const statusOf = async (id: string) =>
    (await prisma.notification.findFirst({ where: { id }, select: { status: true } }))?.status;

  beforeAll(async () => {
    process.env["RESEND_WEBHOOK_SECRET"] = SECRET;
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.emailSuppression.deleteMany({ where: { address: { startsWith: TAG } } });
    await prisma.notification.deleteMany({ where: { providerRef: { contains: TAG } } });
    await prisma.webhookEvent.deleteMany({ where: { eventId: { startsWith: TAG } } });
    await app.close();
    if (saved === undefined) delete process.env["RESEND_WEBHOOK_SECRET"];
    else process.env["RESEND_WEBHOOK_SECRET"] = saved;
  });

  it("refuses a wrong key or a stale timestamp and stores nothing", async () => {
    const body = event("email.bounced", `${TAG}-m0@ampmverse.com`, BOUNCED);
    await report(`${TAG}-bad`, body, { key: randomBytes(24) }).expect(401);
    await report(`${TAG}-old`, body, { at: Date.now() - 10 * 60_000 }).expect(401);
    expect(await prisma.webhookEvent.count({ where: { eventId: { startsWith: TAG } } })).toBe(0);
  });

  it("AC-29.6: suppresses a permanently bounced address once and fails its email, whatever the redeliveries", async () => {
    const messageId = `${TAG}-m1@ampmverse.com`;
    const rowId = await sentRow(messageId);
    const body = event("email.bounced", messageId, BOUNCED.toUpperCase(), {
      bounce: { type: "Permanent", subType: "General", message: "no such mailbox" },
    });
    await report(`${TAG}-1`, body).expect(200);
    await report(`${TAG}-1`, body).expect(200);
    expect(await statusOf(rowId)).toBe("failed");
    const rows = await prisma.emailSuppression.findMany({ where: { address: BOUNCED } });
    expect(rows.map((row) => row.reason)).toEqual(["bounced"]);
    const stored = await prisma.webhookEvent.findMany({ where: { eventId: `${TAG}-1` } });
    expect(stored.map((row) => row.status)).toEqual(["processed"]);
    expect(JSON.stringify(stored[0]?.payload)).not.toContain("subject");
    await expect(
      app.get(NotificationRepository).isEmailSuppressed(` ${BOUNCED.toUpperCase()} `),
    ).resolves.toBe(true);
  });

  it("AC-29.6: marks a delivered email, suppresses a complaint, and ignores a transient bounce or an open", async () => {
    const delivered = `${TAG}-m2@ampmverse.com`;
    const rowId = await sentRow(delivered);
    await report(`${TAG}-2`, event("email.delivered", delivered, `${TAG}-ok@example.com`)).expect(
      200,
    );
    expect(await statusOf(rowId)).toBe("delivered");
    const row = await prisma.notification.findFirstOrThrow({ where: { id: rowId } });
    expect(row).toMatchObject({ channel: "email", templateKey: "hotel_form.link" });
    expect([row.sentAt, row.deliveredAt]).toEqual([expect.any(Date), expect.any(Date)]);

    await report(
      `${TAG}-3`,
      event("email.complained", delivered, `${TAG}-spam@example.com`),
    ).expect(200);
    const soft = event("email.bounced", `${TAG}-m4@ampmverse.com`, `${TAG}-soft@example.com`, {
      bounce: { type: "Transient", subType: "MailboxFull" },
    });
    await report(`${TAG}-4`, soft).expect(200);
    await report(`${TAG}-5`, event("email.opened", delivered, `${TAG}-ok@example.com`)).expect(200);

    const suppressed = await prisma.emailSuppression.findMany({
      where: { address: { startsWith: TAG } },
      orderBy: { address: "asc" },
    });
    expect(suppressed.map((row) => [row.address, row.reason])).toEqual([
      [BOUNCED, "bounced"],
      [`${TAG}-spam@example.com`, "complained"],
    ]);
    expect(await statusOf(rowId)).toBe("delivered");
    const opened = await prisma.webhookEvent.findFirst({ where: { eventId: `${TAG}-5` } });
    expect(opened?.status).toBe("ignored");
  });
});
