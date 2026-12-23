import {
  indiaDay,
  type BudgetLineFinanceView,
  type ClientApproval,
  type ClientVendorProposal,
  type StaffApproval,
  type VendorProposalItem,
  type VendorProposalPlace,
  type VendorQuote,
} from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { startVendorOptions, type VendorOptionsSuite } from "./vendor-options-suite.js";
import { SA } from "./vendors-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];
type Kind = "vendor-quotes" | "vendor-proposals";

export const inr = (minor: number) => ({ minor, currency: "INR" });
/** Today in India, the last day a quote can have come. */
export const TODAY = indiaDay(new Date());

/** The suite of a wedding's vendors, with what they cost. */
export interface VendorProposalsSuite {
  readonly options: VendorOptionsSuite;
  readonly suite: WeddingsSuite;
  readonly vc: string;
  /** One request to a wedding's quotes or proposals, `path` being what follows the kind. */
  at(
    subject: string,
    method: Method,
    projectId: string,
    kind: Kind,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** Writes down a quote of forty thousand rupees that came today, unless told otherwise. */
  quote(projectId: string, optionId: string, extra?: object): Promise<VendorQuote>;
  quotes(subject: string, projectId: string): Promise<VendorQuote[]>;
  /** A draft at fifty thousand rupees that costs AMPM forty, unless told otherwise. */
  draft(projectId: string, optionId: string, extra?: object): Promise<VendorProposalItem>;
  /** Asks to share a version, as the Vendor Coordinator; for a new line under photography unless told otherwise. */
  tryShare(
    projectId: string,
    id: string,
    budget?: VendorProposalPlace,
    extra?: object,
    subject?: string,
  ): ReturnType<Call>;
  share(projectId: string, id: string, budget?: VendorProposalPlace): Promise<VendorProposalItem>;
  /** A vendor sent to the family with its first version shared. */
  offered(
    projectId: string,
    name: string,
    budget?: VendorProposalPlace,
    extra?: object,
  ): Promise<VendorProposalItem>;
  proposal(projectId: string, id: string, subject?: string): Promise<VendorProposalItem>;
  /** What the family reads of its vendors' prices. */
  theirs(who: Login, projectId: string): Promise<ClientVendorProposal[]>;
  approval(id: string | null): Promise<StaffApproval>;
  familyReads(who: Login, approvalId: string | null): Promise<ClientApproval>;
  answer(who: Login, approvalId: string | null, body: object): ReturnType<Call>;
  onBehalf(approvalId: string | null, body: object): ReturnType<Call>;
  /** The one line a proposal is for, as Finance reads it. */
  line(projectId: string, proposal: VendorProposalItem): Promise<BudgetLineFinanceView>;
  budget(
    subject: string,
    method: Method,
    projectId: string,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** A line planned at sixty thousand rupees, bought from a vendor. */
  planned(projectId: string, title: string, extra?: object): Promise<string>;
  category(key: string): Promise<string>;
  attach(subject: string, path: string, bytes: Buffer): Promise<request.Response>;
  /** What a request that must succeed answers with. */
  ok(sent: ReturnType<Call>): Promise<request.Response["body"]>;
}

/**
 * Starts the suite of a wedding's vendors (`startVendorOptions`) with what the suites of their prices share (D-332).
 *
 * @example
 * let prices: VendorProposalsSuite;
 * beforeAll(async () => (prices = await startVendorProposals("E2E-Prices")));
 */
export async function startVendorProposals(tag: string): Promise<VendorProposalsSuite> {
  const options = await startVendorOptions(tag);
  const { suite, vc } = options;
  const { call, prisma } = suite;
  const ok: VendorProposalsSuite["ok"] = async (sent) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const at: VendorProposalsSuite["at"] = (subject, method, projectId, kind, path = "", body) =>
    call(subject, method, `${WEDDINGS}/${projectId}/${kind}${path}`, body);
  const category: VendorProposalsSuite["category"] = async (categoryKey) =>
    (await prisma.budgetCategory.findUniqueOrThrow({ where: { categoryKey } })).id;
  const draft: VendorProposalsSuite["draft"] = (projectId, optionId, extra) => {
    const usual = { title: "Photography", amount: inr(5_000_000), cost: inr(4_000_000) };
    return ok(at(vc, "post", projectId, "vendor-proposals", "", { optionId, ...usual, ...extra }));
  };
  const tryShare: VendorProposalsSuite["tryShare"] = async (
    projectId,
    id,
    budget,
    extra,
    subject = vc,
  ) => {
    const place = budget ?? { categoryId: await category("photography") };
    const body = { budget: place, ...extra };
    return at(subject, "post", projectId, "vendor-proposals", `/${id}/share`, body);
  };
  const share: VendorProposalsSuite["share"] = (projectId, id, budget) =>
    ok(tryShare(projectId, id, budget));
  const budget: VendorProposalsSuite["budget"] = (subject, method, projectId, path = "", body) =>
    call(subject, method, `${WEDDINGS}/${projectId}/budget${path}`, body);

  return {
    options,
    suite,
    vc,
    at,
    ok,
    category,
    draft,
    tryShare,
    share,
    budget,
    quote: (projectId, optionId, extra) => {
      const usual = { amount: inr(4_000_000), receivedOn: TODAY };
      return ok(at(vc, "post", projectId, "vendor-quotes", "", { optionId, ...usual, ...extra }));
    },
    quotes: async (subject, projectId) =>
      (await ok(at(subject, "get", projectId, "vendor-quotes"))).items,
    offered: async (projectId, name, place, extra) => {
      const option = await options.sent(projectId, name);
      const { id } = await draft(projectId, option.id, extra);
      return share(projectId, id, place);
    },
    proposal: async (projectId, id, subject = vc) => {
      const { items } = await ok(at(subject, "get", projectId, "vendor-proposals"));
      const found = items.find((item: VendorProposalItem) => item.id === id);
      if (!found) throw new Error("the wedding has no such proposal");
      return found;
    },
    theirs: async ({ subject }, projectId) =>
      (await ok(call(subject, "get", `/projects/weddings/${projectId}/vendor-proposals`))).items,
    approval: (id) => ok(call(SA, "get", `/approvals-admin/approvals/${id}`)),
    familyReads: ({ subject }, id) => ok(call(subject, "get", `/approvals/${id}`)),
    answer: ({ subject }, id, body) => call(subject, "post", `/approvals/${id}/decision`, body),
    onBehalf: (id, body) => call(SA, "post", `/approvals-admin/approvals/${id}/decision`, body),
    line: (projectId, { budgetLine }) =>
      ok(budget(SA, "get", projectId, `/lines/${budgetLine?.id}/costs`)),
    planned: async (projectId, title, extra) => {
      const categoryId = await category("photography");
      const body = { categoryId, title, estimate: inr(6_000_000), side: "vendor", ...extra };
      return (await ok(budget(SA, "post", projectId, "/lines", body))).id;
    },
    attach: async (subject, path, bytes) => {
      const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
      return request(suite.app.getHttpServer())
        .post(`${WEDDINGS}/${path}`)
        .set("authorization", `Bearer ${await adapter.mint(subject)}`)
        .set("content-type", "application/octet-stream")
        .send(bytes);
    },
  };
}
