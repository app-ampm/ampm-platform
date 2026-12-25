import type { GuestBatch, GuestReminders, GuestRemindersInput } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { GuestReminderRuns } from "../src/modules/guests/messages/guest-reminder-runs.service.js";
import { auditsOf, faultsOf } from "./functions-suite.js";
import { startMessages, todayAt, type MessagesSuite } from "./guest-messages-suite.js";
import type { Login } from "./weddings-suite.js";

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number, hour = "09:02"): Date =>
  new Date(todayAt(hour).getTime() + days * DAY);
const dayIn = (days: number): string => {
  const at = new Date(inDays(days).getTime() + 5.5 * 60 * 60 * 1000);
  return at.toISOString().slice(0, 10);
};

/** The reminders that go out by themselves (AC-10.10, phase 3 slice 3c, D-375). */
describe("Reminding the guests by a schedule (e2e)", () => {
  let guests: MessagesSuite;
  let schedule: GuestReminderRuns;
  let manager: Login;
  let host: Login;

  beforeAll(async () => {
    guests = await startMessages("E2E-Reminders");
    schedule = guests.suite.app.get(GuestReminderRuns);
    manager = await guests.suite.staff("manager", "project_manager");
    host = await guests.suite.staff("host", "hospitality");
  });
  beforeEach(async () => {
    guests.setTime("12:00");
    guests.whatsapp(null);
    guests.emails.length = 0;
    guests.whatsapps.length = 0;
    // One test's wedding is not reminded in another's.
    await guests.suite.prisma.weddingGuestSettings.updateMany({
      data: { reminderInvitationId: null, reminderHindiInvitationId: null },
    });
  });
  afterAll(() => guests.suite.close());

  const reminders = (
    projectId: string,
    body?: GuestRemindersInput,
    subject = guests.rsvp.subject,
  ) => guests.on(subject, body ? "put" : "get", projectId, "/guest-reminders", body);
  const choose = async (projectId: string, body: GuestRemindersInput): Promise<GuestReminders> => {
    const res = await reminders(projectId, body);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data as GuestReminders;
  };
  const batches = async (projectId: string): Promise<GuestBatch[]> =>
    (await guests.batches(projectId, "get")).body.data.items as GuestBatch[];

  /** A wedding whose homes are asked to the Haldi and were sent the invitation at noon today. */
  async function invited(name: string, ...names: readonly string[]) {
    const projectId = await guests.rsvpWedding(name, manager, host);
    const haldi = (await guests.add(projectId, { name: "Haldi" })).id;
    const homes = new Map<string, { id: string; guestId: string }>();
    for (const each of names) {
      const { id, guests: people } = await guests.household(projectId, {
        name: each,
        guests: [
          {
            firstName: each,
            email: `${each.toLowerCase()}@example.com`,
            phone: "+91 98765 00201",
            functionIds: [haldi],
          },
        ],
      });
      homes.set(each, { id, guestId: people[0]?.id ?? "" });
    }
    await guests.send(projectId, {
      invitationId: await guests.invitation(projectId),
      channel: "email",
    });
    guests.emails.length = 0;
    const reminder = await guests.invitation(projectId, {
      type: "reminder",
      title: "First reminder",
      words: "We hope to hear from you.",
    });
    const answered = (each: string) =>
      guests.on(
        guests.rsvp.subject,
        "post",
        projectId,
        `/households/${homes.get(each)?.id}/replies`,
        {
          channel: "phone",
          answers: [
            { guestId: homes.get(each)?.guestId, functionId: haldi, status: "not_attending" },
          ],
        },
      );
    return { projectId, reminder, homes, answered };
  }

  describe("AC-10.10: on the days AMPM set", () => {
    it("reminds who has not answered on day 7 and 14, once each, and nobody on the days between", async () => {
      const { projectId, reminder, answered } = await invited("By schedule", "Asha", "Bela");
      expect(await choose(projectId, { invitationId: reminder })).toMatchObject({
        invitation: { id: reminder, title: "First reminder", isAgreed: true },
        hindiInvitation: null,
        policy: { everyDays: 7, times: 2 },
        next: { on: dayIn(7), homes: 2 },
      });
      const run = async (days: number): Promise<string[]> => {
        guests.emails.length = 0;
        guests.setTime(inDays(days));
        await schedule.run();
        return guests.emails.map(({ address }) => address ?? "").sort();
      };
      expect(await run(6)).toEqual([]);
      expect(await run(7)).toEqual(["asha@example.com", "bela@example.com"]);
      expect(guests.emails[0]?.templateKey).toBe("guest_message.reminder");
      // The same morning again, and the next one.
      expect(await run(7)).toEqual([]);
      expect(await run(8)).toEqual([]);
      expect((await answered("Bela")).status).toBe(201);
      expect(await run(14)).toEqual(["asha@example.com"]);
      expect(await run(21)).toEqual([]);

      const [second, first] = await batches(projectId);
      expect(first).toMatchObject({ askedBy: null, who: { unansweredOnly: true } });
      expect(first?.counts.homes).toBe(2);
      expect(second?.counts.homes).toBe(1);
      const [event] = await auditsOf(guests.suite, first?.id ?? "");
      expect(event).toMatchObject({ action: "create", afterJson: { bySchedule: true, homes: 2 } });
    });

    it("goes by WhatsApp to who said yes to it, once AMPM has a provider, and by email to the others", async () => {
      const { projectId, reminder, homes } = await invited("Two ways", "Asha", "Bela");
      await guests.on(
        guests.rsvp.subject,
        "patch",
        projectId,
        `/households/${homes.get("Asha")?.id}`,
        { takesWhatsapp: true },
      );
      await choose(projectId, { invitationId: reminder });
      guests.whatsapp(() => undefined);
      guests.setTime(inDays(7));
      await schedule.run();
      expect(guests.whatsapps).toHaveLength(1);
      expect(guests.emails.map(({ address }) => address)).toEqual(["bela@example.com"]);
    });

    it("sends a reminder of their own to the homes that read Hindi", async () => {
      const { projectId, reminder, homes } = await invited("Two languages", "Asha", "Bela");
      const path = `/households/${homes.get("Bela")?.id}`;
      await guests.on(guests.rsvp.subject, "patch", projectId, path, { language: "hi" });
      const hindi = await guests.invitation(projectId, { type: "reminder", words: "नमस्ते" });
      await choose(projectId, { invitationId: reminder, hindiInvitationId: hindi });
      guests.setTime(inDays(7));
      await schedule.run();
      const sent = await batches(projectId);
      expect(sent.slice(0, 2).map(({ invitation, who }) => [invitation.id, who.language])).toEqual([
        [hindi, "hi"],
        [reminder, "en"],
      ]);
    });
  });

  describe("when nothing goes", () => {
    const quietly = async (days = 7, hour?: string) => {
      guests.setTime(inDays(days, hour));
      const outcome = await schedule.run();
      expect(guests.emails).toEqual([]);
      return outcome;
    };

    it("sends none before the team switched them on, nor after they switched them off", async () => {
      const { projectId, reminder } = await invited("Off again", "Asha");
      expect((await reminders(projectId)).body.data).toMatchObject({
        invitation: null,
        next: null,
      });
      await quietly();
      guests.setTime("12:00");
      await choose(projectId, { invitationId: reminder });
      expect((await choose(projectId, { invitationId: null })).next).toBeNull();
      await quietly();
    });

    it("sends none at night, on a wedding on hold, or after the last day to answer", async () => {
      const { projectId, reminder } = await invited("Left alone", "Asha");
      await choose(projectId, { invitationId: reminder });
      expect(await quietly(7, "21:30")).toEqual({ weddings: 0, homes: 0, failed: 0 });
      const { prisma } = guests.suite;
      await prisma.weddingProject.update({
        where: { id: projectId },
        data: { status: "on_hold", statusBeforeHold: "planning", onHoldReason: "Asked for time" },
      });
      await quietly();
      await prisma.weddingProject.update({
        where: { id: projectId },
        data: { status: "planning", statusBeforeHold: null, onHoldReason: null },
      });
      const replyBy = new Date(`${dayIn(3)}T00:00:00.000Z`);
      await prisma.weddingGuestSettings.update({ where: { projectId }, data: { replyBy } });
      expect((await reminders(projectId)).body.data.next).toBeNull();
      await quietly();
    });

    it("sends none while the family does not stand by the words, and says so", async () => {
      const { projectId, reminder } = await invited("Taken back", "Asha");
      await choose(projectId, { invitationId: reminder });
      const { prisma } = guests.suite;
      await prisma.invitation.update({ where: { id: reminder }, data: { status: "review" } });
      expect((await reminders(projectId)).body.data.invitation).toMatchObject({ isAgreed: false });
      await quietly();
    });
  });

  describe("who switches them on, and with what", () => {
    it("takes only a reminder the family said yes to, and asks whose words the others read", async () => {
      const { projectId } = await invited("Chosen well", "Asha");
      const invitation = await guests.invitation(projectId);
      const faults = async (body: GuestRemindersInput) =>
        Object.keys(faultsOf(await reminders(projectId, body)));
      expect(await faults({ invitationId: invitation })).toEqual(["invitationId"]);
      const draft = await guests.invitation(projectId, { type: "reminder", isAgreed: false });
      expect((await reminders(projectId, { invitationId: draft })).status).toBe(409);
      const sides = await guests.invitation(projectId, {
        type: "reminder",
        words: { bride: "From the bride", groom: "From the groom" },
      });
      expect(await faults({ invitationId: sides })).toEqual(["othersRead"]);
      await choose(projectId, { invitationId: sides, othersRead: "bride" });
      const other = await guests.rsvpWedding("Another one's");
      expect((await reminders(other, { invitationId: sides })).status).toBe(404);
    });

    it("lets the Project Manager read them and not change them, and Hospitality see none", async () => {
      const { projectId, reminder } = await invited("Whose it is", "Asha");
      expect((await reminders(projectId, undefined, manager.subject)).status).toBe(200);
      const byManager = await reminders(projectId, { invitationId: reminder }, manager.subject);
      expect(byManager.status).toBe(403);
      expect((await reminders(projectId, undefined, host.subject)).status).toBe(404);
    });
  });
});
