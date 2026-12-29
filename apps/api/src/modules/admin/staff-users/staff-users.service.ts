import { Injectable } from "@nestjs/common";
import {
  errors,
  type StaffUserCreateRequest,
  type StaffUserPage,
  type StaffUserQuery,
  type StaffUserStatusRequest,
  type StaffUserUpdateRequest,
  type StaffUserView,
  type UserStatus,
} from "@ampm/core";

import { AppLogger } from "../../../common/logger.service.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { AuthTokenService } from "../../../identity/auth-token.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { SessionService } from "../../../policy/session.service.js";
import { AccessChanges, isSuperAdminByKeys } from "../access-changes.js";
import { assertNotLastSuperAdmin } from "../last-super-admin.js";
import { NotificationService } from "../notification/notification.service.js";
import { StaffInviteSender } from "./staff-invite.sender.js";
import { StaffUsersRepository, type StaffUserRow } from "./staff-users.repository.js";

/**
 * The admin status moves this surface allows. There is no `user` state machine in the policy engine,
 * so the transitions are enforced here: an invited or active user can be disabled, a disabled user
 * re-activated. `invited → active` is activation (feature 5.2), not an admin set; `locked` is the
 * identity service's.
 */
const STATUS_MOVES: Record<UserStatus, readonly UserStatus[]> = {
  invited: ["disabled"],
  active: ["disabled"],
  disabled: ["active"],
  locked: [],
};

const emailTaken = () => errors.conflict("A user with that email already exists");

/** The details an edit may change, as the history keeps them. */
function profileOf({ name, email, phone, mfaEnabled }: StaffUserRow) {
  return { name, email, phone, mfaEnabled };
}

/** An edit's given fields alone: one left out keeps what the person has. */
function definedOf(request: StaffUserUpdateRequest): Partial<StaffUserRow> {
  return {
    ...(request.name !== undefined ? { name: request.name } : {}),
    ...(request.email !== undefined ? { email: request.email } : {}),
    ...(request.phone !== undefined ? { phone: request.phone } : {}),
    ...(request.mfaEnabled !== undefined ? { mfaEnabled: request.mfaEnabled } : {}),
  };
}

function toView(row: StaffUserRow, inviteFailed: boolean): StaffUserView {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    status: row.status,
    mfaEnabled: row.mfaEnabled,
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
    roles: [...row.roleKeys],
    roleNames: [...row.roleNames],
    createdAt: row.createdAt.toISOString(),
    inviteFailed,
  };
}

/**
 * Staff-user administration (Module A, feature 5.1). Create leaves the user `invited`; invite delivery
 * and activation are feature 5.2. Role assignment is the separate /admin/users surface (slice 6a).
 * Every mutation runs in one transaction with its before/after audit (PII masked), and a disable or
 * delete revokes the user's sessions so access ends at once.
 */
@Injectable()
export class StaffUsersService {
  constructor(
    private readonly repository: StaffUsersRepository,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly authTokens: AuthTokenService,
    private readonly notifications: NotificationService,
    private readonly invites: StaffInviteSender,
    private readonly access: AccessChanges,
    private readonly logger: AppLogger,
  ) {}

  async list(query: StaffUserQuery): Promise<StaffUserPage> {
    const { rows, nextCursor } = await this.repository.list(
      query.limit,
      query.cursor,
      query.status,
    );
    const failed = await this.invites.failedAmong(rows);
    return { items: rows.map((row) => toView(row, failed.has(row.id))), nextCursor };
  }

  async get(id: string): Promise<StaffUserView> {
    const row = await this.require(id);
    return toView(row, (await this.invites.failedAmong([row])).has(row.id));
  }

  async create(request: StaffUserCreateRequest, actorId: string): Promise<StaffUserView> {
    if (await this.repository.emailExists(request.email)) throw emailTaken();
    const { id, inviteToken } = await this.insertInvited(request, actorId);
    await this.invites.send({ id, name: request.name }, inviteToken, "staff.invite.notify_failed");
    return this.get(id);
  }

  /**
   * Re-issues an invite for a still-`invited` user and re-queues its delivery (feature 5.2, B2): the
   * recovery path when the first invite was never delivered or has expired. Issuing retires any live
   * invite, so only the newest link works. An already-activated or disabled user is refused.
   */
  async reinvite(id: string): Promise<StaffUserView> {
    const user = await this.require(id);
    if (user.status !== "invited") {
      throw errors.conflict("They have already set up their account, or it is turned off");
    }
    const inviteToken = await this.prisma.$transaction(async (tx) => {
      const token = await this.authTokens.issueStaffInvite(id, tx);
      await this.audit.record(
        { action: "update", entityType: "user", entityId: id, after: { reinvited: true } },
        tx,
      );
      return token;
    });
    await this.invites.send(user, inviteToken, "staff.reinvite.notify_failed");
    return this.get(id);
  }

  /** Creates the invited user and its invite in one transaction; a lost unique-email race maps to 409. */
  private async insertInvited(
    request: StaffUserCreateRequest,
    actorId: string,
  ): Promise<{ id: string; inviteToken: string }> {
    return this.freeEmailOrConflict(() =>
      this.prisma.$transaction(async (tx) => {
        const created = await this.repository.create(
          { name: request.name, email: request.email, phone: request.phone, createdBy: actorId },
          tx,
        );
        // Mint the invite in the same transaction so it commits with the user (feature 5.2). The raw
        // token is held server-only on the notification row's `data` until delivery, then cleared, and
        // never appears in a view (D-044); otherwise it is stored only as its hash.
        const inviteToken = await this.authTokens.issueStaffInvite(created.id, tx);
        await this.audit.record(
          {
            action: "create",
            entityType: "user",
            entityId: created.id,
            after: {
              name: request.name,
              email: request.email,
              phone: request.phone ?? null,
              status: "invited",
            },
          },
          tx,
        );
        return { id: created.id, inviteToken };
      }),
    );
  }

  /**
   * Corrects a person's details. Their email is what they sign in with (D-267): changing it retires every
   * link sent to the old address. An invited person gets a new invite at the new address; anyone who has
   * signed in is signed out everywhere and told at the new address. So a new email, and nothing else here,
   * asks for the authenticator code of whoever changes it (D-447).
   */
  async update(
    id: string,
    { code, ...request }: StaffUserUpdateRequest,
    actorId: string,
  ): Promise<StaffUserView> {
    const before = await this.require(id);
    const changesEmail = request.email !== undefined && request.email !== before.email;
    const spendCode = changesEmail ? await this.access.confirm(actorId, code) : null;
    if (request.email !== undefined && (await this.repository.emailExists(request.email, id))) {
      throw emailTaken();
    }
    await spendCode?.();
    const inviteToken = await this.freeEmailOrConflict(() =>
      this.prisma.$transaction(async (tx) => {
        await this.repository.update(id, request, actorId, tx);
        await this.audit.record(
          {
            action: "update",
            entityType: "user",
            entityId: id,
            before: profileOf(before),
            after: profileOf({ ...before, ...definedOf(request) }),
          },
          tx,
        );
        if (!changesEmail) return null;
        await this.authTokens.retireSignInTokens(id, tx);
        return before.status === "invited" ? this.authTokens.issueStaffInvite(id, tx) : null;
      }),
    );
    if (changesEmail) {
      await this.afterEmailChange(await this.require(id), inviteToken);
      if (isSuperAdminByKeys(before.roleKeys)) await this.access.superAdminSignInChanged(id);
    }
    return this.get(id);
  }

  /** Sends what a changed sign-in email needs: the invite again, or a sign-out and a word about it. */
  private async afterEmailChange(user: StaffUserRow, inviteToken: string | null): Promise<void> {
    if (inviteToken !== null) {
      return this.invites.send(user, inviteToken, "staff.email_change.notify_failed");
    }
    await this.revoke(user.id, "email_changed");
    if (user.status === "disabled") return;
    await this.queueEmailChanged(user).catch((error: unknown) =>
      this.logger.warn("staff.email_change.notify_failed", {
        userId: user.id,
        error: String(error),
      }),
    );
  }

  /** A lost race for an email (the unique index) reads as the clash it is, not as a failure. */
  private async freeEmailOrConflict<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw emailTaken();
      }
      throw error;
    }
  }

  /** Turning an account back on gives its roles back, so it asks for the actor's authenticator code (D-447). */
  async setStatus(
    id: string,
    { status, code }: StaffUserStatusRequest,
    actorId: string,
  ): Promise<StaffUserView> {
    const before = await this.require(id);
    const spendCode = status === "active" ? await this.access.confirm(actorId, code) : null;
    if (!STATUS_MOVES[before.status].includes(status)) {
      throw errors.conflict("This account has changed since you opened it. Open it again");
    }
    await spendCode?.();
    await (status === "active" ? this.turnBackOn(before, actorId) : this.turnOff(before, actorId));
    return this.get(id);
  }

  private async turnOff(before: StaffUserRow, actorId: string): Promise<void> {
    // B3: disabling the last active Super Admin would lock the SA-only surface out.
    if (isSuperAdminByKeys(before.roleKeys)) await assertNotLastSuperAdmin(this.prisma, before.id);
    await this.writeStatus(before, "disabled", actorId);
    await this.revoke(before.id, "account_disabled");
  }

  private async turnBackOn(before: StaffUserRow, actorId: string): Promise<void> {
    // B4: someone turned off before they ever set up has no password to come back to; as `active` they
    // could not sign in, and no invite could be claimed. Turning them on invites them again.
    if (await this.repository.isActivated(before.id)) {
      await this.writeStatus(before, "active", actorId);
    } else {
      await this.inviteBack(before, actorId);
    }
    if (isSuperAdminByKeys(before.roleKeys)) await this.access.superAdminAdded(before.id);
  }

  private async writeStatus(
    before: StaffUserRow,
    status: StaffUserStatusRequest["status"],
    actorId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.repository.setStatus(before.id, status, actorId, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "user",
          entityId: before.id,
          before: { status: before.status },
          after: { status },
          maskImages: false,
        },
        tx,
      );
    });
  }

  /** Back to `invited` with a new link, for an account turned off before its owner had set it up. */
  private async inviteBack(before: StaffUserRow, actorId: string): Promise<void> {
    const inviteToken = await this.prisma.$transaction(async (tx) => {
      await this.repository.setStatus(before.id, "invited", actorId, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "user",
          entityId: before.id,
          before: { status: before.status },
          after: { status: "invited", reinvited: true },
        },
        tx,
      );
      return this.authTokens.issueStaffInvite(before.id, tx);
    });
    await this.invites.send(before, inviteToken, "staff.reinvite.notify_failed");
  }

  async remove(id: string, actorId: string): Promise<void> {
    const before = await this.require(id);
    // B3: deleting the last active Super Admin would lock the SA-only surface out.
    if (isSuperAdminByKeys(before.roleKeys)) await assertNotLastSuperAdmin(this.prisma, id);
    await this.prisma.$transaction(async (tx) => {
      await this.repository.softDelete(id, actorId, tx);
      await this.audit.record(
        {
          action: "delete",
          entityType: "user",
          entityId: id,
          before: { name: before.name, email: before.email, status: before.status },
        },
        tx,
      );
    });
    await this.revoke(id, "account_deleted");
  }

  /** Queues the out-of-band invite delivery (feature 5.2; console stub in dev, email in sprint 5). */
  private async queueEmailChanged(user: StaffUserRow): Promise<void> {
    await this.notifications.queue({
      recipientType: "user",
      recipientId: user.id,
      channel: "email",
      eventType: "auth.email_changed",
      templateKey: "auth.email_changed",
      entityType: "user",
      entityId: user.id,
      variables: { name: user.name },
    });
  }

  private async require(id: string): Promise<StaffUserRow> {
    const user = await this.repository.findById(id);
    if (!user) throw errors.notFound("No such staff user");
    return user;
  }

  private async revoke(userId: string, reason: string): Promise<void> {
    await this.sessions.revokeAllForUser(userId, reason);
  }
}
