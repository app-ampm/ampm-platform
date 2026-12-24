import type { FamilyFile, WeddingFile } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, inr, PM, SA } from "./budget-suite.js";
import { startPayments, type PaymentsSuite } from "./payments-suite.js";
import { startVendorProposals, type VendorProposalsSuite } from "./vendor-proposals-suite.js";
import { PAPER } from "./vendors-suite.js";
import { weddingFilesOn, type WeddingFilesCalls } from "./wedding-files-suite.js";
import type { Login, WeddingsSuite } from "./weddings-suite.js";

const HT = "local:ht";

/** What a file hangs on, the same twice only when two of them are there. */
const sourcesOf = (files: readonly { readonly source: string }[]) =>
  files.map(({ source }) => source).sort();
const from = <T extends { readonly source: string }>(files: readonly T[], source: string): T => {
  const found = files.find((file) => file.source === source);
  if (!found) throw new Error(`there is no file of a ${source}`);
  return found;
};

/** Nobody opens the file of a record they don't read, by its id either (AC-20.5). */
async function expectShut(
  files: WeddingFilesCalls,
  projectId: string,
  file: WeddingFile,
  subjects: readonly string[],
): Promise<void> {
  for (const subject of subjects) {
    const res = await files.link(subject, projectId, file.id);
    expect(res.status, `${subject} on ${file.source}`).toBe(404);
  }
}

/** Contracts, invoices and bills among a wedding's files (TW-44, CP-38, D-339). */
describe("The papers of a wedding's money (e2e)", () => {
  let payments: PaymentsSuite;
  let files: WeddingFilesCalls;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    payments = await startPayments("E2E-Papers");
    files = weddingFilesOn(payments.suite);
    id = await payments.suite.wedding("Kapoor");
    kiara = await payments.suite.approver("pap-k", id);
    const { contracts } = payments;
    const hotelId = await contracts.hotel(id);
    const own = await contracts.writeForClient(id);
    await contracts.attach(id, own.id, "client");
    const vendor = await contracts.write(id);
    await contracts.attach(id, vendor.id);
    const hotel = { party: "hotel", hotelId };
    const hotels = await contracts.write(id, { title: "Three nights", supplier: hotel });
    await contracts.attach(id, hotels.id);
    await payments.sent(id);
    // Written, with its PDF, and not sent yet.
    const { id: later } = await payments.add(id, { name: "Later" });
    await payments.invoice(id, later);
    const written = (await payments.milestone(id, later)).invoice?.id ?? "";
    await payments.attach(id, written);
    const bill = await payments.owe(id);
    await payments.attach(id, bill.id, "bills");
  });
  afterAll(async () => payments.suite.close());

  it("lists each for whoever reads the record it is on, with no amount", async () => {
    const all = await files.list(SA, id);
    const everything = ["bill", "contract", "contract", "contract", "invoice", "invoice"];
    expect(sourcesOf(all)).toEqual(everything);
    expect(sourcesOf(await files.list(FA, id))).toEqual(everything);
    // The Hotel team reads its hotels' contracts (§5.7), and nothing of what the client pays.
    const hotels = await files.list(HT, id);
    expect(hotels.map(({ source, about }) => [source, about])).toEqual([
      ["contract", expect.stringMatching(/Pavilion/)],
    ]);
    const creative = (await payments.suite.staff("pap-cd", "creative", id)).subject;
    expect(await files.list(creative, id)).toEqual([]);
    for (const file of all) expect(JSON.stringify(file)).not.toMatch(/minor|amount|cost/i);
    expect(from(all, "bill")).toMatchObject({ about: "Marigold Décor", familyVersion: null });
    await expectShut(files, id, from(all, "bill"), [HT, creative]);
    expect((await files.link(FA, id, from(all, "bill").id)).status).toBe(201);
    // No change of a wedding's own files reaches the paper of a record.
    expect((await files.move(SA, id, from(all, "bill").id, "share")).status).toBe(404);
  });

  it("gives the family its own agreement and what it was sent, and nothing of a supplier's", async () => {
    const before = await files.theirs(kiara, id);
    expect(sourcesOf(before)).toEqual(["invoice"]);
    expect(from(before, "invoice").asks).toMatchObject({ amount: inr(500_000), isPaid: false });
    const { items } = (await payments.contracts.at(SA, "get", id, "client")).body.data;
    const [contract] = items as { readonly id: string }[];
    const sent = await payments.contracts.move(id, contract?.id ?? "", { to: "sent" }, "client");
    expect(sent.status, JSON.stringify(sent.body)).toBeLessThan(300);
    const now: FamilyFile[] = await files.theirs(kiara, id);
    expect(sourcesOf(now)).toEqual(["contract", "invoice"]);
    expect(JSON.stringify(now)).not.toMatch(/Marigold|bill|Pavilion/);
    for (const file of now) {
      expect((await files.theirLink(kiara.subject, id, file.id)).status).toBe(201);
    }
    const theirs = new Set(now.map((file) => file.id));
    for (const file of (await files.list(SA, id)).filter((one) => !theirs.has(one.id))) {
      expect(file.familyVersion, file.title).toBeNull();
      const res = await files.theirLink(kiara.subject, id, file.id);
      expect(res.status, file.title).toBe(404);
    }
  });
});

/** What a wedding's vendors asked and what the family was offered, among its files. */
describe("The papers of a wedding's vendors (e2e)", () => {
  let prices: VendorProposalsSuite;
  let suite: WeddingsSuite;
  let files: WeddingFilesCalls;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    prices = await startVendorProposals("E2E-VendorPapers");
    ({ suite } = prices);
    files = weddingFilesOn(suite);
    id = await prices.options.wedding("Prices");
    kiara = await prices.options.approver("vpa-k", id);
  });
  afterAll(async () => suite.close());

  it("shows a price once it is shared, and what a vendor asked to no family", async () => {
    const option = await prices.options.sent(id, "Two Lenses");
    const quote = await prices.quote(id, option.id);
    const draft = await prices.draft(id, option.id);
    for (const path of [`vendor-quotes/${quote.id}`, `vendor-proposals/${draft.id}`]) {
      const res = await prices.attach(prices.vc, `${id}/${path}/file`, PAPER);
      expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    }
    const team = await files.list(prices.vc, id);
    expect(sourcesOf(team)).toEqual(["vendor_proposal", "vendor_quote"]);
    expect(team.map(({ familyVersion }) => familyVersion)).toEqual([null, null]);
    expect(await files.theirs(kiara, id)).toEqual([]);

    await prices.share(id, draft.id);
    const theirs = await files.theirs(kiara, id);
    expect(theirs).toMatchObject([{ source: "vendor_proposal", asks: null, addedBy: null }]);
    expect((await files.theirLink(kiara.subject, id, theirs[0]?.id ?? "")).status).toBe(201);
    const asked = from(team, "vendor_quote");
    expect((await files.theirLink(kiara.subject, id, asked.id)).status).toBe(404);
    // The creative lead reads the prices and not what the vendors asked (§5.7, §5.8).
    const creative = (await suite.staff("vpa-cd", "creative", id)).subject;
    expect(sourcesOf(await files.list(creative, id))).toEqual(["vendor_proposal"]);
    await expectShut(files, id, asked, [creative, HT]);
    expect((await files.link(PM, id, asked.id)).status).toBe(201);
  });
});
