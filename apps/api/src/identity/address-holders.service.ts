import { Injectable } from "@nestjs/common";

import { PrismaService } from "../db/prisma.service.js";
import type { Prisma } from "../generated/prisma/client.js";

/** An active login that a mobile or an email opens. */
export interface AddressHolder {
  readonly id: string;
  readonly userType: "client" | "demo";
}

/** A demo somebody opened: Sales, or its prospect. The sample one nobody did has no way in by a code (D-205). */
const OPENED_DEMO = {
  userType: "demo",
  createdBy: { not: null },
} as const satisfies Prisma.UserWhereInput;

/** A login's own columns, narrowed to the two types that sign in with a code. */
const toHolder =
  (userType: AddressHolder["userType"]) =>
  ({ id }: { readonly id: string }): AddressHolder => ({ id, userType });

/**
 * Which active client and demo logins a mobile or an email opens (D-147, D-442): what the sign-in looks up, and what has to
 * be free before a demo opens on an address. A demo prospect's own email stands on their demo account's contact and not on
 * the login, which keeps it free for the client login Convert makes. Clients come first.
 *
 * @example
 * const taken = await holders.byPhone("+919876543210", tx); // [] when nobody signs in with it
 */
@Injectable()
export class AddressHolders {
  constructor(private readonly prisma: PrismaService) {}

  /** The logins with exactly this mobile (E.164). */
  async byPhone(
    phone: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<AddressHolder[]> {
    const users = await db.user.findMany({
      where: {
        phone,
        OR: [{ userType: "client" }, OPENED_DEMO],
        status: "active",
        deletedAt: null,
      },
      select: { id: true, userType: true },
    });
    const of = (type: AddressHolder["userType"]) =>
      users.filter(({ userType }) => userType === type).map(toHolder(type));
    return [...of("client"), ...of("demo")];
  }

  /**
   * The logins with this email (lower-case). An exact `lower()` comparison for a client's, as for the staff's: Prisma's
   * case-insensitive `equals` would read `_` and `%` in the typed email as wildcards (D-142 security review).
   */
  async byEmail(
    email: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<AddressHolder[]> {
    const clients = await db.$queryRaw<{ id: string }[]>`
      SELECT id FROM users
      WHERE lower(email) = lower(${email}) AND user_type = 'client' AND status = 'active'
        AND deleted_at IS NULL`;
    const account = { isDemo: true, deletedAt: null, status: { not: "closed" } } as const;
    const demos = await db.user.findMany({
      where: {
        ...OPENED_DEMO,
        status: "active",
        deletedAt: null,
        accountContacts: { some: { relation: "self", email, deletedAt: null, account } },
      },
      select: { id: true },
    });
    return [...clients.map(toHolder("client")), ...demos.map(toHolder("demo"))];
  }

  /**
   * Has whoever else opens a login on one of these addresses wait for this transaction, so that two demos asked for at
   * once never both find an address free. In a fixed order, so that two of them can't wait for each other.
   */
  async lock(addresses: readonly (string | null)[], tx: Prisma.TransactionClient): Promise<void> {
    const keys = addresses.filter((address) => address !== null).sort();
    for (const address of keys) {
      const key = `ampm.sign_in_address.${address}`;
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;
    }
  }
}
