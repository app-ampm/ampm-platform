import type { ClientVendorProposal } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CLIENT, FA, HT, PAPER, PM, SA } from "./vendors-suite.js";
import { inr, startVendorProposals, type VendorProposalsSuite } from "./vendor-proposals-suite.js";
import type { Login } from "./weddings-suite.js";

/** What a family must never be sent of a vendor's price, wherever it might turn up. */
const PRIVATE = /4000000|4100000|internal|cost|margin|quote|draft|sharedBy|budgetLine/i;

/**
 * Who reads the prices of a wedding's vendors, and how much of each (AC-08.5, AC-20.5, permission-matrix §5.8 and
 * note 19, D-332).
 */
describe("Who reads vendor proposals (e2e)", () => {
  let prices: VendorProposalsSuite;
  let id: string;
  let kiara: Login;
  let creative: string;

  beforeAll(async () => {
    prices = await startVendorProposals("E2E-PriceReads");
    id = await prices.options.wedding("Theirs");
    kiara = await prices.options.approver("price-reads-k", id);
    ({ subject: creative } = await prices.suite.staff("cd", "creative", id));
  });
  afterAll(async () => prices.suite.close());

  const proposals = (subject: string, method: "get" | "post" | "patch", path = "", body?: object) =>
    prices.at(subject, method, id, "vendor-proposals", path, body);
  const optionOf = async (name: string) => (await prices.options.sent(id, name)).id;

  it("leaves what a proposal costs AMPM out for the creative lead, and shows it to those who may know", async () => {
    const optionId = await optionOf("Costs");
    const quote = await prices.quote(id, optionId);
    const draft = await prices.draft(id, optionId, { quoteId: quote.id });
    for (const subject of [SA, prices.vc, PM, FA]) {
      expect(await prices.proposal(id, draft.id, subject), subject).toMatchObject({
        cost: inr(4_000_000),
        margin: inr(1_000_000),
        quote: { id: quote.id },
      });
    }
    const seen = await prices.proposal(id, draft.id, creative);
    for (const field of ["cost", "margin", "marginPercent", "quote"]) {
      expect(seen).not.toHaveProperty(field);
    }
    const hospitality = await prices.suite.staff("hl", "hospitality", id);
    for (const subject of [hospitality.subject, HT, kiara.subject, CLIENT]) {
      expect((await proposals(subject, "get")).status, subject).not.toBe(200);
    }
    const stranger = await prices.suite.staff("pm-out", "project_manager");
    expect((await proposals(stranger.subject, "get")).status).toBe(404);
  });

  it("lets the Project Manager change a draft and share it, and never set what it costs", async () => {
    const optionId = await optionOf("Managed");
    const body = { optionId, title: "Mine", amount: inr(100) };
    for (const subject of [PM, FA, creative]) {
      expect((await proposals(subject, "post", "", body)).status, subject).toBe(403);
    }
    const draft = await prices.draft(id, optionId);
    const path = `/${draft.id}`;
    const worded = await proposals(PM, "patch", path, { title: "Photos and films" });
    expect(worded.body.data).toMatchObject({ title: "Photos and films", cost: inr(4_000_000) });
    expect((await proposals(PM, "patch", path, { cost: inr(1) })).status).toBe(403);
    expect((await proposals(PM, "patch", path, { quoteId: null })).status).toBe(403);
    expect((await proposals(creative, "patch", path, { title: "No" })).status).toBe(403);
    expect((await prices.tryShare(id, draft.id, undefined, {}, FA)).status).toBe(403);
    expect((await prices.tryShare(id, draft.id, undefined, {}, PM)).status).toBe(200);
  });

  it("refuses a quote of another vendor behind a price", async () => {
    const other = await prices.quote(id, await optionOf("Other Quote"));
    const body = { optionId: await optionOf("Its Own"), title: "Photos", amount: inr(100) };
    const res = await proposals(prices.vc, "post", "", { ...body, quoteId: other.id });
    expect(res.status).toBe(400);
  });

  it("AC-08.5: gives a family the work and the price they pay, and nothing of what it costs", async () => {
    const optionId = await optionOf("Shown");
    const quote = await prices.quote(id, optionId, { amount: inr(4_100_000) });
    const draft = await prices.draft(id, optionId, {
      quoteId: quote.id,
      description: "Three days of photographs",
      inclusions: ["An album"],
    });
    const mine = async () =>
      (await prices.theirs(kiara, id)).find((proposal) => proposal.id === draft.id);
    expect(await mine()).toBeUndefined();
    const shared = await prices.share(id, draft.id);
    const seen = (await mine()) as ClientVendorProposal;
    expect(seen).toMatchObject({
      optionId,
      amount: inr(5_000_000),
      inclusions: ["An album"],
      standing: "waiting",
      approval: { id: shared.approvalId, status: "submitted", canDecide: true, answers: [] },
    });
    expect(JSON.stringify(seen)).not.toMatch(PRIVATE);
    const asked = await prices.familyReads(kiara, shared.approvalId);
    expect(JSON.stringify(asked)).not.toMatch(/4000000|4100000|margin/);
    await prices.answer(kiara, shared.approvalId, { decision: "approved" });
    const { subject } = kiara;
    const path = `/projects/weddings/${id}/budget`;
    const budget = await prices.ok(prices.suite.call(subject, "get", path));
    expect(JSON.stringify(budget)).not.toMatch(/4000000|4100000|margin|vendorProposal/);
  });

  it("keeps a file with the version, for the family once they are shown it", async () => {
    const draft = await prices.draft(id, await optionOf("With File"));
    const file = `${id}/vendor-proposals/${draft.id}/file`;
    const theirs = (who: Login) =>
      prices.suite.call(
        who.subject,
        "post",
        `/projects/weddings/${id}/vendor-proposals/${draft.id}/file/link`,
      );
    expect((await prices.attach(creative, file, PAPER)).status).toBe(403);
    expect((await prices.attach(prices.vc, file, PAPER)).body.data).toMatchObject({
      hasFile: true,
    });
    expect((await proposals(creative, "post", `/${draft.id}/file/link`)).status).toBe(201);
    expect((await theirs(kiara)).status).toBe(404);
    await prices.share(id, draft.id);
    expect((await prices.attach(prices.vc, file, PAPER)).status).toBe(409);
    const link = await theirs(kiara);
    expect(link.status).toBe(201);
    const { url } = link.body.data;
    const opened = await request(prices.suite.app.getHttpServer()).get(url).buffer(true);
    expect(opened.status).toBe(200);
    const stranger = await prices.options.approver(
      "price-reads-s",
      await prices.options.wedding("Strangers"),
    );
    expect((await theirs(stranger)).status).toBe(404);
  });

  it("tells whoever asked and whoever leads of the answer, and lets AMPM's pick be one of a kind", async () => {
    const [one, two] = [await optionOf("Pick One"), await optionOf("Pick Two")];
    const pick = (optionId: string) =>
      prices.options.at(prices.vc, "patch", id, `/${optionId}`, { isPick: true });
    expect((await pick(one)).body.data).toMatchObject({ isPick: true });
    expect((await pick(two)).body.data).toMatchObject({ isPick: true });
    expect(await prices.options.one(id, one)).toMatchObject({ isPick: false });
    const seen = await prices.options.theirs(kiara, id);
    expect(seen.filter(({ isPick }) => isPick).map((option) => option.id)).toEqual([two]);

    const shared = await prices.share(id, (await prices.draft(id, two)).id);
    await prices.answer(kiara, shared.approvalId, { decision: "approved" });
    const told = await prices.suite.prisma.notification.findMany({
      where: { templateKey: "vendor.answered", entityId: id },
      select: { recipientId: true },
    });
    expect(told.map(({ recipientId }) => recipientId)).toContain(await prices.suite.userId(PM));
    await prices.options.answer(kiara, id, one, { decision: "declined", comment: "No" });
    expect((await pick(one)).status).toBe(409);
  });

  it("answers nothing with the workspace off", async () => {
    await prices.suite.switchTo(false);
    try {
      expect((await proposals(SA, "get")).status).toBe(404);
      expect((await prices.at(SA, "get", id, "vendor-quotes")).status).toBe(404);
      const theirs = `/projects/weddings/${id}/vendor-proposals`;
      expect((await prices.suite.call(kiara.subject, "get", theirs)).status).toBe(404);
    } finally {
      await prices.suite.switchTo(true);
    }
  });
});
