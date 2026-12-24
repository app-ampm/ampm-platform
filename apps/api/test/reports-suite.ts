import { indiaDate } from "@ampm/core";
import type { Response } from "supertest";
import { expect } from "vitest";

import { FA, inr, PM, SA } from "./budget-suite.js";
import {
  startVendorDelivery,
  type Hired,
  type VendorDeliverySuite,
} from "./vendor-delivery-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

export const REPORTS = "/projects-admin/reports";
/** Every report by the name its address has. */
export const REPORT_NAMES = [
  "weddings",
  "answers",
  "budgets",
  "margins",
  "vendors",
  "hotel-requests",
] as const;

/** A day on India's calendar, so many days from today. */
export const dayIn = (days: number): string =>
  indiaDate(new Date(), days).toISOString().slice(0, 10);
const stored = (days: number): Date => new Date(`${dayIn(days)}T00:00:00.000Z`);

/** Three weddings with a little of everything on the first, and who reads them. */
export interface ReportsSuite {
  readonly delivery: VendorDeliverySuite;
  readonly suite: VendorDeliverySuite["suite"];
  /** In twenty days, with everything on it; in ninety, with one late task; and one that is over. */
  readonly soon: string;
  readonly far: string;
  readonly over: string;
  /** A Project Manager on the first and the last, so that sums over all they read are of this suite's alone. */
  readonly own: Login;
  readonly hired: Hired;
  /** A report as one person reads it, `query` being what follows "?". */
  get(subject: string, report: string, query?: string): Promise<Response>;
  ok(sent: PromiseLike<Response>): Promise<Response["body"]["data"]>;
}

/**
 * Starts the suite of a wedding's vendors (`startVendorDelivery`) with what the reports count (TW-83, D-342).
 *
 * @example
 * let reports: ReportsSuite;
 * beforeAll(async () => (reports = await startReports("E2E-Reports")));
 */
export async function startReports(tag: string): Promise<ReportsSuite> {
  const delivery = await startVendorDelivery(tag);
  const { options, suite } = delivery;
  const { call, prisma } = suite;
  const ok: ReportsSuite["ok"] = async (sent) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const days = (from: number) => ({ dateFrom: dayIn(from), dateTo: dayIn(from + 2) });
  const soon = await options.wedding("Soon", days(20));
  const far = await options.wedding("Far", days(90));
  const over = await options.wedding("Over", days(10));
  const own = await suite.staff("reports-pm", "project_manager", soon, over);
  const family = await options.approver("reports-family", soon);

  const task = async (projectId: string, title: string, due: number | null, status?: string) => {
    const ownerUserId = await suite.userId(PM);
    const { id } = await ok(call(SA, "post", "/tasks", { title, projectId, ownerUserId }));
    const dueDate = due === null ? null : stored(due);
    // The day is set here because one that has passed can't be given.
    await prisma.task.update({ where: { id }, data: { dueDate } });
    if (!status) return;
    if (status === "completed") {
      await ok(call(PM, "post", `/tasks/${id}/status`, { status: "in_progress" }));
    }
    await ok(call(PM, "post", `/tasks/${id}/status`, { status }));
  };
  await task(soon, "Confirm the mandap", -4);
  await task(soon, "Ring the caterer", 3);
  await task(soon, "Choose a song", null);
  await task(soon, "Book the hall", -9, "completed");
  await task(far, "Choose the hall", -1);

  const { id: decor } = await prisma.budgetCategory.findUniqueOrThrow({
    where: { categoryKey: "decor" },
  });
  const budget = `${WEDDINGS}/${soon}/budget`;
  const lines = `${budget}/lines`;
  const line = async (title: string, minor: number, cost: number | null, spent: number) => {
    const body = { categoryId: decor, title, estimate: inr(minor), cost: cost && inr(cost) };
    const { id } = await ok(call(PM, "post", lines, body));
    if (spent > 0) {
      const entry = { description: "Paid", amount: inr(spent), incurredAt: dayIn(0) };
      await ok(call(FA, "post", `${lines}/${id}/cost-entries`, entry));
    }
    return id;
  };
  /** Asks the family about a line, and gives their answer when there is one. */
  const ask = async (lineId: string, decision?: string) => {
    await ok(call(PM, "post", `${budget}/approvals`, { lineIds: [lineId] }));
    const { asked: question } = await ok(call(SA, "get", `${lines}/${lineId}/costs`));
    const id: string = question.approvalId;
    if (decision) {
      const answer = { decision, comment: "As we said on the call" };
      await ok(call(family.subject, "post", `/approvals/${id}/decision`, answer));
    }
    return id;
  };
  const flowers = await line("Flowers", 100_000, 90_000, 95_000);
  const music = await line("Music", 50_000, null, 0);
  const tent = await line("Tent", 30_000, 20_000, 5_000);
  const answered = await ask(flowers, "approved");
  await ask(music, "approved");
  const waiting = await ask(tent);
  // They paid more for the flowers than was planned, and took three days to say so.
  await prisma.budgetLine.update({ where: { id: flowers }, data: { approvedAmount: "1200.00" } });
  const askedAt = new Date(Date.now() - 3 * 86_400_000);
  await prisma.approval.update({ where: { id: answered }, data: { requestedAt: askedAt } });
  await prisma.approval.update({ where: { id: waiting }, data: { answerBy: stored(-2) } });

  const milestones = `${WEDDINGS}/${soon}/payments/milestones`;
  const owed = async (name: string, minor: number, due: number, paid: number) => {
    const body = { name, amount: inr(minor), dueDate: dayIn(due) };
    const view = await ok(call(FA, "post", milestones, body));
    const { id } = view.milestones.find((row: { name: string }) => row.name === name);
    if (paid === 0) return;
    const received = { amount: inr(paid), paidOn: dayIn(0), reference: `${tag}-${name}` };
    await ok(call(FA, "post", `${milestones}/${id}/received`, received));
  };
  await owed("To hold your dates", 90_000, -9, 20_000);
  await owed("The second part", 5_000, -8, 5_000);
  await owed("The rest", 60_000, 30, 0);

  const hired = await delivery.hired(soon, family, "Raga Sound");
  const { id: contractId } = await delivery.contract(hired);
  await ok(delivery.sign(hired, contractId));
  const album = await delivery.brings(hired);
  await delivery.brings(hired, { title: "The film" });
  await prisma.vendorDeliverable.updateMany({
    where: { vendorAssignmentId: hired.optionId, id: { not: album.id } },
    data: { dueDate: stored(-1) },
  });
  await ok(delivery.move(hired, album.id, { to: "delivered" }));
  await ok(delivery.move(hired, album.id, { to: "accepted" }));
  const bill = await delivery.billed(hired, { cost: inr(1_000) });
  const paid = { amount: inr(400), paidOn: dayIn(0), reference: `${tag}-bill` };
  await ok(call(FA, "post", `${WEDDINGS}/${soon}/bills/${bill.id}/payments`, paid));
  await options.sent(soon, "Lotus Films");
  await prisma.weddingProject.update({ where: { id: over }, data: { status: "closed" } });

  return {
    ...{ delivery, suite, soon, far, over, own, hired, ok },
    get: (subject, report, query = "") => call(subject, "get", `${REPORTS}/${report}?${query}`),
  };
}

/** What a client asked of a hotel for a wedding or with none yet, sent a day ago and answered after five hours. */
export async function askedOfHotels({ suite, soon }: ReportsSuite): Promise<{
  readonly taken: string;
  readonly fresh: string;
}> {
  const { prisma, accountId, otherAccountId } = suite;
  const [client, staff] = [await suite.userId("local:client"), await suite.userId("local:ht")];
  const sentAt = new Date(Date.now() - 24 * 3_600_000);
  const after = (hours: number) => new Date(sentAt.getTime() + hours * 3_600_000);
  const taken = await suite.enquiry(accountId, "lake-pavilion-udaipur", "client_decision");
  const fresh = await suite.enquiry(otherAccountId, "rose-fort-jaipur");
  const { hotelId } = await prisma.hotelEnquiry.update({
    where: { id: taken },
    data: { projectId: soon, assignedUserId: staff, submittedAt: sentAt },
  });
  await prisma.hotelEnquiry.update({
    where: { id: fresh },
    data: { submittedAt: new Date(Date.now() - 40 * 86_400_000) },
  });
  const event = { enquiryId: taken, eventType: "client_update" as const };
  await prisma.hotelEnquiryEvent.createMany({
    data: [
      { ...event, userId: client, occurredAt: after(1) },
      { ...event, userId: staff, occurredAt: after(2), internalOnly: true },
      { ...event, userId: staff, occurredAt: after(5) },
    ],
  });
  const visit = { enquiryId: taken, hotelId };
  await prisma.siteVisit.createMany({
    data: [
      { ...visit, status: "completed", scheduledAt: after(3) },
      { ...visit, status: "confirmed", scheduledAt: stored(5) },
      { ...visit, status: "cancelled", scheduledAt: stored(4) },
    ],
  });
  const version = { ...visit, clientTotalAmount: "50000.00", internalTotalAmount: "42000.00" };
  await prisma.hotelProposal.createMany({
    data: [
      { ...version, versionNumber: 1, status: "superseded" },
      { ...version, versionNumber: 2, status: "accepted", clientTotalAmount: "48000.00" },
      { ...version, versionNumber: 3, status: "draft", clientTotalAmount: "1.00" },
    ],
  });
  const step = { enquiryId: taken, milestoneType: "contract_signed" as const };
  await prisma.bookingMilestone.createMany({
    data: [
      { ...step, status: "done", completedAt: new Date() },
      { ...step, status: "pending", dueAt: stored(-1) },
      { ...step, status: "cancelled" },
    ],
  });
  return { taken, fresh };
}
