import type { PrismaService } from "./prisma.service.js";

/*
 * Account resolution for the modules that act on a client's own account: the hotel shortlist, the
 * consultancy enquiries, the service agreements and the subscription portal. They read CRM tables
 * (account_contacts, client_accounts) from other modules — the recorded cross-module shortcut of D-063 —
 * so the queries live here once and cannot drift between them. Each repository keeps its own method and
 * delegates. PrincipalRepository resolves entitlements with its own lookup (no ordering); moving account
 * resolution onto the principal is still the intended end state.
 */

type AccountTables = Pick<PrismaService, "accountContact" | "clientAccount">;

/** The caller's own account, from their earliest live contact row; never from the request (security.md). */
export async function findAccountIdForUser(
  prisma: AccountTables,
  userId: string,
): Promise<string | null> {
  const contact = await prisma.accountContact.findFirst({
    where: { userId, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { accountId: true },
  });
  return contact ? contact.accountId : null;
}

/** The client users (portal logins) on an account, for an entitlement-cache bust or a status notice. */
export async function findAccountClientUserIds(
  prisma: AccountTables,
  accountId: string,
): Promise<string[]> {
  const contacts = await prisma.accountContact.findMany({
    where: { accountId, userId: { not: null }, deletedAt: null },
    select: { userId: true },
  });
  return contacts.flatMap((contact) => (contact.userId ? [contact.userId] : []));
}

/** An account's client login, by id and name, for a notice addressed to it. */
export interface AccountLogin {
  readonly id: string;
  readonly name: string;
}

/**
 * The active portal logins of an account, oldest first: those a notice about the account goes to
 * (its suspension, D-215; AMPM's chat reply while they are away, D-222).
 */
export function findAccountActiveLogins(
  prisma: Pick<PrismaService, "user">,
  accountId: string,
): Promise<AccountLogin[]> {
  return prisma.user.findMany({
    where: {
      status: "active",
      userType: "client",
      deletedAt: null,
      accountContacts: { some: { accountId, deletedAt: null } },
    },
    select: { id: true, name: true },
    orderBy: { createdAt: "asc" },
  });
}

/** Whether a live (non-soft-deleted) client account exists, so a bad `account_id` is refused at the edge. */
export async function clientAccountExists(
  prisma: AccountTables,
  accountId: string,
): Promise<boolean> {
  const row = await prisma.clientAccount.findFirst({
    where: { id: accountId, deletedAt: null },
    select: { id: true },
  });
  return row !== null;
}

/**
 * Sales for an account (Flow 12, D-203): the owner of the lead it converted from while they are an
 * active Sales user; otherwise, or for an account that never was a lead, every active Sales user.
 * The subscription notices and the account's suspension (D-215) both tell them.
 */
export async function findAccountSalesUserIds(
  prisma: Pick<PrismaService, "clientAccount" | "user">,
  accountId: string,
): Promise<string[]> {
  const account = await prisma.clientAccount.findUnique({
    where: { id: accountId },
    select: { lead: { select: { ownerUserId: true } } },
  });
  const ownerId = account?.lead?.ownerUserId ?? null;
  if (ownerId) {
    const owner = await activeSalesUsers(prisma, ownerId);
    if (owner.length > 0) return owner;
  }
  return activeSalesUsers(prisma, null);
}

async function activeSalesUsers(
  prisma: Pick<PrismaService, "user">,
  onlyId: string | null,
): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: {
      ...(onlyId ? { id: onlyId } : {}),
      userType: "staff",
      status: "active",
      deletedAt: null,
      roles: { some: { role: { roleKey: "sales", deletedAt: null } } },
    },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  return users.map((user) => user.id);
}

/**
 * Whether the client has confirmed their wedding details (the "Your wedding" step, Q2, D-218): the
 * portal sells a plan only after it.
 */
export async function weddingDetailsConfirmed(
  prisma: AccountTables,
  accountId: string,
): Promise<boolean> {
  const account = await prisma.clientAccount.findFirst({
    where: { id: accountId, deletedAt: null },
    select: { weddingDetailsAt: true },
  });
  return account?.weddingDetailsAt != null;
}
