import type { GuestBatch, Household } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { ENV } from "../src/env.js";
import { EmailDeliveryRepository } from "../src/modules/admin/notification/email-delivery.repository.js";
import { WhatsappDeliveryService } from "../src/modules/admin/notification/whatsapp-delivery.service.js";
import { WhatsappProviderError } from "../src/modules/admin/notification/whatsapp.adapter.js";
import { startMessages, todayAt, type MessagesSuite } from "./guest-messages-suite.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** What the mail server and a WhatsApp provider say of a guest's message (phase 3 slice 3a, D-372). */
describe("What came of the messages to guests (e2e)", () => {
  let guests: MessagesSuite;

  beforeAll(async () => {
    guests = await startMessages("E2E-MessageOutcomes");
  });
  beforeEach(() => {
    guests.setTime("12:00");
    guests.whatsapp(null);
    guests.emails.length = 0;
    guests.whatsapps.length = 0;
  });
  afterAll(() => guests.suite.close());

  const home = (projectId: string, name: string, extra: object = {}): Promise<Household> =>
    guests.household(projectId, {
      name,
      guests: [{ firstName: name, email: `${name.toLowerCase()}@example.com`, ...extra }],
    });
  /** A wedding with these homes, each with an email, and an invitation the family said yes to. */
  async function wedding(name: string, ...names: readonly string[]) {
    const projectId = await guests.rsvpWedding(name);
    for (const each of names) await home(projectId, each);
    return { projectId, invitationId: await guests.invitation(projectId) };
  }
  const EMAIL = { channel: "email" } as const;
  const statusOf = async (projectId: string, name: string) =>
    (await guests.messages(projectId)).get(name);

  describe("what came of it", () => {
    const reported = async (change: "delivered" | "failed") => {
      const id = guests.emails.at(-1)?.notice?.id ?? "";
      const { providerRef } = await guests.suite.prisma.notification.findFirstOrThrow({
        where: { id },
      });
      const deliveries = guests.suite.app.get(EmailDeliveryRepository);
      return deliveries.markByProviderRef(providerRef ?? "", change, new Date());
    };

    it("follows an email to its arrival, or back, and tries again what failed", async () => {
      const { projectId, invitationId } = await wedding("There and back", "Asha");
      const batch: GuestBatch = await guests.send(projectId, { invitationId, ...EMAIL });
      expect(await reported("delivered")).toBe(1);
      expect(await statusOf(projectId, "Asha")).toMatchObject({
        status: "delivered",
        deliveredAt: expect.any(String),
      });
      expect(await reported("failed")).toBe(1);
      expect(await statusOf(projectId, "Asha")).toMatchObject({
        status: "failed",
        reason: "bounced",
      });

      const again = await guests.batches(projectId, "post", `/${batch.id}/retry`);
      expect(again.body.data).toEqual({ homes: 1 });
      expect(guests.emails).toHaveLength(2);
      expect(await statusOf(projectId, "Asha")).toMatchObject({ status: "sent", reason: null });
      const none = await guests.batches(projectId, "post", `/${batch.id}/retry`);
      expect(none.body.data).toEqual({ homes: 0 });
    });

    it("no longer writes to an address a message came back from", async () => {
      const { projectId, invitationId } = await wedding("Gone address", "Asha");
      const address = "asha@example.com";
      const { prisma } = guests.suite;
      await prisma.emailSuppression.create({ data: { address, reason: "bounced" } });
      try {
        expect(await guests.check(projectId, { invitationId, ...EMAIL })).toMatchObject({
          byEmail: 0,
          unreachable: 1,
        });
      } finally {
        await prisma.emailSuppression.deleteMany({ where: { address } });
      }
    });

    it("finds a message again that was held and never reached the queue, and gives up on one lost for a day", async () => {
      const { projectId, invitationId } = await wedding("Lost on the way", "Asha", "Bela");
      const batch = await guests.send(projectId, {
        invitationId,
        ...EMAIL,
        sendAt: todayAt("13:00").toISOString(),
      });
      const { prisma } = guests.suite;
      const held = { status: "sending", channel: "email" } as const;
      await prisma.invitationRecipient.updateMany({
        where: { batchId: batch.id },
        data: { ...held, handedAt: todayAt("13:00") },
      });
      guests.setTime("13:09");
      await guests.runs.run();
      expect(guests.emails).toEqual([]);
      const bela = await statusOf(projectId, "Bela");
      await prisma.notification.create({
        data: {
          recipientType: "guest",
          recipientId: projectId,
          channel: "email",
          templateKey: "guest_message.invitation",
          entityType: "invitation_recipient",
          entityId: bela?.id ?? null,
          createdAt: todayAt("13:01"),
        },
      });
      guests.setTime("13:11");
      await guests.runs.run();
      expect(guests.emails.map(({ address }) => address)).toEqual(["asha@example.com"]);
      expect((await statusOf(projectId, "Bela"))?.status).toBe("sending");
      guests.setTime(new Date(todayAt("13:01").getTime() + DAY_MS));
      await guests.runs.run();
      expect(await statusOf(projectId, "Bela")).toMatchObject({
        status: "failed",
        reason: "gave_up",
      });
    });
  });

  describe("AC-28.3: with a WhatsApp provider", () => {
    it("writes on WhatsApp only to a household that said yes, and by email to one that did not", async () => {
      const projectId = await guests.rsvpWedding("With a provider");
      const both = { phone: "+91 98765 00321", whatsappNumber: "+91 98765 00322" };
      const yes = await home(projectId, "Asha", both);
      await home(projectId, "Bela", { phone: "+91 98765 00323" });
      await home(projectId, "Chitra", { email: null, phone: "+91 98765 00324" });
      const optedIn = { whatsappOptInAt: new Date() };
      await guests.suite.prisma.familyGroup.update({ where: { id: yes.id }, data: optedIn });
      const invitationId = await guests.invitation(projectId);
      guests.whatsapp(() => undefined);
      const ask = { invitationId, channel: "whatsapp" } as const;
      expect(await guests.check(projectId, ask)).toMatchObject({
        byWhatsapp: 1,
        byEmail: 1,
        byHand: 1,
      });
      await guests.send(projectId, ask);
      expect(guests.whatsapps).toMatchObject([
        { to: "+919876500322", templateName: "ampm_guest_invitation", params: { length: 5 } },
      ]);
      expect(guests.emails.map(({ address }) => address)).toEqual(["bela@example.com"]);
      expect(await statusOf(projectId, "Asha")).toMatchObject({
        channel: "whatsapp",
        status: "sent",
      });
      expect(await statusOf(projectId, "Chitra")).toMatchObject({ status: "by_hand" });
    });

    it("emails who the provider took a message for and then could not reach, and says so without an email (D-439)", async () => {
      const projectId = await guests.rsvpWedding("Came back later");
      const phone = "+91 98765 00341";
      await home(projectId, "Asha", { phone });
      await home(projectId, "Bela", { email: null, phone });
      const { app, prisma } = guests.suite;
      const data = { whatsappOptInAt: new Date() };
      await prisma.familyGroup.updateMany({ where: { projectId }, data });
      const invitationId = await guests.invitation(projectId);
      guests.whatsapp(() => undefined);
      // Meta can report: only then are the words of a message kept until it does.
      Object.assign(app.get<object>(ENV), { WHATSAPP_APP_SECRET: "change-me" });
      await guests.send(projectId, { invitationId, channel: "whatsapp" });
      expect(guests.whatsapps).toHaveLength(2);
      expect(guests.emails).toEqual([]);
      const timestamp = String(Math.floor(Date.now() / 1000));
      const statuses = guests.whatsappIds.map((id) => ({ id, status: "failed", timestamp }));
      const entry = [{ changes: [{ field: "messages", value: { statuses } }] }];
      const report = Buffer.from(JSON.stringify({ object: "whatsapp_business_account", entry }));
      for (const _ of ["first", "again"]) await app.get(WhatsappDeliveryService).ingest(report);
      expect(guests.emails.map(({ address }) => address)).toEqual(["asha@example.com"]);
      expect(guests.emails[0]?.content).toMatchObject({ text: expect.stringContaining("Asha") });
      expect(await statusOf(projectId, "Asha")).toMatchObject({ channel: "email", status: "sent" });
      expect(await statusOf(projectId, "Bela")).toMatchObject({
        status: "failed",
        reason: "refused",
      });
    });

    it("emails who the provider cannot reach, and says so when there is no email either", async () => {
      const projectId = await guests.rsvpWedding("Refused there");
      const phone = "+91 98765 00331";
      await home(projectId, "Asha", { phone });
      await home(projectId, "Bela", { email: null, phone });
      await guests.suite.prisma.familyGroup.updateMany({
        where: { projectId },
        data: { whatsappOptInAt: new Date() },
      });
      const invitationId = await guests.invitation(projectId);
      guests.whatsapp(() => {
        throw new WhatsappProviderError("131026", true);
      });
      await guests.send(projectId, { invitationId, channel: "whatsapp" });
      expect(guests.emails.map(({ address }) => address)).toEqual(["asha@example.com"]);
      expect(await statusOf(projectId, "Asha")).toMatchObject({ channel: "email", status: "sent" });
      expect(await statusOf(projectId, "Bela")).toMatchObject({
        status: "failed",
        reason: "refused",
      });
    });
  });
});
