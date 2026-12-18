import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";

import { DEVICE_ID_HEADER, deviceId } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import {
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
  type NotificationDelivery,
} from "../src/modules/admin/notification/notification.adapter.js";
import { startApi } from "./start-api.js";

// The client sign-in below reads the code from the answer (D-147's temporary on-screen code).
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

const MAC_CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/**
 * The new-device sign-in notice (D-232, AC-17.8), end to end. A client's number takes one code every 30
 * seconds, so each case signs a new client in once, with the account's earlier devices put in place.
 */
describe("New-device sign-in notice (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let ipSeq = 0;

  const mails: NotificationDelivery[] = [];

  beforeAll(async () => {
    ({ app } = await startApi());
    app.set("trust proxy", true);
    prisma = app.get(PrismaService);
    // The email's variables are cleared once sent, so the test reads what the adapter was given.
    const email = app.get<NotificationAdapters>(NOTIFICATION_ADAPTERS).for("email");
    const send = email.send.bind(email);
    vi.spyOn(email, "send").mockImplementation(async (delivery) => {
      mails.push(delivery);
      return send(delivery);
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const freshIp = () => `10.48.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`;
  const newDeviceId = () => randomBytes(32).toString("base64url");
  const hashOf = (id: string) => createHash("sha256").update(id).digest("hex");

  async function activeClient(earlierDevices: readonly string[] = []) {
    const phone = `+919${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;
    const user = await prisma.user.create({
      data: {
        userType: "client",
        status: "active",
        name: "Dev Ice",
        email: `device-${randomUUID()}@example.com`,
        phone,
        identitySubject: `local:device-${randomUUID()}`,
        devices: {
          create: earlierDevices.map((id) => ({
            deviceHash: hashOf(id),
            label: "Safari on iPhone",
          })),
        },
      },
      select: { id: true },
    });
    return { id: user.id, phone };
  }

  async function signIn(phone: string, device: string | null) {
    const post = (path: string, body: object) => {
      const call = request(app.getHttpServer())
        .post(path)
        .set("X-Forwarded-For", freshIp())
        .set("user-agent", MAC_CHROME);
      return (device ? call.set(DEVICE_ID_HEADER, device) : call).send(body);
    };
    const { screenCode } = (await post("/auth/client/code", { phone })).body.data;
    const granted = await post("/auth/client/sign-in", { phone, code: screenCode });
    expect(granted.status).toBe(200);
    return granted;
  }

  const notices = (userId: string) =>
    prisma.notification.findMany({
      where: { recipientId: userId, templateKey: "auth.new_device" },
    });

  it("records an account's first device quietly", async () => {
    const client = await activeClient();
    await signIn(client.phone, newDeviceId());
    const devices = await prisma.userDevice.findMany({ where: { userId: client.id } });
    expect(devices).toHaveLength(1);
    expect(devices[0]?.label).toBe("Chrome on macOS");
    expect(await notices(client.id)).toHaveLength(0);
  });

  it("emails a notice for a device the account has not used, naming it", async () => {
    const client = await activeClient([newDeviceId()]);
    const device = newDeviceId();
    await signIn(client.phone, device);
    const sent = await notices(client.id);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.channel).toBe("email");
    const isNotice = (d: NotificationDelivery) =>
      d.recipientId === client.id && d.templateKey === "auth.new_device";
    await vi.waitFor(() => expect(mails.some(isNotice)).toBe(true));
    const mail = mails.find(isNotice);
    const text = mail?.content.kind === "email" ? mail.content.text : "";
    expect(text).toContain("Chrome on macOS");
    expect(text).toMatch(/IST\./);
    expect(text).toContain("contact AMPM");
    const kept = await prisma.userDevice.findMany({ where: { userId: client.id } });
    expect(kept.map((row) => row.deviceHash)).toContain(hashOf(device));
    expect(JSON.stringify(kept)).not.toContain(device);
  });

  it("says nothing on a device the account knows, and moves its last-seen time", async () => {
    const device = newDeviceId();
    const client = await activeClient([device, newDeviceId()]);
    const before = await prisma.userDevice.findFirstOrThrow({
      where: { userId: client.id, deviceHash: hashOf(device) },
    });
    const granted = await signIn(client.phone, device);
    expect(granted.headers[DEVICE_ID_HEADER]).toBeUndefined();
    const after = await prisma.userDevice.findFirstOrThrow({ where: { id: before.id } });
    expect(after.lastSeenAt.getTime()).toBeGreaterThan(before.lastSeenAt.getTime());
    expect(await notices(client.id)).toHaveLength(0);
  });

  it("hands a sign-in without a well-formed device id a new one, and counts it as a new device", async () => {
    const client = await activeClient([newDeviceId()]);
    const granted = await signIn(client.phone, "not a device id");
    const issued = granted.headers[DEVICE_ID_HEADER];
    expect(deviceId.safeParse(issued).success).toBe(true);
    const kept = await prisma.userDevice.findMany({ where: { userId: client.id } });
    expect(kept.map((row) => row.deviceHash)).toContain(hashOf(String(issued)));
    expect(await notices(client.id)).toHaveLength(1);
  });
});
