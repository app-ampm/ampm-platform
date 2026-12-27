import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf } from "./functions-suite.js";
import { PM, SA } from "./vendors-suite.js";
import { inr, startVendorProposals, type VendorProposalsSuite } from "./vendor-proposals-suite.js";
import type { Login } from "./weddings-suite.js";

const YES = { decision: "approved" };
const NO = { decision: "rejected", comment: "Too dear for us" };
const CHANGES = { decision: "revision_requested", comment: "Without the album, please" };

/**
 * What AMPM offers a family for a vendor's work, version by version, and what their yes does (AC-07.1, AC-09.2,
 * D-332).
 */
describe("Vendor proposals (e2e)", () => {
  let prices: VendorProposalsSuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    prices = await startVendorProposals("E2E-Prices");
    id = await prices.options.wedding("Prices");
    kiara = await prices.options.approver("prices-k", id);
  });
  afterAll(async () => prices.suite.close());

  const say = async (approvalId: string | null, body: object) => {
    const res = await prices.answer(kiara, approvalId, body);
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  };
  const patch = (proposalId: string, body: object) =>
    prices.at(prices.vc, "patch", id, "vendor-proposals", `/${proposalId}`, body);
  const withdraw = (proposalId: string) =>
    prices.at(prices.vc, "post", id, "vendor-proposals", `/${proposalId}/withdraw`);
  const statusOf = async (proposalId: string) => (await prices.proposal(id, proposalId)).status;

  it("AC-09.2: a yes locks the version, chooses the vendor and puts the price on the budget", async () => {
    const offered = await prices.offered(id, "Agreed Lens", undefined, {
      inclusions: ["Two photographers", "An album"],
      validUntil: null,
    });
    expect(offered).toMatchObject({
      versionNumber: 1,
      status: "shared",
      budgetLine: { title: "Photography" },
      cost: inr(4_000_000),
      margin: inr(1_000_000),
      marginPercent: 20,
    });
    const vendorName = prices.options.vendors.named("Agreed Lens");
    // Planned until they say yes, and nothing the family sees.
    expect(await prices.line(id, offered)).toMatchObject({
      status: "draft",
      clientVisible: false,
      estimate: inr(5_000_000),
      approved: null,
      vendorProposal: null,
      vendorsAsked: [{ vendorName, versionNumber: 1, amount: inr(5_000_000) }],
    });
    expect(await prices.familyReads(kiara, offered.approvalId)).toMatchObject({
      title: `${vendorName}: Photography`,
      amount: inr(5_000_000),
    });

    await say(offered.approvalId, YES);
    expect(await prices.proposal(id, offered.id)).toMatchObject({ status: "accepted" });
    expect(await prices.options.one(id, offered.optionId)).toMatchObject({
      status: "selected",
      answer: { decision: "selected", decidedBy: { id: kiara.userId } },
    });
    expect(await prices.line(id, offered)).toMatchObject({
      status: "approved",
      clientVisible: true,
      side: "vendor",
      estimate: inr(5_000_000),
      approved: inr(5_000_000),
      agreed: inr(5_000_000),
      cost: inr(4_000_000),
      vendorProposal: { vendorName, versionNumber: 1, isStanding: true },
      vendorsAsked: [],
    });
    expect((await patch(offered.id, { amount: inr(1) })).status).toBe(409);
    expect((await prices.answer(kiara, offered.approvalId, YES)).status).toBe(409);
    // Each of the three has the yes in its history.
    for (const entityId of [offered.id, offered.optionId, offered.approvalId]) {
      const history = await auditsOf(prices.options.suite, entityId ?? "");
      expect(history.length).toBeGreaterThan(1);
      expect(JSON.stringify(history.at(-1)?.afterJson)).toMatch(/accepted|selected|approved/);
    }
  });

  it("AC-07.1: a yes for one function leaves what was asked for the other as it was", async () => {
    const both = await prices.options.wedding("Two functions");
    const asha = await prices.options.approver("two-a", both);
    const priced = async (name: string) => {
      const functionId = await prices.options.event(both, name);
      const option = await prices.options.sent(both, `${name} lights`, { functionId });
      const { id: proposalId } = await prices.draft(both, option.id);
      return { ...(await prices.share(both, proposalId)), id: proposalId, optionId: option.id };
    };
    const sangeet = await priced("Sangeet");
    const pheras = await priced("Pheras");
    const other = async () => [
      await prices.options.one(both, pheras.optionId),
      await prices.proposal(both, pheras.id),
    ];
    const before = await other();
    expect((await prices.answer(asha, sangeet.approvalId, YES)).status).toBe(200);
    expect((await prices.proposal(both, sangeet.id)).status).toBe("accepted");
    expect(await other()).toEqual(before);
    const counts = await prices.options.suite.call(asha.subject, "get", "/approvals/counts");
    expect(counts.body.data).toMatchObject({ waiting: 1, approved: 1 });
  });

  it("says which function a price is for, unless its title does: a vendor may do two", async () => {
    const functionId = await prices.options.event(id, "Sangeet");
    const option = await prices.options.sent(id, "Two Evenings", { functionId });
    const titleOf = async (title: string) => {
      const { id: proposalId } = await prices.draft(id, option.id, { title });
      const { approvalId } = await prices.share(id, proposalId);
      return (await prices.familyReads(kiara, approvalId)).title;
    };
    const vendorName = prices.options.vendors.named("Two Evenings");
    expect(await titleOf("Décor")).toBe(`${vendorName}: Décor, Sangeet`);
    expect(await titleOf("The sangeet stage")).toBe(`${vendorName}: The sangeet stage`);
  });

  it("AC-07.1: a yes to a price puts it on the line it was for", async () => {
    const lineId = await prices.planned(id, "Films");
    const offered = await prices.offered(id, "Film Makers", { lineId });
    expect(offered.budgetLine).toEqual({ id: lineId, title: "Films" });
    expect(await prices.line(id, offered)).toMatchObject({
      estimate: inr(6_000_000),
      approved: null,
    });
    await say(offered.approvalId, YES);
    expect(await prices.line(id, offered)).toMatchObject({
      estimate: inr(5_000_000),
      approved: inr(5_000_000),
    });
  });

  it("asks for changes, and the next version takes the place of the last", async () => {
    const first = await prices.offered(id, "Second Try");
    await say(first.approvalId, CHANGES);
    // Their words come with it: whoever writes the next version may read no approvals.
    expect(await prices.proposal(id, first.id)).toMatchObject({
      status: "revision_requested",
      answer: { by: { id: kiara.userId }, comment: CHANGES.comment },
    });
    expect((await prices.options.one(id, first.optionId)).status).toBe("option");

    const second = await prices.draft(id, first.optionId, { amount: inr(4_500_000) });
    expect(second).toMatchObject({ versionNumber: 2, status: "draft" });
    const twice = { optionId: first.optionId, title: "Again", amount: inr(1) };
    const again = await prices.at(prices.vc, "post", id, "vendor-proposals", "", twice);
    expect(again.status).toBe(409);
    const place = { lineId: first.budgetLine?.id ?? "" };
    const shared = await prices.share(id, second.id, place);
    expect(await statusOf(first.id)).toBe("superseded");
    // Their earlier answer is counted nowhere any more: it was about a version that is gone.
    expect(await prices.approval(first.approvalId)).toMatchObject({ status: "superseded" });
    expect(await prices.theirs(kiara, id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: second.id, standing: "waiting" }),
        expect.objectContaining({ id: first.id, standing: "replaced" }),
      ]),
    );
    await say(shared.approvalId, NO);
    expect(await statusOf(second.id)).toBe("declined");
    expect((await prices.options.one(id, first.optionId)).status).toBe("option");
    expect(await prices.line(id, shared)).toMatchObject({ status: "draft", vendorsAsked: [] });
  });

  it("replaces a version that waits, whose approval then takes no answer", async () => {
    const first = await prices.offered(id, "Changed Mind");
    const second = await prices.draft(id, first.optionId, { amount: inr(5_500_000) });
    const shared = await prices.share(id, second.id, { lineId: first.budgetLine?.id ?? "" });
    expect((await prices.answer(kiara, first.approvalId, YES)).status).toBe(409);
    expect(await prices.approval(first.approvalId)).toMatchObject({ status: "superseded" });
    await say(shared.approvalId, YES);
  });

  it("keeps what they agreed to until they agree to the newer version", async () => {
    const first = await prices.offered(id, "Dearer Later");
    const place = { lineId: first.budgetLine?.id ?? "" };
    await say(first.approvalId, YES);
    const second = await prices.draft(id, first.optionId, { amount: inr(5_100_000) });
    expect((await prices.tryShare(id, second.id)).status).toBe(409);
    const shared = await prices.share(id, second.id, place);
    expect(await statusOf(first.id)).toBe("accepted");
    expect(await prices.line(id, shared)).toMatchObject({
      approved: inr(5_000_000),
      vendorsAsked: [{ versionNumber: 2 }],
    });
    await say(shared.approvalId, YES);
    expect(await statusOf(first.id)).toBe("superseded");
    expect(await prices.approval(first.approvalId)).toMatchObject({ status: "superseded" });
    expect(await prices.line(id, shared)).toMatchObject({
      approved: inr(5_100_000),
      vendorProposal: { versionNumber: 2 },
    });
    // The line's history names both times they were asked.
    const path = `/lines/${place.lineId}/history`;
    const history = await prices.ok(prices.budget(PM, "get", id, path));
    expect(history.asks).toMatchObject([{ status: "approved" }, { status: "superseded" }]);
  });

  it("asks about several vendors for one line, and a yes to one ends the others", async () => {
    const lineId = await prices.planned(id, "Candid photos");
    const one = await prices.offered(id, "Candid One", { lineId });
    const two = await prices.offered(id, "Candid Two", { lineId }, { amount: inr(7_000_000) });
    const { lines } = await prices.ok(
      prices.at(prices.vc, "get", id, "vendor-proposals", "/places"),
    );
    expect(lines).toContainEqual(expect.objectContaining({ id: lineId, isDeciding: true }));
    await say(two.approvalId, YES);
    expect(await statusOf(one.id)).toBe("superseded");
    expect(await prices.approval(one.approvalId)).toMatchObject({ status: "superseded" });
    expect((await prices.options.one(id, one.optionId)).status).toBe("option");
    expect(await prices.line(id, two)).toMatchObject({
      approved: inr(7_000_000),
      vendorsAsked: [],
    });

    // The line is that vendor's now: another one's price goes on another line.
    const three = await prices.options.sent(id, "Candid Three");
    const late = await prices.draft(id, three.id);
    expect((await prices.tryShare(id, late.id, { lineId })).status).toBe(409);
    const off = { reason: "They cancelled on us" };
    await prices.options.at(prices.vc, "post", id, `/${two.optionId}/cancel`, off);
    const shared = await prices.share(id, late.id, { lineId });
    await say(shared.approvalId, YES);
    expect(await statusOf(two.id)).toBe("superseded");
    expect(await prices.line(id, shared)).toMatchObject({ approved: inr(5_000_000) });
  });

  it("lets one yes through when two are given at once for one line", async () => {
    const lineId = await prices.planned(id, "Drone shots");
    const one = await prices.offered(id, "Drone One", { lineId });
    const two = await prices.offered(id, "Drone Two", { lineId });
    const answers = await Promise.all(
      [one, two].map(({ approvalId }) => prices.answer(kiara, approvalId, YES)),
    );
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    const after = [await statusOf(one.id), await statusOf(two.id)].sort();
    expect(after).toEqual(["accepted", "superseded"]);
  });

  it("takes a version back, and ends what waits when the vendor goes", async () => {
    const back = await prices.offered(id, "Taken Back");
    expect((await withdraw(back.id)).body.data).toMatchObject({ status: "withdrawn" });
    expect((await withdraw(back.id)).status).toBe(409);
    expect((await prices.answer(kiara, back.approvalId, YES)).status).toBe(409);

    const off = await prices.offered(id, "Off The Wedding");
    const reason = { reason: "Not free after all" };
    await prices.options.at(prices.vc, "post", id, `/${off.optionId}/cancel`, reason);
    expect(await statusOf(off.id)).toBe("withdrawn");
    expect(await prices.approval(off.approvalId)).toMatchObject({ status: "superseded" });

    const no = await prices.offered(id, "Turned Down");
    await prices.options.answer(kiara, id, no.optionId, { decision: "declined", comment: "No" });
    expect(await statusOf(no.id)).toBe("withdrawn");
  });

  it("refuses to share what the family can't be asked about", async () => {
    const { options, vc } = prices;
    const { id: vendorId } = await options.vendors.add("Not Sent");
    const [unsent] = await options.offer(id, [vendorId], { scopeText: "Everything" });
    const early = await prices.draft(id, unsent?.id ?? "");
    const first = await prices.tryShare(id, early.id);
    expect(first.status).toBe(409);
    expect(first.body.error.message).toContain("to the family first");

    const sent = await options.sent(id, "Ended Offer");
    const old = { optionId: sent.id, title: "Old", amount: inr(1), validUntil: "2020-01-01" };
    expect((await prices.at(vc, "post", id, "vendor-proposals", "", old)).status).toBe(400);
    const draft = await prices.draft(id, sent.id);
    await prices.suite.prisma.vendorProposal.update({
      where: { id: draft.id },
      data: { validUntil: new Date("2026-01-01") },
    });
    expect((await prices.tryShare(id, draft.id)).status).toBe(409);

    const alone = await options.wedding("Another budget");
    const option = await options.sent(id, "Hotel Line");
    const hotelLine = await prices.planned(id, "Rooms", { side: "hotel" });
    const forRooms = await prices.draft(id, option.id);
    expect((await prices.tryShare(id, forRooms.id, { lineId: hotelLine })).status).toBe(409);
    const elsewhere = await prices.planned(alone, "Elsewhere");
    expect((await prices.tryShare(id, forRooms.id, { lineId: elsewhere })).status).toBe(400);
  });

  it("keeps the budget still under a price they are deciding on, and under one they agreed to", async () => {
    const lineId = await prices.planned(id, "Held line");
    const offered = await prices.offered(id, "Held", { lineId });
    const line = `/lines/${lineId}`;
    const ask = () => prices.budget(SA, "post", id, "/approvals", { lineIds: [lineId] });
    expect((await prices.budget(SA, "delete", id, line)).status).toBe(409);
    expect((await prices.budget(SA, "patch", id, line, { side: "hotel" })).status).toBe(409);
    expect((await ask()).status).toBe(409);
    await say(offered.approvalId, YES);
    await prices.budget(SA, "patch", id, line, { estimate: inr(9_000_000) });
    // The family's own page of the line names whose price that is (D-344).
    const own = `/projects/weddings/${id}/budget/lines/${lineId}`;
    const { vendorPrice } = await prices.ok(prices.suite.call(kiara.subject, "get", own));
    const { amount } = offered;
    expect(vendorPrice).toEqual({ vendorName: expect.stringContaining("Held"), amount });
    expect((await ask()).body.error.message).toContain("Send them a new version");
  });

  it("writes a yes down for someone, and says on the vendor what it stands on", async () => {
    const offered = await prices.offered(id, "On The Phone");
    const body = { approverUserId: kiara.userId, decision: "approved", comment: "On a call, 4 pm" };
    const res = await prices.onBehalf(offered.approvalId, body);
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    expect(await prices.options.one(id, offered.optionId)).toMatchObject({
      status: "selected",
      answer: { comment: "On a call, 4 pm", recordedBy: { id: expect.any(String) } },
    });
  });

  it("notes a large change of the budget, and leaves one above the limit to a Super Admin", async () => {
    const wedding = await prices.options.wedding("Moves a lot");
    const moves = await prices.options.approver("moves-k", wedding);
    const option = await prices.options.sent(wedding, "Very Dear");
    const lineId = await prices.planned(wedding, "Photos", { estimate: inr(1_000_000) });
    await prices.ok(prices.budget(SA, "post", wedding, "/approvals", { lineIds: [lineId] }));
    const { asked } = await prices.ok(prices.budget(SA, "get", wedding, `/lines/${lineId}/costs`));
    expect((await prices.answer(moves, asked.approvalId, YES)).status).toBe(200);
    const { id: draft } = await prices.draft(wedding, option.id, { amount: inr(9_000_000) });
    expect((await prices.tryShare(wedding, draft, { lineId }, {}, PM)).status).toBe(403);
    expect((await prices.tryShare(wedding, draft, { lineId }, {}, SA)).status).toBe(200);
  });
});
