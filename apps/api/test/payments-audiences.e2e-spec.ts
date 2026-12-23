import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA } from "./budget-suite.js";
import { TODAY } from "./contracts-suite.js";
import { inDays, startPayments, type Money, type PaymentsSuite } from "./payments-suite.js";
import type { Login } from "./weddings-suite.js";

/** A figure and a name that stand nowhere else, so finding one in an answer means it leaked. */
const PAID = 71_234_500;
const VENDOR = "Zebra Sound and Light";

/**
 * Who reads and keeps what a wedding's client pays, and what its hotels and vendors ask for (permission-matrix
 * §5.2, §5.7, D-325), on one wedding: every role that has a login, and the family, on every route.
 */
describe("Who reaches a wedding's payments and bills (e2e)", () => {
  let payments: PaymentsSuite;
  let id: string;
  let kiara: Login;
  const people: Record<string, string> = { SA, FA, PM, HT };
  const bill: Record<string, string> = {};
  let part: string;
  let invoice: string;
  let paid: string;

  beforeAll(async () => {
    payments = await startPayments("E2E-PaidWho");
    const { suite, contracts } = payments;
    id = await suite.wedding("Whole");
    const elsewhere = await suite.wedding("Elsewhere");
    kiara = await suite.family("pwho-k", id);
    people["family"] = kiara.subject;
    people["other family"] = (await suite.family("pwho-o", elsewhere)).subject;
    const onTeam = [
      ["CD", "creative"],
      ["HL", "hospitality"],
      ["VC", "vendor_coordinator"],
      ["RG", "rsvp_team"],
      ["SM", "sales"],
    ] as const;
    for (const [role, key] of onTeam) {
      people[role] = (await suite.staff(`pwho-${role}`.toLowerCase(), key, id)).subject;
    }
    people["other PM"] = (await suite.staff("pwho-opm", "project_manager", elsewhere)).subject;
    const hotelId = await contracts.hotel(id);
    const cost = inr(PAID);
    bill["hotel"] = (await payments.owe(id, { supplier: { party: "hotel", hotelId }, cost })).id;
    const vendor = { party: "vendor", name: VENDOR };
    bill["vendor"] = (await payments.owe(id, { supplier: vendor, cost })).id;
    const sent = await payments.sent(id);
    part = sent.id;
    invoice = sent.invoice?.id ?? "";
    await payments.pay(id, part, 1_000, { reference: "UTR-SECRET-9" });
    paid = (await payments.milestone(id, part)).payments[0]?.id ?? "";
    for (const what of ["hotel", "vendor"]) {
      const entry = { amount: inr(PAID), paidOn: TODAY, reference: `OUT-${what}` };
      const path = `/${bill[what]}/payments`;
      expect((await payments.at(FA, "post", id, "bills", path, entry)).status).toBe(201);
    }
  });
  afterAll(async () => payments.suite.close());

  const as = (role: string) => people[role] ?? role;
  const seen = async (role: string, money: Money) => {
    const { status, body } = await payments.at(as(role), "get", id, money);
    if (status !== 200) {
      expect(JSON.stringify(body)).not.toContain(VENDOR);
      return status;
    }
    if (money === "payments") return body.data.milestones.length;
    return body.data.items.map(({ party }: { party: string }) => party).sort();
  };

  it.each([
    ["SA", 1, ["hotel", "vendor"]],
    ["FA", 1, ["hotel", "vendor"]],
    ["PM", 1, ["hotel", "vendor"]],
    ["SM", 1, 404],
    ["HT", 404, ["hotel"]],
    ["VC", 404, ["vendor"]],
    ["CD", 404, 404],
    ["HL", 404, 404],
    ["RG", 404, 404],
    ["other PM", 404, 404],
    ["family", 404, 404],
  ])("shows %s, of what the client pays, %j, and of the bills %j", async (role, theirs, ours) => {
    expect([await seen(role, "payments"), await seen(role, "bills")]).toEqual([theirs, ours]);
  });

  it("shows a side's own team no total of the other side's", async () => {
    const mine = await payments.bills(id, HT);
    expect(mine.totals).toEqual({ billed: inr(PAID), paid: inr(PAID) });
    expect(JSON.stringify(mine)).not.toContain(VENDOR);
  });

  it("is kept by Finance and the Super Admin alone; whoever only reads it is told so", async () => {
    const entry = { amount: inr(5), paidOn: TODAY, reference: "NO" };
    const one = { name: "Mine", amount: inr(5), dueDate: TODAY };
    const terms = { number: "NO-1", issueDate: TODAY, dueDate: TODAY, amount: inr(5) };
    const reason = { reason: "Because" };
    const writes = [
      ["post", "/milestones", one],
      ["patch", `/milestones/${part}`, { name: "Mine" }],
      ["delete", `/milestones/${part}`, undefined],
      ["post", `/milestones/${part}/waive`, reason],
      ["post", `/milestones/${part}/restore`, undefined],
      ["post", `/milestones/${part}/remind`, undefined],
      ["post", `/milestones/${part}/received`, entry],
      ["post", `/received/${paid}/refunds`, entry],
      ["delete", `/received/${paid}`, undefined],
      ["post", `/milestones/${part}/invoices`, terms],
      ["patch", `/invoices/${invoice}`, { internalNotes: "Mine" }],
      ["post", `/invoices/${invoice}/send`, undefined],
      ["post", `/invoices/${invoice}/cancel`, reason],
      ["post", `/invoices/${invoice}/file`, undefined],
    ] as const;
    // Money out is for the hotel team to read and not for Sales, and a refund is money out.
    const refunding = { SM: 404, PM: 403, HT: 403, "other PM": 404, family: 404 } as const;
    for (const [method, path, body] of writes) {
      for (const [role, status] of [
        ["SM", 403],
        ["PM", 403],
        ["HT", 404],
        ["other PM", 404],
        ["family", 404],
      ] as const) {
        const res = await payments.at(as(role), method, id, "payments", path, body);
        const expected = path.endsWith("/refunds") ? refunding[role] : status;
        expect(res.status, `${role} ${method} ${path}`).toBe(expected);
      }
    }
  });

  it("takes a bill from the team that looks after its side, on any wedding they reach", async () => {
    const hotelId = await payments.contracts.hotel(id);
    const terms = { issueDate: TODAY, dueDate: inDays(5), cost: inr(10) };
    const from = {
      hotel: { party: "hotel", hotelId },
      vendor: { party: "vendor", name: "Dhol" },
    };
    const write = async (role: string, side: "hotel" | "vendor") => {
      const body = { ...terms, number: `${role}-${side}`, supplier: from[side] };
      return (await payments.at(as(role), "post", id, "bills", "", body)).status;
    };
    expect([await write("HT", "hotel"), await write("HT", "vendor")]).toEqual([201, 403]);
    expect([await write("VC", "vendor"), await write("VC", "hotel")]).toEqual([201, 403]);
    expect([await write("PM", "vendor"), await write("SM", "vendor")]).toEqual([403, 404]);
    expect([await write("family", "vendor"), await write("other PM", "hotel")]).toEqual([404, 404]);
  });

  it("lets a side's own team neither change a bill nor pay it", async () => {
    const entry = { amount: inr(5), paidOn: TODAY, reference: "NO" };
    const path = `/${bill["hotel"]}`;
    const change = { internalNotes: "Mine" };
    // The hotel team reads bills of its own side alone, so a refusal tells it nothing of the others.
    for (const [role, status] of [
      ["HT", 404],
      ["PM", 403],
    ] as const) {
      expect((await payments.at(as(role), "patch", id, "bills", path, change)).status).toBe(status);
      const reason = { reason: "Mine" };
      const cancelled = await payments.at(as(role), "post", id, "bills", `${path}/cancel`, reason);
      expect(cancelled.status, role).toBe(status);
      const sent = await payments.at(as(role), "post", id, "bills", `${path}/payments`, entry);
      expect(sent.status, role).toBe(403);
    }
    // The other side's is not there for them.
    const other = `/${bill["vendor"]}/file/link`;
    expect((await payments.at(HT, "post", id, "bills", other)).status).toBe(404);
  });

  it("AC-36.6: gives the family what they pay, and nothing AMPM paid anyone", async () => {
    const list = await payments.theirs(kiara, id);
    expect(list.milestones).toHaveLength(1);
    const page = await payments.theirOne(kiara, part);
    for (const answer of [list, page]) {
      const text = JSON.stringify(answer);
      for (const secret of [VENDOR, String(PAID), "OUT-", "UTR-SECRET-9", "internalNotes", "by"]) {
        expect(text, secret).not.toContain(secret === "by" ? '"by"' : secret);
      }
    }
    expect(page.wedding.id).toBe(id);
  });

  it("gives the same to nobody else", async () => {
    for (const role of ["other family", "SA", "PM"]) {
      const { call } = payments.suite;
      for (const [method, path] of [
        ["get", `/projects/weddings/${id}/payments`],
        ["get", `/projects/payment-milestones/${part}`],
        ["post", `/projects/payment-milestones/${part}/invoice/link`],
        ["post", `/projects/payment-milestones/${part}/said-paid`],
        ["post", `/projects/weddings/${id}/budget/statement/link`],
      ] as const) {
        expect((await call(as(role), method, path)).status, `${role} ${path}`).toBe(404);
      }
    }
  });

  it("is not there at all while the weddings switch is off", async () => {
    await payments.suite.switchTo(false);
    const statuses = [
      (await payments.at(SA, "get", id, "payments")).status,
      (await payments.at(SA, "get", id, "bills")).status,
      (await payments.suite.call(SA, "get", "/projects-admin/bills")).status,
      (await payments.suite.call(SA, "get", "/projects-admin/payment-milestones")).status,
      (await payments.suite.call(kiara.subject, "get", `/projects/weddings/${id}/payments`)).status,
    ];
    await payments.suite.switchTo(true);
    expect(statuses).toEqual([404, 404, 404, 404, 404]);
  });
});
