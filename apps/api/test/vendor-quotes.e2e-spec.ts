import type { VendorWeddingQuotePage } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { CLIENT, FA, HT, PAPER, PM, SA, VENDORS } from "./vendors-suite.js";
import {
  inr,
  startVendorProposals,
  TODAY,
  type VendorProposalsSuite,
} from "./vendor-proposals-suite.js";
import { SCOPE } from "./vendor-options-suite.js";
import { WEDDINGS, YEAR, type Login } from "./weddings-suite.js";

/** What vendors ask AMPM for their work (TW-62, AC-08.5, D-332): RESTRICTED-FINANCE, and never a client's to read. */
describe("Vendor quotes (e2e)", () => {
  let prices: VendorProposalsSuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    prices = await startVendorProposals("E2E-Quotes");
    id = await prices.options.wedding("Quotes");
    kiara = await prices.options.approver("quotes-k", id);
  });
  afterAll(async () => prices.suite.close());

  const optionOf = async (name: string) => (await prices.options.sent(id, name)).id;
  const quotes = (
    subject: string,
    method: "patch" | "delete" | "get" | "post",
    path = "",
    body?: object,
  ) => prices.at(subject, method, id, "vendor-quotes", path, body);
  const mine = async (optionId: string) =>
    (await prices.quotes(prices.vc, id)).filter((quote) => quote.optionId === optionId);

  it("keeps each quote as the next version, and says which one counts", async () => {
    const optionId = await optionOf("Three Quotes");
    const first = await prices.quote(id, optionId);
    expect(first).toMatchObject({ versionNumber: 1, standing: "current", isUsed: false });
    await prices.quote(id, optionId, { amount: inr(3_500_000), internalNotes: "After a call" });
    expect(await mine(optionId)).toMatchObject([
      {
        versionNumber: 2,
        amount: inr(3_500_000),
        standing: "current",
        internalNotes: "After a call",
      },
      { versionNumber: 1, amount: inr(4_000_000), standing: "replaced" },
    ]);
    // One whose last day is over is still the vendor's last word, and can't be counted on.
    const ended = { receivedOn: "2026-01-10", validUntil: "2026-02-10" };
    expect(await prices.quote(id, optionId, ended)).toMatchObject({ standing: "ended" });
  });

  it("refuses a day that hasn't come, one that ends before it came, and a vendor that is off", async () => {
    const optionId = await optionOf("Wrong Days");
    const add = (extra: object) =>
      quotes(prices.vc, "post", "", { optionId, amount: inr(100), receivedOn: TODAY, ...extra });
    // Not its first day: that is today in India while UTC still has 31 December.
    expect((await add({ receivedOn: `${YEAR}-12-31` })).status).toBe(400);
    expect((await add({ validUntil: "2020-01-01" })).status).toBe(400);
    const quote = await prices.quote(id, optionId);
    const early = { validUntil: "2020-01-01" };
    expect((await quotes(prices.vc, "patch", `/${quote.id}`, early)).status).toBe(400);
    await prices.options.at(prices.vc, "post", id, `/${optionId}/cancel`, { reason: "Too dear" });
    expect((await add({})).status).toBe(409);
  });

  it("puts one right and takes one off, until the family was shown a price built on it", async () => {
    const optionId = await optionOf("Put Right");
    const quote = await prices.quote(id, optionId);
    const patched = await quotes(prices.vc, "patch", `/${quote.id}`, { amount: inr(4_100_000) });
    expect(patched.body.data).toMatchObject({ amount: inr(4_100_000), receivedOn: TODAY });
    const draft = await prices.draft(id, optionId, { quoteId: quote.id });
    const wrong = await prices.quote(id, optionId, { amount: inr(1) });
    expect((await quotes(prices.vc, "delete", `/${wrong.id}`)).status).toBe(200);

    await prices.share(id, draft.id);
    expect(await mine(optionId)).toMatchObject([{ id: quote.id, isUsed: true }]);
    expect((await quotes(prices.vc, "patch", `/${quote.id}`, { amount: inr(1) })).status).toBe(409);
    expect((await quotes(prices.vc, "delete", `/${quote.id}`)).status).toBe(409);
    expect(
      (await prices.attach(prices.vc, `${id}/vendor-quotes/${quote.id}/file`, PAPER)).status,
    ).toBe(409);
    // The next one doesn't take the number of the one taken off.
    expect(await prices.quote(id, optionId)).toMatchObject({ versionNumber: 3 });
  });

  it("forgets a quote taken off in the draft that was built on it", async () => {
    const optionId = await optionOf("Forgotten");
    const quote = await prices.quote(id, optionId);
    const draft = await prices.draft(id, optionId, { quoteId: quote.id });
    expect(draft).toMatchObject({ quote: { id: quote.id, versionNumber: 1 } });
    await quotes(prices.vc, "delete", `/${quote.id}`);
    expect(await prices.proposal(id, draft.id)).toMatchObject({
      quote: null,
      cost: inr(4_000_000),
    });
  });

  it("keeps what the vendor sent, opened by a link of its own", async () => {
    const quote = await prices.quote(id, await optionOf("With Paper"));
    const path = `${id}/vendor-quotes/${quote.id}/file`;
    expect((await quotes(PM, "post", `/${quote.id}/file/link`)).status).toBe(404);
    expect((await prices.attach(PM, path, PAPER)).status).toBe(403);
    const attached = await prices.attach(prices.vc, path, PAPER);
    expect(attached.body.data).toMatchObject({ hasFile: true });
    const link = await quotes(PM, "post", `/${quote.id}/file/link`);
    expect(link.status).toBe(201);
    const file = await request(prices.suite.app.getHttpServer())
      .get(link.body.data.url)
      .buffer(true);
    expect(file.status).toBe(200);
    // It is filed under the wedding, and never under the client's account.
    const stored = await prices.suite.prisma.document.findFirst({
      where: { ownerType: "vendor_quote", ownerId: quote.id },
    });
    const title = `Quote 1 from ${prices.options.vendors.named("With Paper")}`;
    expect(stored).toMatchObject({ accountId: null, projectId: id, title });
  });

  it("lets only those who may know AMPM's costs read them, and two of them keep them", async () => {
    const { suite, vc, options } = prices;
    const quote = await prices.quote(id, await optionOf("Who Reads"));
    const creative = await suite.staff("cd", "creative", id);
    const hospitality = await suite.staff("hl", "hospitality", id);
    for (const subject of [SA, vc, PM, FA]) {
      expect((await quotes(subject, "get")).status, subject).toBe(200);
    }
    for (const subject of [creative.subject, hospitality.subject, HT, kiara.subject, CLIENT]) {
      expect((await quotes(subject, "get")).status, subject).not.toBe(200);
      const write = await quotes(subject, "patch", `/${quote.id}`, { amount: inr(1) });
      expect([403, 404], subject).toContain(write.status);
    }
    for (const subject of [PM, FA]) {
      expect((await quotes(subject, "patch", `/${quote.id}`, { amount: inr(1) })).status).toBe(403);
    }
    // One wedding's quote is not another's, and a Project Manager reads their own weddings' alone.
    const other = await options.wedding("Quotes elsewhere");
    const path = `${WEDDINGS}/${other}/vendor-quotes/${quote.id}`;
    expect((await suite.call(vc, "patch", path, { amount: inr(1) })).status).toBe(404);
    const stranger = await suite.staff("pm-out", "project_manager");
    expect((await quotes(stranger.subject, "get")).status).toBe(404);
  });

  it("shows what a vendor asked across the weddings its reader reaches", async () => {
    const { suite, vc, options } = prices;
    const { id: vendorId } = await options.vendors.add("On Two Weddings");
    const other = await options.wedding("Second wedding");
    const amounts = new Map([
      [id, 1_100],
      [other, 2_200],
    ]);
    for (const [projectId, minor] of amounts) {
      const [option] = await options.offer(projectId, [vendorId], { scopeText: SCOPE });
      await prices.quote(projectId, option?.id ?? "", { amount: inr(minor) });
    }
    const asked = async (subject: string): Promise<VendorWeddingQuotePage> =>
      prices.ok(suite.call(subject, "get", `${VENDORS}/${vendorId}/quotes`));
    expect((await asked(vc)).items).toHaveLength(2);
    const mover = await suite.staff("pm-one", "project_manager", other);
    expect((await asked(mover.subject)).items).toMatchObject([
      { wedding: { id: other }, versionNumber: 1, amount: inr(2_200), receivedOn: TODAY },
    ]);
    expect((await suite.call(HT, "get", `${VENDORS}/${vendorId}/quotes`)).status).toBe(404);
  });
});
