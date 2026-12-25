import type { Household } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { startMessages, todayAt, type MessagesSuite } from "./guest-messages-suite.js";

const HOUR = 60 * 60 * 1000;
const later = (hour: string, days: number): Date =>
  new Date(todayAt(hour).getTime() + days * 24 * HOUR);

/** What becomes of a batch between the team's yes and the guest's hands (phase 3 slice 3a, D-372). */
describe("Messages to guests on their way (e2e)", () => {
  let guests: MessagesSuite;

  beforeAll(async () => {
    guests = await startMessages("E2E-MessageRuns");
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
  const cancel = async (projectId: string, id: string) =>
    guests.batches(projectId, "post", `/${id}/cancel`);
  const statusOf = async (projectId: string, name: string) =>
    (await guests.messages(projectId)).get(name);

  describe("when guests are left alone", () => {
    it("waits for the morning with what is asked for at night, and sends it then once", async () => {
      const { projectId, invitationId } = await wedding("Late in the day", "Asha", "Bela");
      guests.setTime("21:00");
      const batch = await guests.send(projectId, { invitationId, ...EMAIL });
      expect(batch).toMatchObject({ state: "scheduled", counts: { homes: 2, waiting: 2 } });
      expect(batch.sendAt).toBe(later("09:00", 1).toISOString());
      await guests.runs.run();
      guests.setTime(later("08:59", 1));
      await guests.runs.run();
      expect(guests.emails).toEqual([]);

      guests.setTime(later("09:00", 1));
      await Promise.all([guests.runs.run(), guests.runs.run(), guests.runs.run()]);
      expect(guests.emails.map(({ address }) => address).sort()).toEqual([
        "asha@example.com",
        "bela@example.com",
      ]);
      expect((await guests.batch(projectId, batch.id)).state).toBe("done");
      await guests.runs.run();
      expect(guests.emails).toHaveLength(2);
    });

    it("stops one that is already in the mail server's queue, and lets it go in the morning", async () => {
      const { projectId, invitationId } = await wedding("In the queue", "Asha");
      const { prisma } = guests.suite;
      const batch = await guests.send(projectId, {
        invitationId,
        ...EMAIL,
        sendAt: todayAt("20:00").toISOString(),
      });
      // The run takes it a second before nine, and its turn in the queue comes at nine.
      guests.setTime("20:59");
      const clock = guests.runs.isOpen.bind(guests.runs);
      let asked = 0;
      guests.runs.isOpen = async () => {
        asked += 1;
        if (asked === 3) guests.setTime("21:00");
        return clock();
      };
      await guests.runs.run(batch.id);
      guests.runs.isOpen = clock;
      expect(guests.emails).toEqual([]);
      const [row] = await prisma.invitationRecipient.findMany({ where: { batchId: batch.id } });
      expect(row).toMatchObject({ status: "waiting", handedAt: null });
      guests.setTime(later("09:00", 1));
      await guests.runs.run();
      expect(guests.emails).toHaveLength(1);
    });
  });

  describe("when things have changed before its time", () => {
    const TONIGHT = todayAt("19:00").toISOString();
    const schedule = (projectId: string, invitationId: string, extra: object = {}) =>
      guests.send(projectId, { invitationId, ...EMAIL, sendAt: TONIGHT, ...extra });
    const evening = async (): Promise<void> => {
      guests.setTime("19:00");
      await guests.runs.run();
    };

    it("leaves out who answered meanwhile, and who is off the list", async () => {
      const projectId = await guests.rsvpWedding("Answered meanwhile");
      const functionId = (await guests.add(projectId)).id;
      const homes = [
        await home(projectId, "Asha"),
        await home(projectId, "Bela"),
        await home(projectId, "Chitra"),
      ];
      for (const { guests: people } of homes) {
        await guests.answer(projectId, people[0]?.id ?? "", functionId, "no_response");
      }
      const invitationId = await guests.invitation(projectId, { type: "reminder" });
      const batch = await schedule(projectId, invitationId, { unansweredOnly: true });
      expect(batch.counts.homes).toBe(3);
      const { prisma } = guests.suite;
      await prisma.guestFunctionAttendance.updateMany({
        where: { guest: { familyGroupId: homes[0]?.id ?? "" } },
        data: { status: "attending", respondedAt: new Date(), responseSource: "ampm_call" },
      });
      const gone = `/households/${homes[1]?.id}`;
      expect((await guests.on(guests.rsvp.subject, "delete", projectId, gone)).status).toBeLessThan(
        300,
      );
      await evening();
      expect(guests.emails.map(({ address }) => address)).toEqual(["chitra@example.com"]);
      expect(await statusOf(projectId, "Asha")).toMatchObject({
        status: "cancelled",
        reason: "answered",
      });
      expect(await statusOf(projectId, "Bela")).toMatchObject({
        status: "cancelled",
        reason: "left_list",
      });
    });

    it("does not send words the family no longer stands by, nor for a wedding that is closed", async () => {
      const { prisma } = guests.suite;
      const first = await wedding("Other words", "Asha");
      await schedule(first.projectId, first.invitationId);
      await prisma.invitationVersion.updateMany({
        where: { invitationId: first.invitationId },
        data: { status: "superseded" },
      });
      const second = await wedding("Closed since", "Asha");
      await schedule(second.projectId, second.invitationId);
      await prisma.weddingProject.update({
        where: { id: second.projectId },
        data: { status: "closed" },
      });
      await evening();
      expect(guests.emails).toEqual([]);
      expect(await statusOf(first.projectId, "Asha")).toMatchObject({ reason: "words_changed" });
      expect(await statusOf(second.projectId, "Asha")).toMatchObject({ reason: "called_off" });
    });

    it("sends nothing while the guest list is switched off", async () => {
      const { projectId, invitationId } = await wedding("Switched off", "Asha");
      await schedule(projectId, invitationId);
      await guests.guestList(false);
      await evening();
      expect(guests.emails).toEqual([]);
      await guests.guestList(true);
      await evening();
      expect(guests.emails).toHaveLength(1);
    });

    it("can be called off until it goes, once", async () => {
      const { projectId, invitationId } = await wedding("Called off", "Asha");
      await home(projectId, "Bela", { email: null, phone: "+91 98765 00311" });
      const batch = await schedule(projectId, invitationId);
      const res = await cancel(projectId, batch.id);
      expect(res.body.data).toMatchObject({ state: "cancelled", counts: { cancelled: 2 } });
      await evening();
      expect(guests.emails).toEqual([]);
      expect((await cancel(projectId, batch.id)).status).toBe(200);
      expect((await guests.batches(projectId, "post", `/${batch.id}/retry`)).status).toBe(409);

      // Called off with one message sent and one still with the team, only the second is.
      const now = await guests.send(projectId, { invitationId, ...EMAIL });
      expect(now.state).toBe("by_hand");
      expect((await cancel(projectId, now.id)).body.data.counts).toMatchObject({
        sent: 1,
        cancelled: 1,
      });
      const done = await guests.send(projectId, {
        invitationId,
        ...EMAIL,
        side: "bride",
        again: true,
      });
      await cancel(projectId, done.id);
      const all = await guests.send(projectId, {
        invitationId,
        ...EMAIL,
        again: true,
        householdIds: [(await statusOf(projectId, "Asha"))?.household.id ?? ""],
      });
      expect(all.state).toBe("done");
      expect((await cancel(projectId, all.id)).status).toBe(409);
    });
  });
});
