import { indiaDate, indiaDay } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ApprovalReminders } from "../src/modules/approvals/approval-reminders.service.js";
import { SA, startApprovals, type ApprovalsSuite, type Offer } from "./approvals-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const YES = { decision: "approved" };
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Who hears of an approval, and when (AC-29.1, permission-matrix §8, D-317): only the people who may answer,
 * whoever at AMPM asked, and one reminder before the day to answer by.
 */
describe("What an approval tells people (e2e)", () => {
  let suite: ApprovalsSuite;

  beforeAll(async () => {
    suite = await startApprovals("E2E-ApprTell");
  });
  afterAll(async () => suite.close());

  /** The in-app notices one person has had about the proposal or its enquiry, oldest first. */
  async function heard(userId: string, { proposalId, enquiryId }: Offer): Promise<string[]> {
    const rows = await suite.prisma.notification.findMany({
      where: {
        recipientId: userId,
        channel: "in_app",
        entityId: { in: [proposalId, enquiryId] },
      },
      orderBy: { id: "asc" },
      select: { templateKey: true },
    });
    return rows.map(({ templateKey }) => templateKey);
  }

  /** An offer its family was asked about, by the suite's own member of the Hotel team. */
  async function asked(name: string, answerBy?: string) {
    const offer = await suite.offer(name);
    const kiara = await suite.approver(`${name}-k`.toLowerCase(), offer.projectId);
    const dev = await suite.approver(`${name}-d`.toLowerCase(), offer.projectId);
    const reader = await suite.family(`${name}-r`.toLowerCase(), offer.projectId);
    const hotels = await suite.staff(`${name}-ht`.toLowerCase(), "hotel_team");
    const path = `/consultancy-admin/proposals/${offer.proposalId}/share`;
    const shared = await suite.call(hotels.subject, "post", path, answerBy ? { answerBy } : {});
    expect(shared.status, JSON.stringify(shared.body)).toBe(200);
    const approval = await suite.approvalOf(offer.proposalId);
    if (!approval) throw new Error("no approval");
    return { offer, id: approval.id, kiara, dev, reader, hotels };
  }

  it("AC-29.1: asks the people who may approve, not the others on the wedding, and tells who asked", async () => {
    const { offer, kiara, dev, reader, hotels } = await asked("Asks");
    expect(await heard(kiara.userId, offer)).toEqual(["approval.requested"]);
    expect(await heard(dev.userId, offer)).toEqual(["approval.requested"]);
    expect(await heard(reader.userId, offer)).toEqual([]);
    expect(await heard(hotels.userId, offer)).toEqual(["approval.sent"]);
    const emailed = await suite.prisma.notification.findMany({
      where: { recipientId: kiara.userId, channel: "email", entityId: offer.proposalId },
    });
    expect(emailed.map(({ templateKey }) => templateKey)).toEqual(["approval.requested"]);
  });

  it("tells the others who were asked, and the team, that it is settled", async () => {
    const { offer, id, kiara, dev, hotels } = await asked("Settles");
    expect((await suite.answer(kiara, id, YES)).status).toBe(200);
    expect(await heard(kiara.userId, offer)).toEqual(["approval.requested"]);
    expect(await heard(dev.userId, offer)).toEqual(["approval.requested", "approval.settled"]);
    expect(await heard(hotels.userId, offer)).toEqual([
      "approval.sent",
      "enquiry.proposal_accepted",
    ]);
  });

  it("tells the person whose answer AMPM wrote down", async () => {
    const { offer, id, kiara, dev } = await asked("Written");
    const said = { ...YES, approverUserId: kiara.userId, comment: "She called at noon" };
    expect((await suite.onBehalf(SA, id, said)).status).toBe(200);
    expect(await heard(kiara.userId, offer)).toEqual(["approval.requested", "approval.recorded"]);
    expect(await heard(dev.userId, offer)).toEqual(["approval.requested", "approval.settled"]);
  });

  describe("the reminder", () => {
    const run = (now?: Date) => suite.app.get(ApprovalReminders).run(now);
    const reminded = async (login: Login, offer: Offer) =>
      (await heard(login.userId, offer)).filter((key) => key === "approval.reminder").length;

    it("goes once, when the day is near, to whoever has not answered", async () => {
      await suite.policy({ hotelProposalDecisions: 2 });
      const { offer, id, kiara, dev } = await asked("Near", indiaDay(indiaDate(new Date(), 5)));
      await suite.policy({});
      expect((await suite.answer(kiara, id, YES)).body.data.status).toBe("submitted");
      const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);
      await run(inDays(2));
      expect(await reminded(dev, offer), "three days before").toBe(0);
      await run(inDays(3));
      await run(inDays(4));
      expect(await reminded(dev, offer), "two days before, then one").toBe(1);
      expect(await reminded(kiara, offer), "who answered").toBe(0);
      expect((await suite.staffReads(id)).remindedAt).not.toBeNull();
    });

    it("skips one asked today, one on hold and one past its day, and can be turned off", async () => {
      const today = await asked("Today", indiaDay(indiaDate(new Date(), 1)));
      await run();
      expect(await reminded(today.kiara, today.offer), "asked today").toBe(0);
      const tomorrow = new Date(Date.now() + DAY_MS);
      await suite.policy({ remindDaysBefore: 0 });
      await run(tomorrow);
      await suite.policy({});
      expect(await reminded(today.kiara, today.offer), "turned off").toBe(0);
      const path = `${WEDDINGS}/${today.offer.projectId}`;
      const reason = { reason: "The family asked for time" };
      expect((await suite.call(SA, "post", `${path}/hold`, reason)).status).toBe(200);
      await run(tomorrow);
      expect(await reminded(today.kiara, today.offer), "on hold").toBe(0);
      expect((await suite.call(SA, "post", `${path}/resume`)).status).toBe(200);
      await run(new Date(Date.now() + 5 * DAY_MS));
      expect(await reminded(today.kiara, today.offer), "past its day").toBe(0);
      await run(tomorrow);
      expect(await reminded(today.kiara, today.offer), "due at last").toBe(1);
    });
  });
});
