import { randomUUID } from "node:crypto";

import { ApprovalsRepository } from "../src/modules/approvals/approvals.repository.js";
import { ClientRequestsRepository } from "../src/modules/client-requests/client-requests.repository.js";
import { RequestQueueRepository } from "../src/modules/client-requests/request-queue.repository.js";
import { CommentsRepository } from "../src/modules/comments/comments.repository.js";
import { WeddingProjectsRepository } from "../src/modules/projects/wedding-projects.repository.js";
import { VendorQuotesRepository } from "../src/modules/vendor-proposals/quotes/vendor-quotes.repository.js";
import { VendorOptionsRepository } from "../src/modules/vendors/options/vendor-options.repository.js";
import { VendorsRepository } from "../src/modules/vendors/vendors.repository.js";
import { OwedRepository } from "../src/modules/wedding-payments/owed.repository.js";
import { day, GONE, newest, type ListCase, type ListGround } from "./list-cases.js";

/** What a family is asked, asks, and is told. */
function questions({ prisma, projectId, enquiryId, userId }: ListGround): ListCase[] {
  const approval = (place: number, status: "submitted" | "approved") =>
    prisma.approval.create({
      data: {
        projectId,
        recordType: "design_version",
        recordId: randomUUID(),
        versionNumber: 1,
        requestedByUserId: userId,
        requestedAt: newest(place),
        answerBy: day(place),
        status,
        decidedAt: status === "approved" ? newest(place) : null,
      },
    });
  const approvals = new ApprovalsRepository(prisma);
  let number = 0;
  const request = (
    status: "submitted" | "under_review" | "clarification_requested" | "withdrawn",
    statusSince: Date,
  ) =>
    prisma.clientRequest.create({
      data: {
        projectId,
        number: ++number,
        requestType: "question",
        title: "Rooms",
        description: "How many?",
        requestedByUserId: userId,
        assignedUserId: userId,
        status,
        statusSince,
      },
    });
  const requests = new ClientRequestsRepository(prisma);
  const queue = new RequestQueueRepository(prisma);
  const scope = { projectId, deletedAt: null };
  const undo = (id: string) => prisma.approval.update({ where: { id }, data: GONE });
  const drop = (id: string) => prisma.clientRequest.update({ where: { id }, data: GONE });
  const at = (statuses: readonly Parameters<typeof request>[0][], place: number) =>
    statuses[place] ?? "submitted";
  return [
    {
      name: "the approvals that wait",
      make: (place) => approval(place, "submitted"),
      read: (page) => approvals.list({}, { projectId, state: "waiting", ...page }),
      leave: undo,
    },
    {
      name: "the approvals that are given",
      make: (place) => approval(place, "approved"),
      read: (page) => approvals.list({}, { projectId, state: "decided", ...page }),
      leave: undo,
    },
    {
      name: "a family's open requests",
      make: (place) =>
        request(
          at(["clarification_requested", "under_review", "under_review", "submitted"], place),
          newest(place),
        ),
      read: (page) => requests.list(scope, { state: "open", projectId, ...page }),
      leave: drop,
    },
    {
      name: "a family's settled requests",
      make: (place) => request("withdrawn", newest(place)),
      read: (page) => requests.list(scope, { state: "settled", projectId, ...page }),
      leave: drop,
    },
    {
      name: "the requests to answer",
      make: (place) =>
        request(at(["submitted", "submitted", "submitted", "under_review"], place), day(place)),
      read: (page) => queue.list(scope, userId, { view: "to_answer", projectId, ...page }),
      leave: drop,
    },
    {
      name: "the requests that are settled",
      make: (place) => request("withdrawn", newest(place)),
      read: (page) => queue.list(scope, userId, { view: "settled", projectId, ...page }),
      leave: drop,
    },
    {
      name: "what is said about a record",
      byId: "oldest first",
      make: () =>
        prisma.comment.create({
          data: {
            entityType: "hotel_enquiry",
            entityId: enquiryId,
            authorUserId: userId,
            body: "Yes",
          },
        }),
      read: (page) =>
        new CommentsRepository(prisma).page(
          { entityType: "hotel_enquiry", entityId: enquiryId },
          page,
          false,
        ),
      leave: (id) => prisma.comment.update({ where: { id }, data: GONE }),
    },
  ];
}

/** The weddings, and who works on them. */
function weddings(ground: ListGround): ListCase[] {
  const { prisma, tag, userId, categoryId, vendorId } = ground;
  const system = { type: "system", name: "lists" } as const;
  const projects = new WeddingProjectsRepository(prisma);
  // Each has a client of its own, so that a list of one client's weddings holds the suite's alone.
  const another = async (of: string, at: Date, status: "planning" | "closed" = "planning") => {
    const name = `${tag} ${of}`;
    const found = await prisma.clientAccount.findFirst({ where: { name }, select: { id: true } });
    const account = found ?? (await prisma.clientAccount.create({ data: { name } }));
    return prisma.weddingProject.create({
      data: {
        code: randomUUID().slice(0, 30),
        accountId: account.id,
        name,
        projectLeadUserId: userId,
        dateFrom: at,
        dateTo: at,
        status,
      },
    });
  };
  const leave = (id: string) => prisma.weddingProject.update({ where: { id }, data: GONE });
  const offer = async (place: number) => {
    const { id: projectId } = await another("vendor", newest(place));
    return prisma.vendorAssignment.create({ data: { projectId, vendorId, categoryId } });
  };
  const everywhere = { where: { deletedAt: null } };
  return [
    {
      name: "the weddings to come",
      make: (place) => another("coming", day(place)),
      read: (page) => projects.list(system, "all", { search: `${tag} coming`, ...page }),
      leave,
    },
    {
      name: "the weddings that are over",
      make: (place) => another("over", newest(place), "closed"),
      read: (page) =>
        projects.list(system, "all", { search: `${tag} over`, view: "finished", ...page }),
      leave,
    },
    {
      name: "the vendors",
      make: (place) =>
        prisma.vendor.create({
          data: {
            name: `${tag} vendor ${place}`,
            baseCity: randomUUID(),
            primaryCategoryId: categoryId,
          },
        }),
      read: ({ limit, cursor }) =>
        new VendorsRepository(prisma).list({ search: `${tag} vendor` }, limit, cursor),
      leave: (id) => prisma.vendor.update({ where: { id }, data: GONE }),
    },
    {
      name: "the weddings of a vendor",
      make: offer,
      read: (page) => new VendorOptionsRepository(prisma).ofVendor(vendorId, everywhere, page),
      leave: (id) => prisma.vendorAssignment.update({ where: { id }, data: GONE }),
    },
    {
      name: "what a vendor asked",
      make: async (place) => {
        const { id, projectId } = await offer(9);
        return prisma.vendorQuote.create({
          data: {
            projectId,
            vendorAssignmentId: id,
            versionNumber: 1,
            amount: 1,
            receivedOn: newest(place),
            createdBy: userId,
          },
        });
      },
      read: (page) => new VendorQuotesRepository(prisma).ofVendor(vendorId, everywhere, page),
      leave: (id) => prisma.vendorQuote.update({ where: { id }, data: GONE }),
    },
  ];
}

/** What is owed over the weddings, on both sides. */
function owed({ prisma, projectId }: ListGround): ListCase[] {
  const repository = new OwedRepository(prisma);
  const scope = { projectId, deletedAt: null };
  const now = new Date();
  const milestone = (dueDate: Date | null, status: "pending" | "paid") =>
    prisma.paymentMilestone.create({
      data: { projectId, name: "Part", amount: 1, dueDate, status },
    });
  const bill = (dueDate: Date, status: "issued" | "paid") =>
    prisma.invoice.create({
      data: {
        projectId,
        direction: "received_from_vendor",
        vendorName: "Marigold",
        invoiceNumber: randomUUID().slice(0, 20),
        issueDate: dueDate,
        dueDate,
        totalAmount: 1,
        status,
      },
    });
  const leaveMilestone = (id: string) =>
    prisma.paymentMilestone.update({ where: { id }, data: GONE });
  const leaveBill = (id: string) => prisma.invoice.update({ where: { id }, data: GONE });
  return [
    {
      name: "what families owe later, some of it with no day",
      make: (place) => milestone(place < 2 ? day(place) : null, "pending"),
      read: (page) => repository.milestones(scope, { view: "later", ...page }, now),
      leave: leaveMilestone,
    },
    {
      name: "what families have paid",
      make: (place) => milestone(newest(place), "paid"),
      read: (page) => repository.milestones(scope, { view: "paid", ...page }, now),
      leave: leaveMilestone,
    },
    {
      name: "the bills to pay",
      make: (place) => bill(day(place), "issued"),
      read: (page) => repository.bills(scope, { view: "later", ...page }, now),
      leave: leaveBill,
    },
    {
      name: "the bills that are paid",
      make: (place) => bill(newest(place), "paid"),
      read: (page) => repository.bills(scope, { view: "paid", ...page }, now),
      leave: leaveBill,
    },
  ];
}

/** Every list of the weddings that Prisma reads in pages. */
export const weddingLists = (ground: ListGround): ListCase[] => [
  ...questions(ground),
  ...weddings(ground),
  ...owed(ground),
];
