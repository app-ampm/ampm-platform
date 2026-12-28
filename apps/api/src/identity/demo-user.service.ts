import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";
import { errors, type UserStatus } from "@ampm/core";

import { ERASED } from "../common/guest-record.js";
import { PrismaService } from "../db/prisma.service.js";
import { Prisma } from "../generated/prisma/client.js";

/** What CRM supplies to open a demo login for one of its leads. */
export interface DemoUserInput {
  readonly name: string;
  /** Null for a demo that opens with an email alone, which is kept on its account's contact (D-442). */
  readonly phone: string | null;
  /** Who at AMPM opens it; null when the prospect opens it themselves on the website (D-442). */
  readonly actorId: string | null;
}

/** Who a demo login becomes when its lead converts (D-208). */
export interface DemoToClientInput {
  readonly name: string;
  readonly email: string;
  /** The mobile they sign in with from now on; null for none. */
  readonly phone: string | null;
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
 * and disables a lead's demo login here instead of writing the table itself (architecture §5, api.md). Sign-in matches
 * an address to exactly one login (D-147), so the caller first makes sure it is free (`AddressHolders`).
 * A demo login is created active with its sign-in subject: the prospect types a code at every sign-in (AUTH-06),
 * so there is no invitation to activate. Every write runs in the caller's
 * transaction, so the login and its demo account commit together.
 */
@Injectable()
export class DemoUserService {
  constructor(private readonly prisma: PrismaService) {}

  /** Create an active demo login; returns its id. */
  async open(input: DemoUserInput, tx: Prisma.TransactionClient): Promise<string> {
    const user = await tx.user.create({
      data: {
        userType: "demo",
        name: input.name,
        email: `demo-${randomUUID()}@${PLACEHOLDER_DOMAIN}`,
        phone: input.phone,
        status: "active",
      },
      select: { id: true },
    });
    await tx.user.update({
      where: { id: user.id },
      data: { identitySubject: `ampm:${user.id}`, createdBy: input.actorId ?? user.id },
    });
    return user.id;
  }

  /** Make a disabled demo login active again, on a possibly new mobile. */
  async reopen(userId: string, input: DemoUserInput, tx: Prisma.TransactionClient): Promise<void> {
    const updatedBy = input.actorId ?? userId;
    await tx.user.update({
      where: { id: userId },
      data: { status: "active", phone: input.phone, name: input.name, updatedBy },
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
   * Make a demo login the client login of its converted lead (D-208): the same person and
   * sign-in subject, now `client` with the contact's real email and mobile. It stays active, so there is no
   * invitation. A duplicate email is a 409, as a new client's is.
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
          phone: input.phone,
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
}
