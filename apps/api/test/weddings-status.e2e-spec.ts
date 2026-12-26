import { WEDDING_REFUSALS } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { WeddingProjectStatus } from "../src/generated/prisma/client.js";
import { type Login, startWeddings, WEDDINGS, type WeddingsSuite, YEAR } from "./weddings-suite.js";

const TAG = "E2E-WedStatus";
/** One each for the suite's enquiries: a client has one open enquiry a hotel (AC-26). */
const HOTELS = ["lake-pavilion-udaipur", "rose-fort-jaipur", "candolim-sands-goa"] as const;
const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };
const REASON = "The family has not paid the second instalment";
const MESSAGE = "We’ll pick this up again after the holidays.";

/**
 * A wedding's status (matrix §3 and §7, D-307): who starts, holds and resumes one, that it goes back to
 * where it was, and that its family's access and the notices follow at once.
 */
describe("Wedding status (e2e)", () => {
  let suite: WeddingsSuite;

  beforeAll(async () => {
    suite = await startWeddings(TAG);
  });
  afterAll(async () => suite.close());

  const act = (subject: string, id: string, verb: string, body: object = {}) =>
    suite.call(subject, "post", `${WEDDINGS}/${id}/${verb}`, body);
  const hold = (subject: string, id: string, clientMessage: string | null = MESSAGE) =>
    act(subject, id, "hold", { reason: REASON, clientMessage });

  /** A wedding of the suite's client, run by the Project Manager unless told otherwise. */
  async function wedding(name: string, extra: object = {}): Promise<string> {
    const body = await suite.minimal(name, { link: NOTHING, ...extra });
    const res = await suite.call("local:admin", "post", WEDDINGS, body);
    expect(res.status).toBe(201);
    return res.body.data.projectId as string;
  }

  const entitlements = async ({ subject }: Login) =>
    (await suite.call(subject, "get", "/me")).body.data.entitlements as {
      modules: string[];
      readOnlyModules: string[];
    };
  const told = async (recipientId: string, entityId: string) =>
    (
      await suite.prisma.notification.findMany({
        where: { recipientId, entityId, channel: "in_app" },
        orderBy: { createdAt: "asc" },
        select: { templateKey: true },
      })
    ).map((notice) => notice.templateKey);

  it("starts planning once, writes it down, and tells everyone but whoever did it", async () => {
    const id = await wedding("Start");
    const creative = await suite.userId("local:cd");
    const seat = {
      projectId: id,
      userId: creative,
      projectRole: "staff",
      status: "active",
    } as const;
    await suite.prisma.projectMember.create({ data: seat });
    const { userId: relative } = await suite.family("start", id);
    const res = await act("local:pm", id, "start-planning");
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: "planning", hold: null });
    expect((await act("local:pm", id, "start-planning")).status).toBe(409);

    const audits = await suite.prisma.auditEvent.findMany({
      where: { entityId: id, action: "update" },
      select: { beforeJson: true, afterJson: true, projectId: true },
    });
    const moved = { beforeJson: { status: "setup" }, afterJson: { status: "planning" } };
    expect(audits).toEqual([{ ...moved, projectId: id }]);
    expect(await told(creative, id)).toEqual(["wedding.planning_started.team"]);
    expect(await told(await suite.userId("local:pm"), id)).toEqual(["wedding.lead_given"]);
    expect(await told(relative, id)).toEqual(["wedding.planning_started"]);
  });

  it("goes back to where it was, whatever that was, with nothing of the hold left", async () => {
    const id = await wedding("Back");
    for (const status of ["setup", "approvals", "live"] satisfies WeddingProjectStatus[]) {
      await suite.prisma.weddingProject.update({ where: { id }, data: { status } });
      const held = await hold("local:pm", id);
      expect(held.status).toBe(200);
      const kept = { reason: REASON, clientMessage: MESSAGE, statusBefore: status };
      expect(held.body.data).toMatchObject({ status: "on_hold", hold: kept });
      expect((await hold("local:pm", id)).status).toBe(409);
      const back = await act("local:pm", id, "resume");
      expect(back.body.data).toMatchObject({ status, hold: null });
      expect((await act("local:pm", id, "resume")).status).toBe(409);
    }
    const row = await suite.prisma.weddingProject.findUniqueOrThrow({ where: { id } });
    expect([row.onHoldReason, row.onHoldClientMessage, row.statusBeforeHold]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it("needs a reason, and may leave the family without a message", async () => {
    const id = await wedding("Reason");
    for (const body of [{}, { reason: "  " }, { reason: "x".repeat(256) }]) {
      expect((await act("local:pm", id, "hold", body)).status).toBe(400);
    }
    const res = await act("local:pm", id, "hold", { reason: REASON, clientMessage: " " });
    expect(res.body.data.hold).toMatchObject({ reason: REASON, clientMessage: null });
  });

  it("is moved by its own Project Manager or the Super Admin, and no one else", async () => {
    const id = await wedding("Who");
    const admin = await suite.userId("local:admin");
    const theirs = await wedding("Theirs", { projectLeadUserId: admin });
    const { subject } = await suite.family("who", id);
    const tries = async (who: string, projectId: string) => (await hold(who, projectId)).status;
    expect(await tries("local:pm", theirs)).toBe(404);
    expect(await tries(subject, id)).toBe(404);
    for (const who of ["local:sm", "local:ht", "local:fa"]) {
      expect(await tries(who, id), who).toBe(403);
    }
    expect(await tries("local:admin", id)).toBe(200);
    expect((await act("local:sm", id, "resume")).status).toBe(403);
    expect((await act("local:pm", id, "resume")).status).toBe(200);
  });

  it("does not leave a closed wedding by any of the three", async () => {
    const id = await wedding("Closed");
    await suite.prisma.weddingProject.update({ where: { id }, data: { status: "closed" } });
    expect((await hold("local:admin", id)).status).toBe(409);
    expect((await act("local:admin", id, "resume")).status).toBe(409);
    expect((await act("local:admin", id, "start-planning")).status).toBe(409);
  });

  it("closes the family's changes at once and opens them again, and tells them both times (§3)", async () => {
    const id = await wedding("Family");
    const people = await suite.family("family", id);
    const before = await entitlements(people);
    expect(before.modules).toContain("wedding_workspace");
    expect(before.readOnlyModules).not.toContain("hotel_assistance");

    await hold("local:pm", id);
    const held = await entitlements(people);
    expect(held.modules).toEqual(expect.arrayContaining(["wedding_workspace", "support"]));
    expect(held.readOnlyModules).toEqual(
      expect.arrayContaining(["wedding_workspace", "hotel_assistance", "saved_hotels"]),
    );
    expect(held.modules).not.toContain("live_chat");

    await act("local:pm", id, "resume");
    expect(await entitlements(people)).toEqual(before);
    expect(await told(people.userId, id)).toEqual(["wedding.on_hold", "wedding.resumed"]);
  });

  it("shows the family AMPM's message and never the reason", async () => {
    const id = await wedding("Message");
    const people = await suite.family("message", id);
    const mine = () => suite.call(people.subject, "get", "/projects/weddings");
    const name = `${TAG} Message`;
    const days = { dateFrom: `${YEAR}-11-20`, dateTo: `${YEAR}-11-22`, datesTentative: true };
    const rest = { destination: null, primaryHotel: null, closedOn: null, readUntil: null };
    const view = { id, name, status: "setup", holdMessage: null, ...days, ...rest };
    expect((await mine()).body.data).toEqual({ items: [view] });
    await hold("local:pm", id);
    const res = await mine();
    expect(res.body.data).toEqual({
      items: [{ ...view, status: "on_hold", holdMessage: MESSAGE }],
    });
    expect(JSON.stringify(res.body)).not.toContain(REASON);
    expect((await suite.call("local:pm", "get", "/projects/weddings")).status).toBe(404);
  });

  it("holds each enquiry to its own wedding, though the other keeps their menus open", async () => {
    const [held, open] = [await wedding("Held"), await wedding("Open")];
    const people = await suite.family("two", held, open);
    const enquiryOn = async (projectId: string, hotel: string) => {
      const id = await suite.enquiry(suite.accountId, hotel);
      await suite.prisma.hotelEnquiry.update({ where: { id }, data: { projectId } });
      return `/consultancy/enquiries/${id}`;
    };
    const [onHeld, onOpen] = [await enquiryOn(held, HOTELS[0]), await enquiryOn(open, HOTELS[1])];
    const note = (path: string) =>
      suite.call(people.subject, "patch", path, { notesClient: "A lawn, please" });
    expect((await note(onHeld)).status).toBe(200);

    await hold("local:pm", held);
    expect((await entitlements(people)).readOnlyModules).not.toContain("hotel_assistance");
    expect((await suite.call(people.subject, "get", onHeld)).status).toBe(200);
    for (const refused of [
      await note(onHeld),
      await suite.call(people.subject, "post", `${onHeld}/withdraw`),
    ]) {
      expect(refused.status).toBe(409);
      expect(refused.body.error.message).toBe(WEDDING_REFUSALS.onHold);
    }
    expect((await note(onOpen)).status).toBe(200);
    await act("local:pm", held, "resume");
    expect((await note(onHeld)).status).toBe(200);
  });

  it("takes no answer, comment or visit note on a wedding on hold", async () => {
    const id = await wedding("Answers");
    const people = await suite.family("answers", id);
    const enquiryId = await suite.enquiry(suite.accountId, HOTELS[2], "proposal_received");
    const { prisma } = suite;
    const { hotelId } = await prisma.hotelEnquiry.update({
      where: { id: enquiryId },
      data: { projectId: id },
    });
    const proposal = await prisma.hotelProposal.create({
      data: {
        enquiryId,
        hotelId,
        versionNumber: 1,
        status: "shared",
        clientTotalAmount: 100,
        internalTotalAmount: 80,
      },
      select: { id: true },
    });
    const visit = await prisma.siteVisit.create({
      data: {
        enquiryId,
        hotelId,
        scheduledAt: new Date("2026-12-01T05:00:00.000Z"),
        status: "completed",
      },
      select: { id: true },
    });
    // One after the other: a comment that lands after the answer finds the proposal closed.
    const answers = [
      () =>
        suite.call(people.subject, "post", `/consultancy/proposals/${proposal.id}/comments`, {
          body: "Is breakfast included?",
        }),
      () =>
        suite.call(people.subject, "patch", `/consultancy/visits/${visit.id}/feedback`, {
          clientFeedback: "Lovely",
        }),
      () =>
        suite.call(people.subject, "post", `/consultancy/proposals/${proposal.id}/decision`, {
          decision: "declined",
        }),
    ];
    await hold("local:pm", id);
    // Their only wedding, so the module is read-only too: they still hear why, not that it is not there.
    expect((await entitlements(people)).readOnlyModules).toContain("hotel_assistance");
    for (const answer of answers) {
      const res = await answer();
      expect([res.status, res.body.error?.message]).toEqual([409, WEDDING_REFUSALS.onHold]);
    }
    await act("local:pm", id, "resume");
    for (const answer of answers) expect([200, 201]).toContain((await answer()).status);
  });

  it("takes no yes to an agreement for a wedding on hold, and one for no wedding as before", async () => {
    const id = await wedding("Agreement");
    const people = await suite.family("agreement", id);
    const accept = (agreementId: string) => {
      const path = `/crm/portal/service-agreements/${agreementId}/accept`;
      return suite.call(people.subject, "post", path, { termsAccepted: true });
    };
    const onWedding = await suite.agreement(suite.accountId);
    await suite.prisma.serviceAgreement.update({
      where: { id: onWedding },
      data: { projectId: id },
    });
    await hold("local:pm", id);
    const refused = await accept(onWedding);
    expect([refused.status, refused.body.error.message]).toEqual([409, WEDDING_REFUSALS.onHold]);
    expect((await accept(await suite.agreement(suite.accountId))).status).toBeLessThan(300);
    await act("local:pm", id, "resume");
    expect((await accept(onWedding)).status).toBeLessThan(300);
  });

  it("does not exist while the switch is off", async () => {
    const id = await wedding("Off");
    const { subject } = await suite.family("off", id);
    await suite.switchTo(false);
    const answers = [
      await act("local:admin", id, "start-planning"),
      await hold("local:admin", id),
      await act("local:admin", id, "resume"),
      await suite.call(subject, "get", "/projects/weddings"),
    ];
    expect(answers.map((res) => res.status)).toEqual([404, 404, 404, 404]);
    await suite.switchTo(true);
  });
});
