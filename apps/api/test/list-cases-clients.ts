import { AccountsRepository } from "../src/modules/crm/accounts/accounts.repository.js";
import { LeadsRepository } from "../src/modules/crm/leads/leads.repository.js";
import { ReconciliationRepository } from "../src/modules/crm/reconciliation/reconciliation.repository.js";
import { ServiceAgreementsRepository } from "../src/modules/crm/service-agreements/service-agreements.repository.js";
import { PaymentsRepository } from "../src/modules/crm/subscriptions/payments.repository.js";
import { SubscriptionReportRepository } from "../src/modules/crm/subscriptions/subscription-report.repository.js";
import { SubscriptionsRepository } from "../src/modules/crm/subscriptions/subscriptions.repository.js";
import { GONE, newest, type ListCase, type ListGround } from "./list-cases.js";

/** Who asks for AMPM, and who is a client. */
function people({ prisma, tag, accountId }: ListGround): ListCase[] {
  return [
    {
      name: "the leads",
      make: async (place) => {
        const source = await prisma.leadSource.findFirstOrThrow({ select: { id: true } });
        const name = `${tag} lead ${place}`;
        return prisma.lead.create({
          data: { sourceId: source.id, name, createdAt: newest(place) },
        });
      },
      read: ({ limit, cursor }) =>
        new LeadsRepository(prisma).list({ q: `${tag} lead`, status: "new" }, limit, cursor),
      leave: (id) => prisma.lead.update({ where: { id }, data: { status: "contacted" } }),
    },
    {
      name: "the clients",
      make: (place) =>
        prisma.clientAccount.create({
          data: { name: `${tag} client ${place}`, createdAt: newest(place) },
        }),
      read: ({ limit, cursor }) =>
        new AccountsRepository(prisma).list({ q: `${tag} client` }, limit, cursor),
      leave: (id) => prisma.clientAccount.update({ where: { id }, data: GONE }),
    },
    {
      name: "a client's service agreements",
      make: async (place) => {
        const type = await prisma.serviceType.findFirstOrThrow({ select: { id: true } });
        return prisma.serviceAgreement.create({
          data: {
            accountId,
            serviceTypeId: type.id,
            scopeText: "Everything",
            feeAmount: 1,
            feeStructure: "fixed",
            status: "sent",
            createdAt: newest(place),
          },
        });
      },
      read: (page) => new ServiceAgreementsRepository(prisma).listForAccount(accountId, page),
      leave: (id) =>
        prisma.serviceAgreement.update({ where: { id }, data: { status: "cancelled" } }),
    },
  ];
}

/** What the clients pay for their plan. */
function money({ prisma, accountId }: ListGround): ListCase[] {
  const subscription = async (place: number) => {
    const plan = await prisma.plan.findFirstOrThrow({ select: { id: true } });
    return prisma.subscription.create({
      data: { accountId, planId: plan.id, status: "expired", createdAt: newest(place) },
    });
  };
  const leave = (id: string) => prisma.subscription.update({ where: { id }, data: GONE });
  return [
    {
      name: "a client's plans",
      make: subscription,
      read: ({ limit, cursor }) =>
        new SubscriptionsRepository(prisma).list({ accountId }, limit, cursor),
      leave,
    },
    {
      // Its rows are the only ones of that year, and the newest come first.
      name: "the report of the plans",
      make: subscription,
      read: ({ limit, cursor }) =>
        new SubscriptionReportRepository(prisma).list("expired", limit, cursor),
      leave,
    },
    {
      name: "the payments",
      make: (place) =>
        prisma.payment.create({
          data: {
            accountId,
            direction: "inbound",
            counterpartyType: "client",
            purpose: "subscription",
            amount: 1,
            method: "upi",
            status: "pending",
            createdAt: newest(place),
          },
        }),
      read: ({ limit, cursor }) =>
        new PaymentsRepository(prisma).list({ accountId }, limit, cursor),
      leave: (id) => prisma.payment.update({ where: { id }, data: { status: "cancelled" } }),
    },
    {
      // The oldest first: nothing else was found before 1970.
      name: "what doesn't agree with the bank",
      make: (place) =>
        prisma.reconciliationItem.create({
          data: { kind: "differs", detectedAt: new Date(Date.UTC(1960, 0, 1 + place)) },
        }),
      read: (page) => new ReconciliationRepository(prisma).listItems({ status: "open", ...page }),
      leave: (id) =>
        prisma.reconciliationItem.update({ where: { id }, data: { status: "cleared" } }),
    },
  ];
}

/** Every list of leads, clients and their plans that Prisma reads in pages. */
export const clientLists = (ground: ListGround): ListCase[] => [
  ...people(ground),
  ...money(ground),
];
