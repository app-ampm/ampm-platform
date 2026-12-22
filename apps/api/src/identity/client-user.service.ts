import { Injectable } from "@nestjs/common";
import { errors, type SignInState, type UserStatus } from "@ampm/core";

import { PrismaService } from "../db/prisma.service.js";
import { Prisma } from "../generated/prisma/client.js";
import { AuditService } from "../policy/audit.service.js";

/** What a module supplies to provision a client login for one of its records. */
export interface ProvisionInvitedClientInput {
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly createdBy: string;
}

/**
 * Kernel identity service for provisioning client logins. The kernel owns the `users` table, so business
 * modules (CRM conversion, feature 8.2) call this rather than writing `users` directly — the downward
 * module boundary holds (architecture §5, api.md). The user is created `invited`/`client` and activates
 * later from its invitation by a mobile code (D-147), or through `/auth/activate` in a dev build (feature
 * 5.2, D-162); there is no self-registration (security.md).
 */
@Injectable()
export class ClientUserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Create an `invited` client user. Runs in the caller's transaction so the user, its invite token and
   * the owning record commit together. A duplicate email is a 409 — reusing one client across accounts
   * (A-5) is a later increment.
   */
  async provisionInvitedClient(
    input: ProvisionInvitedClientInput,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ userId: string }> {
    try {
      const user = await client.user.create({
        data: {
          userType: "client",
          name: input.name,
          email: input.email,
          status: "invited",
          createdBy: input.createdBy,
          ...(input.phone ? { phone: input.phone } : {}),
        },
        select: { id: true },
      });
      return { userId: user.id };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw errors.conflict("A user with that email already exists");
      }
      throw error;
    }
  }

  /** A client login's status (`invited` until it activates), or null for no such live login. */
  async statusOf(
    userId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<UserStatus | null> {
    const user = await client.user.findFirst({
      where: { id: userId, userType: "client", deletedAt: null },
      select: { status: true },
    });
    return user?.status ?? null;
  }

  /** A live client login: who it is reached at, and whether it has been opened. */
  find(
    userId: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ email: string; phone: string | null; status: UserStatus } | null> {
    return client.user.findFirst({
      where: { id: userId, userType: "client", deletedAt: null },
      select: { email: true, phone: true, status: true },
    });
  }

  /** Which of these logins have been opened and which are still an invitation; one that ended is left out. */
  async signInStates(
    userIds: readonly (string | null)[],
  ): Promise<ReadonlyMap<string, Exclude<SignInState, "none">>> {
    const ids = userIds.filter((id) => id !== null);
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true, status: true },
    });
    return new Map(
      users.map(({ id, status }) => [id, status === "invited" ? "invited" : "active"]),
    );
  }

  /** Whether anyone, staff or client, has this email already: one email is one sign-in. */
  async emailTaken(email: string): Promise<boolean> {
    const where = { email: { equals: email, mode: "insensitive" }, deletedAt: null } as const;
    return (await this.prisma.user.count({ where })) > 0;
  }

  /**
   * Whether another client signs in, or is invited to, with this mobile. A shared number matches no one
   * at sign-in and activation refuses it (D-147), so an invitation to it could never be used.
   *
   * @example
   * if (await this.clientUsers.mobileTaken(phone)) faults.push({ path: "phone", message });
   */
  async mobileTaken(phone: string, exceptUserId?: string): Promise<boolean> {
    const count = await this.prisma.user.count({
      where: {
        phone,
        userType: { in: ["client", "demo"] },
        status: { in: ["active", "invited"] },
        deletedAt: null,
        ...(exceptUserId ? { NOT: { id: exceptUserId } } : {}),
      },
    });
    return count > 0;
  }

  /** The mobile an invited client will sign in with. */
  async setMobile(
    userId: string,
    phone: string,
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<void> {
    await client.user.update({ where: { id: userId }, data: { phone, updatedBy: actorId } });
  }

  /**
   * A client who has just signed in for the first time accepts the weddings they were invited to: from
   * the next request on they reach them. Without it an activated representative is on no wedding, since
   * only an active membership counts. Each is audited (permission-matrix §9).
   */
  async acceptWeddings(userId: string, client: Prisma.TransactionClient): Promise<void> {
    const invited = await client.projectMember.findMany({
      where: { userId, status: "invited", deletedAt: null },
      select: { id: true, projectId: true },
    });
    for (const { id, projectId } of invited) {
      await client.projectMember.update({
        where: { id },
        data: { status: "active", acceptedAt: new Date() },
      });
      await this.audit.record(
        {
          action: "update",
          entityType: "project_member",
          entityId: id,
          projectId,
          before: { status: "invited" },
          after: { status: "active" },
        },
        client,
      );
    }
  }

  /**
   * Ends a client's sign-in. The row stays, as every record of what they did names it; the email and the
   * sign-in subject are free again, so the same person can be invited anew. The caller retires their
   * invitations and, once this commits, their sessions.
   */
  async end(userId: string, actorId: string, client: Prisma.TransactionClient): Promise<void> {
    await client.user.update({
      where: { id: userId, userType: "client" },
      data: {
        status: "disabled",
        identitySubject: null,
        deletedAt: new Date(),
        updatedBy: actorId,
      },
    });
    await this.audit.record(
      { action: "delete", entityType: "user", entityId: userId, after: { status: "disabled" } },
      client,
    );
  }
}
