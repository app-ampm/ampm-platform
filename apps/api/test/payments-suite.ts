import type {
  DocumentLinkView,
  FamilyMilestonePage,
  FamilyPayments,
  PaymentMilestone,
  WeddingBill,
  WeddingBillList,
  WeddingPayments,
} from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { FA, inr } from "./budget-suite.js";
import { PAPER, startContracts, TODAY, type ContractsSuite } from "./contracts-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];

const DAY_MS = 24 * 60 * 60 * 1000;

/** A day so many days from today in India, as a contract writes it. */
export const inDays = (days: number): string =>
  new Date(Date.parse(TODAY) + days * DAY_MS).toISOString().slice(0, 10);

/** What the team reads of a wedding's payments, from its client or to its suppliers. */
export type Money = "payments" | "bills";

/** The contracts suite, with what a wedding's client pays and what its suppliers ask for. */
export interface PaymentsSuite {
  readonly contracts: ContractsSuite;
  readonly suite: ContractsSuite["suite"];
  /** One request to a wedding's payments or bills, `path` being what follows it. */
  at(
    subject: string,
    method: Method,
    projectId: string,
    money: Money,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  read(projectId: string): Promise<WeddingPayments>;
  bills(projectId: string, subject?: string): Promise<WeddingBillList>;
  /** One milestone as the team reads it now. */
  milestone(projectId: string, id: string): Promise<PaymentMilestone>;
  bill(projectId: string, id: string): Promise<WeddingBill>;
  /** Adds a milestone as Finance: five thousand rupees, due in twenty days, unless told otherwise. */
  add(projectId: string, extra?: object): Promise<PaymentMilestone>;
  /** Writes its invoice, for as much and by the same day, unless told otherwise. */
  invoice(projectId: string, milestoneId: string, extra?: object): ReturnType<Call>;
  /** Attaches the PDF of an invoice, as Finance. */
  attach(projectId: string, id: string, money?: Money, subject?: string): Promise<request.Response>;
  /** A milestone whose invoice the family has. */
  sent(projectId: string, extra?: object): Promise<PaymentMilestone>;
  /** Writes down what the client paid on a milestone, today by bank transfer, as Finance. */
  pay(projectId: string, milestoneId: string, minor: number, extra?: object): ReturnType<Call>;
  /** Writes down a vendor's bill as Finance, unless told otherwise. */
  owe(projectId: string, extra?: object): Promise<WeddingBill>;
  theirs(who: Login, projectId: string): Promise<FamilyPayments>;
  theirOne(who: Login, milestoneId: string): Promise<FamilyMilestonePage>;
  link(
    subject: string,
    projectId: string,
    invoiceId: string,
    money?: Money,
  ): Promise<DocumentLinkView>;
  /** The in-app notices one person has had about a milestone or a wedding, oldest first. */
  heard(userId: string, entityId: string): Promise<string[]>;
  /** What was recorded about one thing, oldest first. */
  audit(entityType: string, entityId: string): Promise<string[]>;
}

/**
 * Starts the contracts suite (`startContracts`) with what the payment suites share.
 *
 * @example
 * let payments: PaymentsSuite;
 * beforeAll(async () => (payments = await startPayments("E2E-Pay")));
 */
export async function startPayments(tag: string): Promise<PaymentsSuite> {
  const contracts = await startContracts(tag);
  const { suite } = contracts;
  const { call, prisma } = suite;
  let turn = 0;
  const next = (what: string) => `${tag}-${what}-${(turn += 1)}`;
  const ok = async (sent: Promise<request.Response>) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const at: PaymentsSuite["at"] = (subject, method, projectId, money, path = "", body) =>
    call(subject, method, `${WEDDINGS}/${projectId}/${money}${path}`, body);
  const read: PaymentsSuite["read"] = (projectId) => ok(at(FA, "get", projectId, "payments"));
  const bills: PaymentsSuite["bills"] = (projectId, subject = FA) =>
    ok(at(subject, "get", projectId, "bills"));
  const one = <T extends { readonly id: string }>(rows: readonly T[], id: string): T => {
    const row = rows.find((item) => item.id === id);
    if (!row) throw new Error(`${id} is not among them`);
    return row;
  };
  const milestone: PaymentsSuite["milestone"] = async (projectId, id) =>
    one((await read(projectId)).milestones, id);
  const attach: PaymentsSuite["attach"] = async (projectId, id, money = "payments", who = FA) => {
    const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
    const path = money === "payments" ? `payments/invoices/${id}` : `bills/${id}`;
    return request(suite.app.getHttpServer())
      .post(`${WEDDINGS}/${projectId}/${path}/file`)
      .set("authorization", `Bearer ${await adapter.mint(who)}`)
      .set("content-type", "application/octet-stream")
      .send(PAPER);
  };
  const add: PaymentsSuite["add"] = async (projectId, extra) => {
    const name = next("part");
    const usual = { name, amount: inr(500_000), dueDate: inDays(20) };
    const body = { ...usual, ...extra };
    const view: WeddingPayments = await ok(
      at(FA, "post", projectId, "payments", "/milestones", body),
    );
    const added = view.milestones.find((row) => row.name === body.name);
    if (!added) throw new Error("the milestone was not added");
    return added;
  };
  const invoice: PaymentsSuite["invoice"] = async (projectId, milestoneId, extra) => {
    const { amount, dueDate } = await milestone(projectId, milestoneId);
    const usual = { number: next("inv"), issueDate: TODAY, dueDate, amount };
    const path = `/milestones/${milestoneId}/invoices`;
    return at(FA, "post", projectId, "payments", path, { ...usual, ...extra });
  };

  return {
    contracts,
    suite,
    at,
    read,
    bills,
    milestone,
    bill: async (projectId, id) => one((await bills(projectId)).items, id),
    add,
    invoice,
    attach,
    sent: async (projectId, extra) => {
      const { id } = await add(projectId, extra);
      // What was due before today was invoiced before that.
      const { dueDate } = await milestone(projectId, id);
      const issueDate = dueDate !== null && dueDate < TODAY ? dueDate : TODAY;
      await ok(invoice(projectId, id, { issueDate }));
      const written = await milestone(projectId, id);
      const invoiceId = written.invoice?.id ?? "";
      await ok(attach(projectId, invoiceId));
      await ok(at(FA, "post", projectId, "payments", `/invoices/${invoiceId}/send`));
      return milestone(projectId, id);
    },
    pay: (projectId, milestoneId, minor, extra) => {
      const usual = { amount: inr(minor), paidOn: TODAY, reference: next("utr") };
      const path = `/milestones/${milestoneId}/received`;
      return at(FA, "post", projectId, "payments", path, { ...usual, ...extra });
    },
    owe: async (projectId, extra) => {
      const usual = {
        supplier: { party: "vendor", name: "Marigold Décor" },
        number: next("bill"),
        issueDate: TODAY,
        dueDate: inDays(15),
        cost: inr(300_000),
      };
      const body = { ...usual, ...extra };
      const { items }: WeddingBillList = await ok(at(FA, "post", projectId, "bills", "", body));
      const written = items.find(({ number }) => number === body.number);
      if (!written) throw new Error("the bill was not written down");
      return written;
    },
    theirs: ({ subject }, projectId) =>
      ok(call(subject, "get", `/projects/weddings/${projectId}/payments`)),
    theirOne: ({ subject }, milestoneId) =>
      ok(call(subject, "get", `/projects/payment-milestones/${milestoneId}`)),
    link: (subject, projectId, id, money = "payments") => {
      const path = money === "payments" ? `/invoices/${id}` : `/${id}`;
      return ok(at(subject, "post", projectId, money, `${path}/file/link`));
    },
    heard: async (recipientId, entityId) => {
      const rows = await prisma.notification.findMany({
        where: { recipientId, entityId, channel: "in_app" },
        orderBy: { id: "asc" },
        select: { templateKey: true },
      });
      return rows.map(({ templateKey }) => templateKey);
    },
    audit: async (entityType, entityId) => {
      const rows = await prisma.auditEvent.findMany({
        where: { entityType, entityId },
        orderBy: { id: "asc" },
        select: { action: true },
      });
      return rows.map(({ action }) => action);
    },
  };
}
