import type {
  SupplierContract,
  VendorDeliverable,
  VendorDelivery,
  VendorOptionItem,
  WeddingBill,
  WeddingBillList,
} from "@ampm/core";

import { SCOPE } from "./vendor-options-suite.js";
import {
  inr,
  startVendorProposals,
  TODAY,
  type VendorProposalsSuite,
} from "./vendor-proposals-suite.js";
import { FA, PAPER, SA } from "./vendors-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];

/** Which vendor of which wedding. */
export interface Hired {
  readonly projectId: string;
  readonly optionId: string;
  readonly vendorId: string;
}

/** The suite of a wedding's vendors and their prices, with what follows once one is chosen. */
export interface VendorDeliverySuite {
  readonly prices: VendorProposalsSuite;
  readonly options: VendorProposalsSuite["options"];
  readonly suite: WeddingsSuite;
  readonly vc: string;
  /** A new vendor the family said yes to. */
  hired(projectId: string, who: Login, name: string): Promise<Hired>;
  /** A vendor of the suite's the family of one more wedding said yes to. */
  hiredToo(projectId: string, who: Login, vendorId: string): Promise<Hired>;
  /** One request to a vendor of a wedding, `path` being what follows it. */
  at(subject: string, method: Method, on: Hired, path?: string, body?: object): ReturnType<Call>;
  /** What it brings, as the Vendor Coordinator reads it. */
  list(on: Hired): Promise<VendorDelivery>;
  /** Adds an album, unless told otherwise, as the Vendor Coordinator. */
  brings(on: Hired, extra?: object): Promise<VendorDeliverable>;
  /** Moves something it brings, as the wedding's Project Manager unless told otherwise. */
  move(on: Hired, id: string, body: object, subject?: string): ReturnType<Call>;
  /** The vendor on the wedding as the team reads it. */
  standing(on: Hired): Promise<VendorOptionItem>;
  /** One request to the wedding's contracts with its suppliers, as the Super Admin. */
  contracts(method: Method, projectId: string, path?: string, body?: object): ReturnType<Call>;
  /** A draft contract with it, for eighty rupees unless told otherwise. */
  contract(on: Hired, extra?: object): Promise<SupplierContract>;
  /** Attaches a paper and marks it signed today. */
  sign(on: Hired, contractId: string): ReturnType<Call>;
  /** An invoice from it, for ten rupees unless told otherwise. */
  billed(on: Hired, extra?: object): Promise<WeddingBill>;
}

/**
 * Starts the suite of a wedding's vendors and their prices (`startVendorProposals`) with what follows a family's yes
 * (D-335).
 *
 * @example
 * let delivery: VendorDeliverySuite;
 * beforeAll(async () => (delivery = await startVendorDelivery("E2E-Brings")));
 */
export async function startVendorDelivery(tag: string): Promise<VendorDeliverySuite> {
  const prices = await startVendorProposals(tag);
  const { options, suite, vc, ok, attach } = prices;
  const { call } = suite;
  let turn = 0;
  const at: VendorDeliverySuite["at"] = (subject, method, on, path = "", body) =>
    options.at(subject, method, on.projectId, `/${on.optionId}${path}`, body);
  const contracts: VendorDeliverySuite["contracts"] = (method, projectId, path = "", body) =>
    call(SA, method, `${WEDDINGS}/${projectId}/contracts/suppliers${path}`, body);
  const from = ({ optionId }: Hired) => ({ party: "vendor", optionId });
  const hiredToo: VendorDeliverySuite["hiredToo"] = async (projectId, who, vendorId) => {
    const [option] = await options.offer(projectId, [vendorId], { scopeText: SCOPE });
    if (!option) throw new Error("nothing was offered");
    await ok(options.send(projectId, [option.id]));
    await ok(options.answer(who, projectId, option.id, { decision: "selected" }));
    return { projectId, optionId: option.id, vendorId };
  };

  return {
    prices,
    options,
    suite,
    vc,
    at,
    contracts,
    hired: async (projectId, who, name) =>
      hiredToo(projectId, who, (await options.vendors.add(name)).id),
    hiredToo,
    list: (on) => ok(at(vc, "get", on, "/deliverables")),
    brings: async (on, extra) => {
      const body = { title: "The album", ...extra };
      const { items }: VendorDelivery = await ok(at(vc, "post", on, "/deliverables", body));
      const added = items.find(({ title }) => title === body.title);
      if (!added) throw new Error("it was not added");
      return added;
    },
    move: (on, id, body, subject = "local:pm") =>
      at(subject, "post", on, `/deliverables/${id}/moves`, body),
    standing: ({ projectId, optionId }) => options.one(projectId, optionId),
    contract: (on, extra) => {
      const usual = { title: "Photography", supplier: from(on), cost: inr(8_000) };
      return ok(contracts("post", on.projectId, "", { ...usual, ...extra }));
    },
    sign: async ({ projectId }, id) => {
      await ok(attach(SA, `${projectId}/contracts/suppliers/${id}/file`, PAPER));
      const signed = { to: "signed", signedAt: TODAY };
      return contracts("post", projectId, `/${id}/moves`, signed);
    },
    billed: async (on, extra) => {
      const number = `${tag}-${(turn += 1)}`;
      const dates = { issueDate: TODAY, dueDate: TODAY };
      const body = { supplier: from(on), number, ...dates, cost: inr(1_000), ...extra };
      const { items }: WeddingBillList = await ok(
        call(FA, "post", `${WEDDINGS}/${on.projectId}/bills`, body),
      );
      const written = items.find((bill) => bill.number === body.number);
      if (!written) throw new Error("the bill was not written down");
      return written;
    },
  };
}
