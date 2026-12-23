import type { ClientVendorWork } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, messageOf } from "./functions-suite.js";
import type { VendorOptionsSuite } from "./vendor-options-suite.js";
import { startVendorProposals, type VendorProposalsSuite } from "./vendor-proposals-suite.js";
import { PM, SA } from "./vendors-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const MISSING = "We’d like somebody who also films";

/** What a family's own pages of vendors stand on (CP-26, TW-38, phase 2 slice 4e, D-333). */
describe("The vendors a family is sent (e2e)", () => {
  let prices: VendorProposalsSuite;
  let options: VendorOptionsSuite;

  beforeAll(async () => {
    prices = await startVendorProposals("E2E-FamilyVendors");
    ({ options } = prices);
  });
  afterAll(async () => options.suite.close());

  /** As if they had been sent, and last reminded, so many days ago. */
  const backdate = (projectId: string, presented: number, reminded: number | null = null) =>
    options.suite.prisma.vendorAssignment.updateMany({
      where: { projectId, presentedAt: { not: null } },
      data: {
        presentedAt: new Date(Date.now() - presented * DAY_MS),
        ...(reminded === null ? {} : { remindedAt: new Date(Date.now() - reminded * DAY_MS) }),
      },
    });

  it("tells those who may answer, once for all that are sent together", async () => {
    const id = await options.wedding("Sent");
    const kiara = await options.approver("sent-k", id);
    const asha = await options.suite.family("sent-a", id);
    const vendors = [await options.vendors.add("Sent A"), await options.vendors.add("Sent B")];
    const offered = await options.offer(
      id,
      vendors.map((vendor) => vendor.id),
      { scopeText: "Three days of photographs" },
    );
    const optionIds = offered.map((option) => option.id);
    expect(await options.notices(kiara.userId, "vendor.sent", id)).toBe(0);
    expect((await options.send(id, optionIds)).status).toBe(200);
    expect(await options.notices(kiara.userId, "vendor.sent", id)).toBe(1);
    expect(await options.notices(asha.userId, "vendor.sent", id)).toBe(0);
  });

  it("shows the pictures of a vendor's work that are cleared for clients, and no others", async () => {
    const id = await options.wedding("Work");
    const kiara = await options.approver("work-k", id);
    const option = await options.sent(id, "Work");
    const { prisma } = options.suite;
    const uploadedBy = await options.suite.userId(options.vc);
    const picture = (originalName: string, isCleared: boolean) => ({
      ownerType: "vendor" as const,
      ownerId: option.vendor.id,
      kind: "image" as const,
      mimeType: "image/jpeg",
      sizeBytes: 4,
      uploadedBy,
      storageKey: `vendor/${option.vendor.id}/${originalName}`,
      webKey: `vendor/${option.vendor.id}/${originalName}-web`,
      thumbnailKey: `vendor/${option.vendor.id}/${originalName}-thumb`,
      caption: originalName,
      scanStatus: "clean" as const,
      visibility: isCleared ? ("client" as const) : ("internal" as const),
      rightsStatus: isCleared ? ("consent_obtained" as const) : ("consent_required" as const),
    });
    await prisma.mediaAsset.createMany({ data: [picture("dusk", true), picture("held", false)] });
    const res = await options.own(kiara, "get", id, `/${option.id}/work`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const work = res.body.data as ClientVendorWork;
    expect(work.gallery.map(({ caption }) => caption)).toEqual(["dusk"]);
    expect(work.videos).toEqual([]);

    const { id: vendorId } = await options.vendors.add("Unsent");
    const [unsent] = await options.offer(id, [vendorId]);
    expect((await options.own(kiara, "get", id, `/${unsent?.id}/work`)).status).toBe(404);
    const stranger = await options.approver("work-s", await options.wedding("Work Strangers"));
    expect((await options.own(stranger, "get", id, `/${option.id}/work`)).status).toBe(404);
  });

  describe("none of which suits them", () => {
    it("are turned down together with what is missing, and any price for them ends", async () => {
      const id = await options.wedding("None");
      const kiara = await options.approver("none-k", id);
      const priced = await prices.offered(id, "None A");
      const other = await options.sent(id, "None B");
      const optionIds = [priced.optionId, other.id];
      const res = await options.own(kiara, "post", id, "/none", { optionIds, comment: MISSING });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(res.body.data.items).toHaveLength(2);
      for (const item of await options.theirs(kiara, id)) {
        const answer = { decision: "declined", comment: MISSING, recordedByAmpm: false };
        expect(item).toMatchObject({ standing: "declined", canDecide: false, answer });
      }
      expect(await prices.approval(priced.approvalId)).toMatchObject({ status: "superseded" });
      const pm = await options.suite.userId(PM);
      expect(await options.notices(pm, "vendor.answered", id)).toBe(1);
      const audits = await auditsOf(options.suite, other.id);
      expect(audits.at(-1)).toMatchObject({ action: "update", afterJson: { status: "declined" } });
    });

    it("are turned down all of them, or none is", async () => {
      const id = await options.wedding("Not None");
      const kiara = await options.approver("notnone-k", id);
      const asha = await options.suite.family("notnone-a", id);
      const first = await options.sent(id, "Not None A");
      const elsewhere = await options.sent(id, "Not None B", {
        functionId: await options.event(id, "Sangeet"),
      });
      const none = (optionIds: readonly string[], who = kiara, comment = MISSING) =>
        options.own(who, "post", id, "/none", { optionIds, comment });
      expect((await none([first.id], asha)).status).toBe(403);
      expect((await none([first.id], kiara, " ")).status).toBe(400);
      const mixed = await none([first.id, elsewhere.id]);
      expect(mixed.status).toBe(400);
      expect(faultsOf(mixed)).toEqual({ optionIds: "Choose vendors offered for the same work" });

      const { id: vendorId } = await options.vendors.add("Not None Unsent");
      const [unsent] = await options.offer(id, [vendorId]);
      expect((await none([first.id, unsent?.id ?? ""])).status).toBe(404);
      const second = await options.sent(id, "Not None C");
      await options.answer(kiara, id, second.id, { decision: "selected" });
      expect((await none([first.id, second.id])).status).toBe(409);
      expect((await options.one(id, first.id)).status).toBe("option");
    });
  });

  describe("and has not answered about", () => {
    const remind = (projectId: string, subject = options.vc) =>
      options.at(subject, "post", projectId, "/remind");

    it("are brought up again once a day, and never on the day they were sent", async () => {
      const id = await options.wedding("Remind");
      const kiara = await options.approver("remind-k", id);
      const option = await options.sent(id, "Remind A");
      await options.sent(id, "Remind B");
      const early = await remind(id);
      expect(early.status).toBe(409);
      expect(messageOf(early)).toContain("today already");

      await backdate(id, 3);
      const res = await remind(id, PM);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(res.body.data).toEqual({ reminded: 1 });
      expect(await options.notices(kiara.userId, "vendor.reminder", id)).toBe(1);
      expect((await options.one(id, option.id)).remindedAt).not.toBeNull();
      expect((await remind(id)).status).toBe(409);
      await backdate(id, 3, 1);
      const [one, two] = await Promise.all([remind(id), remind(id)]);
      expect([one.status, two.status].sort()).toEqual([200, 409]);
      expect(await options.notices(kiara.userId, "vendor.reminder", id)).toBe(2);
    });

    it("are none once a vendor is chosen for the work, or its function is off", async () => {
      const id = await options.wedding("Settled");
      const kiara = await options.approver("settled-k", id);
      const chosen = await options.sent(id, "Settled A");
      await options.sent(id, "Settled B");
      const functionId = await options.event(id, "Sangeet");
      await options.sent(id, "Settled C", { functionId });
      await options.answer(kiara, id, chosen.id, { decision: "selected" });
      await options.suite.call(PM, "post", `${WEDDINGS}/${id}/functions/${functionId}/cancel`);
      await backdate(id, 3);
      const res = await remind(id);
      expect(res.status).toBe(409);
      expect(messageOf(res)).toContain("nothing to choose");
    });

    it("are not brought up on a held wedding, nor by who only reads them", async () => {
      const id = await options.wedding("Quiet");
      await options.approver("quiet-k", id);
      await options.sent(id, "Quiet");
      await backdate(id, 3);
      const { subject } = await options.suite.staff("quiet-cd", "creative", id);
      expect((await remind(id, subject)).status).toBe(403);
      await options.suite.call(SA, "post", `${WEDDINGS}/${id}/hold`, { reason: "They asked" });
      const held = await remind(id);
      expect(held.status).toBe(409);
      expect(messageOf(held)).toContain("on hold");
    });
  });
});
