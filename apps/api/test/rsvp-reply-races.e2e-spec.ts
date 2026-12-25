import { rsvpReplyRequest, type Household } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { requestContext } from "../src/common/request-context.js";
import { RsvpAsks } from "../src/modules/guests/rsvp/rsvp-asks.service.js";
import { RsvpReplies } from "../src/modules/guests/rsvp/rsvp-replies.service.js";
import { RsvpSessions } from "../src/modules/guests/rsvp/rsvp-sessions.service.js";
import { startReplies, type RepliesSuite } from "./rsvp-reply-suite.js";
import type { RsvpSuite } from "./rsvp-suite.js";

/** The request a guest's page makes, as the middleware keeps it. */
const REQUEST = { requestId: "e2e-race", ip: "203.0.113.9", principal: null, access: null };

/** What happens at the same moment as a guest's reply (AC-10.8, AC-17.7, D-365). */
describe("A guest's reply beside another change (e2e)", () => {
  let on: RepliesSuite;
  let rsvp: RsvpSuite;
  let projectId: string;
  const team = () => rsvp.rsvp.subject;

  beforeAll(async () => {
    on = await startReplies("E2E-Reply-Race");
    ({ rsvp, projectId } = on);
  });
  beforeEach(() => rsvp.forgetTries());
  afterAll(() => rsvp.suite.close());

  it("AC-10.8, AC-26.1: two at once from two links are one reply, and the same one again is told it stands", async () => {
    const { household, session } = await on.opened();
    const phone = "+919876543001";
    const asha = household.guests[0]?.id ?? "";
    await rsvp.suite.prisma.guest.update({ where: { id: asha }, data: { phone } });
    const shared = await rsvp.link(projectId, { scope: "wedding" });
    const found = await rsvp.find(shared.secret, { name: "Asha Sen", phone });
    const other = found.result === "found" ? found.sessionToken : "";
    await rsvp.guest("post", "confirm", {}, other);

    const nobody = on.replyOf(household).guests.map((guest) => ({
      ...guest,
      answers: guest.answers.map((answer) => ({ ...answer, isComing: false })),
      allergiesText: "Eggs",
    }));
    const replies = [
      { session, reply: on.replyOf(household), coming: 2, need: "Peanuts" },
      { session: other, reply: on.replyOf(household, { guests: nobody }), coming: 0, need: "Eggs" },
    ];
    const both = await Promise.all(replies.map((one) => on.send(one.session, one.reply)));
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    const stood = replies[both.findIndex(({ status }) => status === 200)];
    const rows = await on.answersIn(household);
    expect(rows).toHaveLength(3);
    expect(rows.filter(({ status }) => status === "attending")).toHaveLength(stood?.coming ?? -1);
    const kabir = await rsvp.suite.prisma.guest.findUnique({
      where: { id: household.guests[1]?.id },
    });
    expect(kabir?.allergiesText).toBe(stood?.need);

    const again = () => on.send(stood?.session ?? "", stood?.reply ?? on.replyOf(household));
    const told = await Promise.all([again(), again()]);
    expect(told.map(({ status }) => status)).toEqual([200, 200]);
    expect(await on.repliesOf(household)).toHaveLength(1);
  });

  describe("AC-17.7: what ends between the guard and the write", () => {
    const ended = { code: "unauthenticated", details: [{ message: "link_closed" }] };
    /** Somebody the guard has let through, who then writes both ways. */
    const letThrough = (stop: (at: { household: Household; linkId: string }) => unknown) =>
      requestContext.run(REQUEST, async () => {
        const { household, link, session } = await on.opened();
        const { app, prisma } = rsvp.suite;
        const guest = await app
          .get(RsvpSessions)
          .authenticate(`Bearer ${session}`, { needsYes: true });
        await stop({ household, linkId: link.id });
        const reply = rsvpReplyRequest.parse(on.replyOf(household));
        const ask = { message: "Is there parking?", answerBy: "call" as const };
        await expect(app.get(RsvpReplies).send(guest, reply)).rejects.toMatchObject(ended);
        await expect(app.get(RsvpAsks).ask(guest, ask)).rejects.toMatchObject(ended);
        expect(await on.repliesOf(household)).toEqual([]);
        const where = { familyGroupId: household.id };
        expect(await prisma.guestSupportRequest.count({ where })).toBe(0);
      });

    it("a link the team stops writes nothing more", () =>
      letThrough(({ linkId }) =>
        rsvp.on(team(), "post", projectId, `/guest-links/${linkId}/stop`),
      ));

    it("a household taken off the list writes nothing more", () =>
      letThrough(({ household }) =>
        rsvp.suite.prisma.familyGroup.update({
          where: { id: household.id },
          data: { deletedAt: new Date() },
        }),
      ));

    it("a wedding that is closed takes nothing more", async () => {
      const where = { id: projectId };
      const { status } = await rsvp.suite.prisma.weddingProject.findUniqueOrThrow({ where });
      const put = (to: typeof status) =>
        rsvp.suite.prisma.weddingProject.update({ where, data: { status: to } });
      try {
        await letThrough(() => put("closed"));
      } finally {
        await put(status);
      }
    });
  });
});
