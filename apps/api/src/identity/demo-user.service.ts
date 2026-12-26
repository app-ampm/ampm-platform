import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";
import { errors, type UserStatus } from "@ampm/core";

import { ERASED } from "../common/guest-record.js";
import { PrismaService } from "../db/prisma.service.js";
import { Prisma } from "../generated/prisma/client.js";

/** What CRM supplies to open a demo login for one of its leads. */
export interface DemoUserInput {
  readonly name: string;
  readonly phone: string;
  readonly actorId: string;
}

/** Who a demo login becomes when its lead converts (D-208). */
export interface DemoToClientInput {
  readonly name: string;
  readonly email: string;
  readonly actorId: string;
}

/** A demo login as Sales sees it on the lead. */
export interface DemoUserRow {
  readonly id: string;
  readonly phone: string | null;
  readonly status: UserStatus;
  readonly lastLoginAt: Date | null;
}

/**
 * The reserved `.invalid` domain (RFC 2606) never delivers, so a demo login's placeholder email can
 * never reach anyone. It exists because `users.email` is required and unique among live users: the
 * lead's real email stays free for the client login Convert creates later (D-205).
 */
const PLACEHOLDER_DOMAIN = "demo.ampm.invalid";

/**
 * Kernel identity service for demo logins (Flow 1, D-205). The kernel owns `users`, so CRM opens, reopens
 * and disables a lead's demo login here instead of writing the table itself (architecture §5, api.md).
 * A demo login is created active with its sign-in subject: the prospect proves the mobile with a code at
 * every sign-in (AUTH-06), so there is no invitation to activate. Every write runs in the caller's
 * transaction, so the login and its demo account commit together.
 */
@Injectable()
export class DemoUserService {
  constructor(private readonly prisma: PrismaService) {}

  /** Create an active demo login for `input.phone`; returns its id. */
  async open(input: DemoUserInput, tx: Prisma.TransactionClient): Promise<string> {
    const user = await tx.user.create({
      data: {
        userType: "demo",
        name: input.name,
        email: `demo-${randomUUID()}@${PLACEHOLDER_DOMAIN}`,
        phone: input.phone,
        status: "active",
        createdBy: input.actorId,
      },
      select: { id: true },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { identitySubject: `ampm:${user.id}` },
    });
    return user.id;
  }

  /** Make a disabled demo login active again, on a possibly new mobile. */
  async reopen(userId: string, input: DemoUserInput, tx: Prisma.TransactionClient): Promise<void> {
    await tx.user.update({
      where: { id: userId },
      data: { status: "active", phone: input.phone, name: input.name, updatedBy: input.actorId },
    });
  }

  /** Disable a demo login: sign-in refuses it from now on. The caller ends its sessions after commit. */
  async disable(userId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.user.update({
      where: { id: userId },
      data: { status: "disabled", updatedBy: actorId },
    });
  }

  /** Disable the demo login of a lead that is erased (D-395), and forget who had it and on which phones. */
  async erase(userId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    await tx.user.update({
      where: { id: userId, userType: "demo" },
      data: { name: ERASED, phone: null, status: "disabled", updatedBy: actorId },
    });
    await tx.userDevice.deleteMany({ where: { userId } });
    await tx.pushToken.deleteMany({ where: { userId } });
  }

  /**
   * Make a demo login the client login of its converted lead (D-208): the same person, the same mobile
   * and sign-in subject, now `client` with the contact's real email. It stays active, so there is no
   * invitation and the prospect's sessions carry on. A duplicate email is a 409, as a new client's is.
   */
  async becomeClient(
    userId: string,
    input: DemoToClientInput,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    try {
      await tx.user.update({
        where: { id: userId, userType: "demo" },
        data: {
          userType: "client",
          name: input.name,
          email: input.email,
          status: "active",
          updatedBy: input.actorId,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw errors.conflict("A user with that email already exists");
      }
      throw error;
    }
  }

  /** The live demo login with this id, or null. */
  async find(userId: string): Promise<DemoUserRow | null> {
    return this.prisma.user.findFirst({
      where: { id: userId, userType: "demo", deletedAt: null },
      select: { id: true, phone: true, status: true, lastLoginAt: true },
    });
  }

  /**
   * How many active client or demo logins other than `exceptUserId` use this mobile. Sign-in matches a
   * mobile to exactly one live login, so a second one would lock both out (D-147): granting refuses it.
   */
  countOthersWithPhone(phone: string, exceptUserId: string | null): Promise<number> {
    return this.prisma.user.count({
      where: {
        phone,
        userType: { in: ["client", "demo"] },
        status: "active",
        deletedAt: null,
        ...(exceptUserId ? { NOT: { id: exceptUserId } } : {}),
      },
    });
  }
}
