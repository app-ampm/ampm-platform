import type { VendorWeddingItem, VendorWorkList } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, messageOf } from "./functions-suite.js";
import {
  startVendorDelivery,
  type Hired,
  type VendorDeliverySuite,
} from "./vendor-delivery-suite.js";
import { inr, TODAY } from "./vendor-proposals-suite.js";
import { FA, HT, PM, SA } from "./vendors-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

const ENDED = { to: "terminated", reason: "They can’t come after all" };

/** AMPM's contracts and invoices with the vendors its families chose, and what each does for AMPM (D-335). */
describe("What AMPM has on paper with a wedding's vendor (e2e)", () => {
  let delivery: VendorDeliverySuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    delivery = await startVendorDelivery("E2E-Paper");
    id = await delivery.options.wedding("Paper");
    kiara = await delivery.options.approver("paper-k", id);
  });
  afterAll(async () => delivery.suite.close());

  const hired = (name: string) => delivery.hired(id, kiara, name);
  const write = (projectId: string, optionId: string) =>
    delivery.contracts("post", projectId, "", {
      title: "Photography",
      cost: inr(8_000),
      supplier: { party: "vendor", optionId },
    });
  const statusOf = async (on: Hired) => (await delivery.standing(on)).status;

  it("is with a vendor the family chose, and never with one still being looked at", async () => {
    const waiting = await delivery.options.sent(id, "Not Yet");
    const early = await write(id, waiting.id);
    expect(early.status).toBe(400);
    expect(faultsOf(early)).toHaveProperty(["supplier.optionId"]);
    const on = await hired("Chosen");
    const elsewhere = await delivery.options.wedding("Paper elsewhere");
    expect((await write(elsewhere, on.optionId)).status).toBe(400);

    const contract = await delivery.contract(on);
    expect(contract).toMatchObject({
      party: "vendor",
      supplier: {
        hotelId: null,
        optionId: on.optionId,
        name: delivery.options.vendors.named("Chosen"),
      },
    });
    // It may turn out to be somebody else's, and then with the vendor again.
    const patch = async (supplier: object) =>
      (await delivery.contracts("patch", id, `/${contract.id}`, { supplier })).body.data.supplier;
    const byName = { party: "vendor", name: "Marigold Décor" };
    expect(await patch(byName)).toEqual({ hotelId: null, optionId: null, name: "Marigold Décor" });
    expect(await patch({ party: "vendor", optionId: on.optionId })).toMatchObject({
      optionId: on.optionId,
    });
  });

  it("moves the vendor on when it is signed, tells Finance and the lead, and moves it back when it ends", async () => {
    const on = await hired("Signed");
    const [first, second] = [await delivery.contract(on), await delivery.contract(on)];
    expect(await statusOf(on)).toBe("selected");
    const [fa, pm] = [await delivery.suite.userId(FA), await delivery.suite.userId(PM)];
    const told = (userId: string) => delivery.options.notices(userId, "vendor.contract_signed", id);
    const before = [await told(fa), await told(pm)];
    expect((await delivery.sign(on, first.id)).status).toBe(200);
    expect(await statusOf(on)).toBe("contracted");
    expect([await told(fa), await told(pm)]).toEqual(before.map((count) => count + 1));
    expect(await told(await delivery.suite.userId(SA)), "who signed it").toBe(0);

    await delivery.sign(on, second.id);
    const end = (contractId: string) =>
      delivery.contracts("post", id, `/${contractId}/moves`, ENDED);
    expect((await end(first.id)).status).toBe(200);
    expect(await statusOf(on), "the other still holds").toBe("contracted");
    expect((await end(second.id)).status).toBe(200);
    expect(await statusOf(on)).toBe("selected");
    const audits = (await auditsOf(delivery.suite, on.optionId)).slice(-2);
    expect(audits.map(({ afterJson }) => afterJson)).toEqual([
      { status: "contracted" },
      { status: "selected" },
    ]);
  });

  it("keeps a vendor on the wedding while it is signed, and ends with it when it isn't", async () => {
    const on = await hired("Off");
    const draft = await delivery.contract(on);
    const signed = await delivery.contract(on);
    await delivery.sign(on, signed.id);
    const off = () => delivery.at(delivery.vc, "post", on, "/cancel", { reason: "Too dear" });
    const refused = await off();
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toBe("There is a signed contract with them. End it first");
    expect(await statusOf(on)).toBe("contracted");
    await delivery.contracts("post", id, `/${signed.id}/moves`, ENDED);
    expect((await off()).status).toBe(200);
    expect(await statusOf(on)).toBe("cancelled");
    const { items } = (await delivery.contracts("get", id)).body.data;
    expect(items.find((contract: { id: string }) => contract.id === draft.id)).toMatchObject({
      status: "terminated",
      endReason: "They are off the wedding",
    });
    // Its last invoice still comes, and a contract with it no more.
    expect((await write(id, on.optionId)).status).toBe(400);
    expect((await delivery.billed(on)).supplier).toMatchObject({ optionId: on.optionId });
    // What it was agreed with stays with it, and may still be put right.
    const kept = { supplier: { party: "vendor", optionId: on.optionId }, title: "The photos" };
    const change = await delivery.contracts("patch", id, `/${draft.id}`, kept);
    expect(change.status, "an ended contract is closed").toBe(409);
  });

  it("commits the vendor's own line of the budget when it is signed", async () => {
    const offered = await delivery.prices.offered(id, "Budgeted");
    const yes = await delivery.prices.answer(kiara, offered.approvalId, { decision: "approved" });
    expect(yes.status).toBe(200);
    const on = { projectId: id, optionId: offered.optionId, vendorId: "" };
    const lineIds = [offered.budgetLine?.id];
    const contract = await delivery.contract(on, { lineIds, cost: inr(4_000_000) });
    await delivery.sign(on, contract.id);
    expect(await delivery.prices.line(id, offered)).toMatchObject({
      status: "committed",
      contract: { id: contract.id },
    });
  });

  describe("what a vendor does for AMPM", () => {
    const weddings = async (subject: string, on: Hired) => {
      const res = await delivery.options.vendors.at(subject, "get", on.vendorId, "/weddings");
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return res.body.data.items as VendorWeddingItem[];
    };
    const work = (subject: string, ids: readonly string[]) =>
      delivery.suite.call(subject, "get", `/vendors-admin/work?ids=${ids.join(",")}`);

    it("says on its page what AMPM agreed and paid, only to who may read each", async () => {
      const on = await hired("Paid");
      expect((await weddings(SA, on))[0]).toMatchObject({
        contract: "none",
        cost: null,
        paid: inr(0),
      });
      const contract = await delivery.contract(on, { cost: inr(50_000) });
      expect((await weddings(SA, on))[0]).toMatchObject({ contract: "unsigned", cost: null });
      await delivery.sign(on, contract.id);
      const bill = await delivery.billed(on, { cost: inr(20_000) });
      const path = `${WEDDINGS}/${id}/bills/${bill.id}/payments`;
      const paid = { amount: inr(15_000), paidOn: TODAY, reference: "PAPER-1" };
      expect((await delivery.suite.call(FA, "post", path, paid)).status).toBe(201);

      const whole = { contract: "signed", cost: inr(50_000), paid: inr(15_000) };
      for (const subject of [SA, FA]) {
        expect((await weddings(subject, on))[0], subject).toMatchObject(whole);
      }
      // The Vendor Coordinator reads every contract with a vendor, and the invoices of their own weddings alone.
      const [agreed] = await weddings(delivery.vc, on);
      expect(agreed).toMatchObject({ contract: "signed", cost: inr(50_000) });
      expect(agreed).not.toHaveProperty("paid");
      const { subject: theirOwn } = await delivery.suite.staff("vc-in", "vendor_coordinator", id);
      expect((await weddings(theirOwn, on))[0]).toMatchObject(whole);
      const { subject: hospitality } = await delivery.suite.staff("paper-hl", "hospitality", id);
      const [seen] = await weddings(hospitality, on);
      for (const field of ["contract", "cost", "paid"]) expect(seen).not.toHaveProperty(field);
    });

    it("counts its weddings for the list and names the next one, for who reads them all", async () => {
      const on = await hired("Listed");
      const { id: idle } = await delivery.options.vendors.add("Idle");
      const past = await delivery.options.wedding("Paper past");
      const before = await delivery.options.approver("paper-p", past);
      await delivery.hiredToo(past, before, on.vendorId);
      await delivery.suite.prisma.weddingProject.update({
        where: { id: past },
        data: { dateFrom: new Date("2024-02-01"), dateTo: new Date("2024-02-02") },
      });

      const res = await work(delivery.vc, [on.vendorId, idle]);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      const { items } = res.body.data as VendorWorkList;
      expect(items).toEqual([
        {
          vendorId: on.vendorId,
          weddings: 2,
          next: expect.objectContaining({
            wedding: expect.objectContaining({ id }),
            contract: "none",
          }),
        },
        { vendorId: idle, weddings: 0, next: null },
      ]);
      await delivery.contract(on);
      const again = (await work(FA, [on.vendorId])).body.data as VendorWorkList;
      expect(again.items[0]?.next?.contract).toBe("unsigned");
      for (const subject of [PM, HT, kiara.subject]) {
        expect((await work(subject, [on.vendorId])).status, subject).not.toBe(200);
      }
      expect((await work(SA, [])).status).toBe(400);
    });
  });
});
