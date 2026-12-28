import { Injectable } from "@nestjs/common";
import type { ClientCodeRequest } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { type AddressHolder, AddressHolders } from "../../identity/address-holders.service.js";
import { type ProvedAddress, SelfOpenedDemos } from "../../identity/self-opened-demos.service.js";
import { CREDENTIALS, type CredentialRecord } from "./credentials.repository.js";

const ACTIVE = { status: "active", deletedAt: null } as const satisfies Prisma.UserWhereInput;

/** The one row there is; two count as none, so that a code goes to nobody rather than to the wrong account. */
function theOnly<T>(rows: readonly T[]): T | null {
  const [only] = rows;
  return rows.length === 1 && only ? only : null;
}

/** A login that signs in with a one-time code, and where its codes go. */
export interface CodeLogin {
  readonly user: CredentialRecord;
  readonly phone: string | null;
  readonly email: string | null;
  /** The one address they go to and prove, of a demo its prospect opened (`SelfOpenedDemos`); null for every other login. */
  readonly proves: ProvedAddress | null;
}

/** The address that was typed: the request schema lets exactly one through. */
const typedOf = ({ phone, email }: ClientCodeRequest): ProvedAddress | null => {
  if (phone !== undefined) return { phone };
  return email === undefined ? null : { email };
};

/**
 * The logins that sign in with a one-time code: the clients' and the demo prospects' (D-147, D-205), found by the mobile
 * or the email they type (D-442, `AddressHolders`). An address a client and a demo share is the client's.
 */
@Injectable()
export class ClientLoginsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly holders: AddressHolders,
    private readonly selfOpened: SelfOpenedDemos,
  ) {}

  /** The active login with exactly this mobile (E.164) or this email (lower-case), or null; never a deleted one. */
  async find(address: ClientCodeRequest): Promise<CodeLogin | null> {
    const typed = typedOf(address);
    if (!typed) return null;
    const holders = typed.phone
      ? await this.holders.byPhone(typed.phone)
      : await this.holders.byEmail(typed.email ?? "");
    const user = await this.only(holders);
    if (!user) return null;
    if (user.userType === "demo" && (await this.selfOpened.addressesOf(user.id))) {
      return { user, phone: typed.phone ?? null, email: typed.email ?? null, proves: typed };
    }
    return { user, ...(await this.addressesOf(user)), proves: null };
  }

  /** Where the codes of this login go: its mobile, and its email or its demo account's. */
  async addressesOf(
    user: Pick<CredentialRecord, "id" | "userType" | "phone" | "email">,
  ): Promise<{ phone: string | null; email: string | null }> {
    if (user.userType !== "demo") return { phone: user.phone, email: user.email };
    const contact = await this.prisma.accountContact.findFirst({
      where: { userId: user.id, relation: "self", deletedAt: null },
      select: { email: true },
    });
    return { phone: user.phone, email: contact?.email ?? null };
  }

  /** Whether a client login's account is suspended (Flow 12, D-215): its sign-in is refused. */
  async isSuspended(userId: string): Promise<boolean> {
    const contact = await this.prisma.accountContact.findFirst({
      where: { userId, deletedAt: null, account: { status: "suspended", deletedAt: null } },
      select: { id: true },
    });
    return contact !== null;
  }

  /**
   * How many OTHER active clients have this mobile. Activation refuses one that is in use: shared, it would match no one
   * at sign-in and lock both out (D-147 review). A demo with it is no obstacle, since the client comes first (D-442).
   */
  countOtherClients(phone: string, exceptUserId: string): Promise<number> {
    return this.prisma.user.count({
      where: { ...ACTIVE, phone, userType: "client", NOT: { id: exceptUserId } },
    });
  }

  /** Of the logins an address opens, the one it signs in to: the client's before a demo's, and only when it is alone. */
  private async only(holders: readonly AddressHolder[]): Promise<CredentialRecord | null> {
    const clients = holders.filter(({ userType }) => userType === "client");
    const holder = theOnly(clients.length > 0 ? clients : holders);
    if (!holder) return null;
    return this.prisma.user.findFirst({
      where: { id: holder.id, ...ACTIVE },
      select: CREDENTIALS,
    });
  }
}
