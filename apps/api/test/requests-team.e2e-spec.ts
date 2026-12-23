import type { StaffClientRequest } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import { PM, SA, startRequests, type RequestsSuite } from "./requests-suite.js";
import type { Login } from "./weddings-suite.js";

/** A family's request as AMPM's team reads, takes and answers it, and who is told (permission-matrix §5.9, §7). */
describe("The team on a family's request (e2e)", () => {
  let requests: RequestsSuite;
  let wedding: string;
  let kiara: Login;
  let dev: Login;
  /** One on the wedding's team, and one on another's. */
  let creative: Login;
  let elsewhere: Login;

  beforeAll(async () => {
    requests = await startRequests("E2E-ReqTeam");
    const { functions, suite } = requests;
    wedding = await functions.wedding("Kapoor");
    kiara = await suite.family("kiara", wedding);
    dev = await suite.family("dev", wedding);
    creative = await suite.staff("creative", "creative", wedding);
    elsewhere = await suite.staff("elsewhere", "creative", await functions.wedding("Shah"));
  });
  afterAll(async () => requests.suite.close());

  const status = async (sent: ReturnType<RequestsSuite["take"]>) => (await sent).status;

  describe("reading one", () => {
    it("is for the wedding's team, Sales and Finance, and Hotels when it is about a hotel", async () => {
      const { id } = await requests.ask(kiara, wedding);
      for (const who of [SA, PM, "local:sm", "local:fa", creative.subject]) {
        expect(await status(requests.staffReads(who, id)), who).toBe(200);
      }
      for (const who of [elsewhere.subject, "local:ht", kiara.subject]) {
        expect(await status(requests.staffReads(who, id)), who).toBe(404);
        expect(await status(requests.take(who, id)), who).toBe(404);
        expect(await status(requests.move(who, id, "answered", "Yes")), who).toBe(404);
      }
      const hotel = await requests.ask(kiara, wedding, { topic: "hotel" });
      expect(await status(requests.staffReads("local:ht", hotel.id))).toBe(200);
      expect(await status(requests.take("local:ht", hotel.id))).toBe(200);
    });

    it("says whose wedding it is, who asked and who answered", async () => {
      const { id } = await requests.ask(kiara, wedding);
      const answered = await requests.settle(id, "answered", "Yes, for eighty");
      const read = (await requests.staffReads(SA, id)).body.data as StaffClientRequest;
      expect(read).toEqual(answered);
      const { id: pm, name } = await requests.suite.prisma.user.findUniqueOrThrow({
        where: { identitySubject: PM },
        select: { id: true, name: true },
      });
      expect(read).toMatchObject({
        wedding: { id: wedding, code: expect.stringContaining("AMPM-") },
        askedBy: { id: kiara.userId },
        takenBy: { id: pm, name },
        respondedBy: { id: pm, name },
        outcome: "answered",
      });
      expect(read.respondedAt).toBe(read.statusSince);
    });
  });

  describe("taking one", () => {
    it("starts it; only the Project Manager or a Super Admin takes it over", async () => {
      const { id } = await requests.ask(kiara, wedding);
      expect(await status(requests.take("local:sm", id)), "Sales only read").toBe(403);
      expect(await status(requests.move(PM, id, "answered", "Yes")), "nobody has it").toBe(409);
      const taken = await requests.take(creative.subject, id);
      expect(taken.body.data).toMatchObject({
        status: "under_review",
        takenBy: { id: creative.userId },
      });
      expect(await status(requests.take(creative.subject, id))).toBe(409);
      const second = await requests.suite.staff("second", "vendor_coordinator", wedding);
      const refused = await requests.take(second.subject, id);
      expect(refused.status).toBe(409);
      expect(refused.body.error.message).toContain("has this request already");
      expect(await status(requests.take(PM, id))).toBe(200);
      const events = await auditsOf(requests.suite, id);
      expect(events.at(-1)).toMatchObject({
        beforeJson: { assignedUserId: creative.userId, status: "under_review" },
        afterJson: { status: "under_review" },
      });
    });

    it("goes to one of two who take it at once", async () => {
      const { id } = await requests.ask(kiara, wedding);
      const one = await requests.suite.staff("one", "hospitality", wedding);
      const two = await requests.suite.staff("two", "rsvp_team", wedding);
      const answers = await Promise.all([one, two].map((who) => requests.take(who.subject, id)));
      expect(answers.map((res) => res.status).sort()).toEqual([200, 409]);
    });
  });

  describe("answering", () => {
    it("Flow 6: whoever has a question asks back and answers it, and it is closed", async () => {
      const { id } = await requests.ask(kiara, wedding);
      const { subject } = creative;
      await requests.take(subject, id);
      const silent = await requests.move(subject, id, "clarification_requested");
      expect(faultsOf(silent)).toEqual({ message: "Write what you need to know" });
      expect(await status(requests.move(subject, id, "clarification_requested", "When?"))).toBe(
        200,
      );
      expect(await status(requests.move(subject, id, "under_review")), "goes on").toBe(200);
      expect(await status(requests.move(subject, id, "accepted", "Yes")), "a question").toBe(409);
      expect(await status(requests.move(subject, id, "answered", "Yes, for eighty"))).toBe(200);
      const closed = await requests.move(subject, id, "closed");
      expect(closed.body.data).toMatchObject({
        status: "closed",
        outcome: "answered",
        respondedBy: { id: creative.userId },
      });
      expect(await status(requests.move(subject, id, "under_review"))).toBe(409);
      expect(await requests.thread(kiara.subject, id)).toEqual([
        "ampm: When?",
        "ampm: Yes, for eighty",
      ]);
    });

    it("AC-10.4: a change is said yes or no to by the Project Manager, never by the chat or the creative", async () => {
      const { id } = await requests.ask(kiara, wedding, { requestType: "change_request" });
      await requests.take(creative.subject, id);
      for (const to of ["accepted", "rejected"]) {
        expect(await status(requests.move(creative.subject, id, to, "Yes")), to).toBe(403);
      }
      const answer = await requests.move(creative.subject, id, "answered", "Yes");
      expect(answer.body.error.message).toContain("Say yes or no");
      const yes = await requests.move(PM, id, "accepted", "Yes, from eight");
      expect(yes.body.data).toMatchObject({ status: "accepted", outcome: "accepted" });
      const done = await requests.move(PM, id, "implemented");
      expect(done.body.data).toMatchObject({ status: "implemented", outcome: "accepted" });
      const closed = await requests.move(creative.subject, id, "closed");
      expect(closed.body.data).toMatchObject({ status: "closed", outcome: "accepted" });
    });

    it("answers a call for help like a question", async () => {
      const { id } = await requests.ask(dev, wedding, { requestType: "support" });
      expect((await requests.settle(id, "answered")).outcome).toBe("answered");
    });
  });

  describe("who is told", () => {
    const staffHeard = async (userId: string) => (await requests.heard(userId, wedding)).at(-1);

    it("tells whoever runs the wedding, then whoever has it, and the family whose request it is", async () => {
      const lead = await requests.suite.userId(PM);
      const before = (await requests.heard(lead, wedding)).length;
      const { id } = await requests.ask(kiara, wedding);
      expect(await requests.heard(lead, wedding)).toHaveLength(before + 1);
      expect(await staffHeard(lead)).toBe("request.sent");
      await requests.take(creative.subject, id);
      await requests.move(creative.subject, id, "clarification_requested", "Which day?");
      expect(await requests.heard(kiara.userId, id)).toEqual(["request.question"]);
      expect(await requests.heard(dev.userId, id), "who wrote nothing").toEqual([]);
      await requests.reply(dev, id, "Both");
      expect(await staffHeard(creative.userId)).toBe("request.replied");
      expect(await requests.heard(lead, wedding), "not theirs now").toHaveLength(before + 1);
      await requests.move(creative.subject, id, "answered", "Yes");
      expect(await requests.heard(dev.userId, id)).toEqual(["request.answered"]);
      expect(await requests.heard(kiara.userId, id)).toEqual([
        "request.question",
        "request.answered",
      ]);
      await requests.move(creative.subject, id, "closed");
      expect(await requests.heard(kiara.userId, id)).toHaveLength(2);
    });

    it("goes back to whoever runs the wedding once the one who had it has left", async () => {
      const lead = await requests.suite.userId(PM);
      const leaver = await requests.suite.staff("leaver", "creative", wedding);
      const { id } = await requests.ask(kiara, wedding);
      await requests.take(leaver.subject, id);
      const place = { projectId_userId: { projectId: wedding, userId: leaver.userId } };
      await requests.suite.prisma.projectMember.update({
        where: place,
        data: { status: "removed", deletedAt: new Date() },
      });
      expect(await status(requests.move(leaver.subject, id, "answered", "Yes"))).toBe(404);
      await requests.at(kiara.subject, "post", `/${id}/withdraw`);
      expect(await staffHeard(lead)).toBe("request.withdrawn");
      expect(await staffHeard(leaver.userId)).toBeUndefined();
    });
  });
});
