import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import { startVendorOptions, type VendorOptionsSuite } from "./vendor-options-suite.js";
import { PAPER, PM, SA } from "./vendors-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

const YES = { decision: "selected" };
const NO = { decision: "declined" };

/** What a wedding's family says of the vendors it was shown (AC-08.4, permission-matrix §7, D-330). */
describe("A family's answer on a vendor (e2e)", () => {
  let options: VendorOptionsSuite;

  beforeAll(async () => {
    options = await startVendorOptions("E2E-Answers");
  });
  afterAll(async () => options.suite.close());

  const noticesOf = (recipientId: string, entityId: string) =>
    options.notices(recipientId, "vendor.answered", entityId);

  describe("from one of them", () => {
    it("can be yes in one step, with their words, and settles it for everybody", async () => {
      const id = await options.wedding("Yes");
      const kiara = await options.approver("yes-k", id);
      const asha = await options.suite.family("yes-a", id);
      const option = await options.sent(id, "Yes");
      const res = await options.answer(kiara, id, option.id, { ...YES, comment: "We love them" });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      const answer = {
        decision: "selected",
        comment: "We love them",
        decidedBy: { id: kiara.userId, name: expect.any(String) },
        decidedAt: expect.any(String),
      };
      const settled = {
        standing: "chosen",
        canDecide: false,
        answer: { ...answer, recordedByAmpm: false },
      };
      expect(res.body.data).toMatchObject(settled);
      expect((await options.theirs(asha, id))[0]).toMatchObject(settled);
      expect(await options.one(id, option.id)).toMatchObject({
        status: "selected",
        answer: { ...answer, recordedBy: null, evidenceDocumentId: null },
      });
      expect((await options.answer(kiara, id, option.id, NO)).status).toBe(409);
      const audited = (await auditsOf(options.suite, option.id)).at(-1);
      expect(audited).toMatchObject({ action: "approve", projectId: id });
      expect(JSON.stringify(audited)).not.toContain("We love them");
    });

    it("can be no after shortlisting, and interested leaves it open", async () => {
      const id = await options.wedding("Change of mind");
      const kiara = await options.approver("mind-k", id);
      const option = await options.sent(id, "Change of mind");
      const say = (decision: string) => options.answer(kiara, id, option.id, { decision });
      expect((await say("interested")).body.data).toMatchObject({
        standing: "open",
        canDecide: true,
        answer: { decision: "interested" },
      });
      expect((await options.one(id, option.id)).status).toBe("option");
      expect((await say("shortlisted")).body.data.standing).toBe("open");
      expect((await say("interested")).status).toBe(409);
      expect((await say("declined")).body.data.standing).toBe("declined");
      expect((await say("selected")).status).toBe(409);
      expect((await options.one(id, option.id)).status).toBe("declined");
    });

    it("keeps one of two answers given at once", async () => {
      const id = await options.wedding("At once");
      const people = [
        await options.approver("once-k", id),
        await options.approver("once-a", id),
      ] as const;
      const option = await options.sent(id, "At once");
      const both = await Promise.all([
        options.answer(people[0], id, option.id, YES),
        options.answer(people[1], id, option.id, NO),
      ]);
      expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    });

    it("is not taken from who may only read, nor on what they weren't shown, nor while it is held", async () => {
      const id = await options.wedding("Not theirs");
      const kiara = await options.approver("not-k", id);
      const reader = await options.suite.family("not-r", id);
      const stranger = await options.approver("not-s", await options.wedding("Another family"));
      const option = await options.sent(id, "Not theirs");
      const unsent = await options.vendors.add("Not sent");
      const [hidden] = await options.offer(id, [unsent.id]);
      expect((await options.answer(reader, id, option.id, YES)).status).toBe(403);
      expect((await options.theirs(reader, id))[0]?.canDecide).toBe(false);
      expect((await options.answer(stranger, id, option.id, YES)).status).toBe(404);
      expect((await options.answer(kiara, id, hidden?.id ?? "", YES)).status).toBe(404);

      const hold = { reason: "The family asked for time" };
      await options.suite.call(SA, "post", `${WEDDINGS}/${id}/hold`, hold);
      const held = await options.answer(kiara, id, option.id, YES);
      expect(held.status).toBe(409);
      expect((await options.theirs(kiara, id))[0]?.canDecide).toBe(false);
      expect((await options.one(id, option.id)).status).toBe("option");
    });
  });

  describe("written down by AMPM", () => {
    it("names whose answer it is and how it came, and takes only one of them who approves", async () => {
      const id = await options.wedding("By phone");
      const kiara = await options.approver("phone-k", id);
      const reader = await options.suite.family("phone-r", id);
      const option = await options.sent(id, "By phone");
      const say = (body: object) => options.onBehalf(PM, id, option.id, { ...YES, ...body });
      expect(faultsOf(await say({ decidedBy: kiara.userId }))).toHaveProperty("comment");
      const how = { comment: "On the phone, this morning" };
      expect(faultsOf(await say({ ...how, decidedBy: reader.userId }))).toHaveProperty("decidedBy");
      const res = await say({ ...how, decidedBy: kiara.userId });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(res.body.data).toMatchObject({
        status: "selected",
        answer: {
          decidedBy: { id: kiara.userId },
          recordedBy: { id: await options.suite.userId(PM) },
        },
      });
      const [written] = (await auditsOf(options.suite, option.id)).slice(-1);
      expect(written).toMatchObject({ projectId: id, afterJson: { decidedBy: kiara.userId } });
      expect((await options.theirs(kiara, id))[0]?.answer).toMatchObject({
        recordedByAmpm: true,
        comment: how.comment,
      });
    });

    it("lets the Vendor Coordinator write a shortlist or a no, and never a yes (P-9)", async () => {
      const id = await options.wedding("Coordinator");
      const kiara = await options.approver("coord-k", id);
      const option = await options.sent(id, "Coordinator");
      const say = (subject: string, decision: string) =>
        options.onBehalf(subject, id, option.id, {
          decision,
          decidedBy: kiara.userId,
          comment: "By message",
        });
      expect((await say(options.vc, "selected")).status).toBe(403);
      expect((await say(options.vc, "shortlisted")).status).toBe(200);
      expect((await say(options.vc, "selected")).status).toBe(403);
      expect((await say(SA, "selected")).status).toBe(200);
      const other = await options.sent(id, "Coordinator other");
      const no = { ...NO, decidedBy: kiara.userId, comment: "By message" };
      expect((await options.onBehalf(options.vc, id, other.id, no)).status).toBe(200);
    });

    it("waits until the family was shown it", async () => {
      const id = await options.wedding("Too soon");
      const kiara = await options.approver("soon-k", id);
      const { id: vendorId } = await options.vendors.add("Too soon");
      const [option] = await options.offer(id, [vendorId]);
      const said = { ...YES, decidedBy: kiara.userId, comment: "On the phone" };
      const res = await options.onBehalf(PM, id, option?.id ?? "", said);
      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain("Send it first");
    });

    it("keeps the message that shows it, for the team alone", async () => {
      const id = await options.wedding("Message");
      const kiara = await options.approver("message-k", id);
      const option = await options.sent(id, "Message");
      const other = await options.sent(id, "Message other");
      const kept = await options.attach(PM, id, option.id, PAPER);
      expect(kept.status, JSON.stringify(kept.body)).toBe(201);
      const { documentId } = kept.body.data;
      const said = { ...YES, decidedBy: kiara.userId, evidenceDocumentId: documentId };
      expect(faultsOf(await options.onBehalf(PM, id, other.id, said))).toHaveProperty(
        "evidenceDocumentId",
      );
      const res = await options.onBehalf(PM, id, option.id, said);
      expect(res.body.data.answer.evidenceDocumentId).toBe(documentId);
      const seen = JSON.stringify(await options.theirs(kiara, id));
      expect(seen).not.toContain(documentId);
      const link = (subject: string, optionId: string) =>
        options.at(subject, "post", id, `/${optionId}/evidence/${documentId}/link`);
      expect((await link(options.vc, option.id)).body.data.url).toContain("/documents/links/");
      expect((await link(options.vc, other.id)).status).toBe(404);
      expect((await link(kiara.subject, option.id)).status).toBe(404);
      expect((await options.attach(PM, id, option.id, PAPER)).status).toBe(409);
    });
  });

  it("tells whoever offered it and whoever runs the wedding, but not who wrote it down", async () => {
    const id = await options.wedding("Told");
    const kiara = await options.approver("told-k", id);
    const [first, second] = [await options.sent(id, "Told A"), await options.sent(id, "Told B")];
    const [pmId, vcId] = await Promise.all([PM, options.vc].map(options.suite.userId));
    await options.answer(kiara, id, first.id, YES);
    expect(await noticesOf(pmId ?? "", id)).toBe(1);
    expect(await noticesOf(vcId ?? "", id)).toBe(1);
    const said = { ...YES, decidedBy: kiara.userId, comment: "On the phone" };
    await options.onBehalf(PM, id, second.id, said);
    expect(await noticesOf(pmId ?? "", id)).toBe(1);
    expect(await noticesOf(vcId ?? "", id)).toBe(2);
  });
});
