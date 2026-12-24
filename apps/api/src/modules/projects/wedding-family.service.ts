import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_WEDDING_REPRESENTATIVES,
  type ClientSide,
  type WeddingFamily,
  type WeddingFamilyInviteResponse,
  type WeddingFamilyOptionList,
  type WeddingInvitation,
  type WeddingRepresentativeAddRequest,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { PrincipalService } from "../../policy/principal.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { SessionService } from "../../policy/session.service.js";
import {
  ClientSignIns,
  type OpenedSignIn,
  type SignInPlan,
} from "../crm/accounts/client-sign-ins.service.js";
import { WeddingAccountsRepository } from "./wedding-accounts.repository.js";
import { toRepresentative } from "./wedding-family.view.js";
import { WeddingFamilyRepository, type RepresentativeRow } from "./wedding-family.repository.js";
import { WeddingNotices } from "./wedding-notices.js";
import { WeddingProjectsRepository, type WeddingRow } from "./wedding-projects.repository.js";
import { WeddingTeamRepository } from "./wedding-team.repository.js";

const sideTaken = (side: ClientSide) =>
  errors.conflict(`The ${side}’s side has someone already. Remove them first.`);

/**
 * The two who sign in for a wedding's family (TW-33, Q5, D-309): one for each side, with equal rights.
 * Each is one of the client's own people, so what the client may open is theirs too. One who signs in
 * already has the wedding at once; anyone else is invited and has it when they first sign in. Taking one
 * off ends what they see of it on their next request, and their sign-in too unless it is the client's own.
 */
@Injectable()
export class WeddingFamilyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weddings: WeddingProjectsRepository,
    private readonly accounts: WeddingAccountsRepository,
    private readonly family: WeddingFamilyRepository,
    private readonly team: WeddingTeamRepository,
    private readonly signIns: ClientSignIns,
    private readonly principals: PrincipalService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
    private readonly notices: WeddingNotices,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingFamily> {
    return this.view(await this.require(principal, access, projectId));
  }

  /** The client's people who do not represent this wedding yet. */
  async options(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingFamilyOptionList> {
    const { accountId } = await this.require(principal, access, projectId);
    const [people, rows] = await Promise.all([
      this.signIns.people(accountId),
      this.family.list(projectId),
    ]);
    const on = new Set(rows.map(({ userId }) => userId));
    return {
      items: people
        .filter(({ userId }) => userId === null || !on.has(userId))
        .map(({ contactId, name, relation, email, phone, signIn }) => ({
          contactId,
          name,
          relation,
          email,
          phone,
          signIn,
        })),
    };
  }

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    { clientSide, ...who }: WeddingRepresentativeAddRequest,
  ): Promise<WeddingFamilyInviteResponse> {
    const wedding = await this.requireOpen(principal, access, projectId);
    const rows = await this.family.list(projectId);
    if (rows.some((row) => row.clientSide === clientSide)) throw sideTaken(clientSide);
    if (rows.length >= MAX_WEDDING_REPRESENTATIVES) {
      throw errors.conflict("Two people represent this family already. Remove one first.");
    }
    const plan = await this.signIns.plan(wedding.accountId, who);
    if (plan.kind !== "make" && rows.some(({ userId }) => userId === plan.userId)) {
      throw errors.conflict("They represent this family already");
    }
    const opened = await this.write(wedding, plan, clientSide, staffId(principal));
    const invitation = await this.tell(projectId, opened);
    return { ...(await this.view(wedding)), invitation };
  }

  /** A new invitation for one who has not opened theirs; the earlier one stops working. */
  async inviteAgain(
    principal: Principal,
    access: Access,
    projectId: string,
    userId: string,
  ): Promise<WeddingFamilyInviteResponse> {
    const wedding = await this.requireOpen(principal, access, projectId);
    const row = await this.requireRepresentative(projectId, userId);
    const plan = await this.signIns.planAgain(userId, row.user.name);
    if (plan.kind === "ready") throw errors.conflict(`${row.user.name} signs in already`);
    const actorId = staffId(principal);
    const opened = await this.prisma.$transaction(async (tx) => {
      await this.family.invitedAgain(row.id, actorId, tx);
      await this.record("update", projectId, row.id, { after: { invitedAgain: true } }, tx);
      return this.signIns.open(wedding.accountId, plan, actorId, tx);
    });
    const invitation = await this.tell(projectId, opened);
    return { ...(await this.view(wedding)), invitation };
  }

  async remove(
    principal: Principal,
    access: Access,
    projectId: string,
    userId: string,
  ): Promise<WeddingFamily> {
    const wedding = await this.require(principal, access, projectId);
    const row = await this.requireRepresentative(projectId, userId);
    const keepsSignIn = await this.keepsSignIn(wedding, [userId]);
    const endsSignIn = !keepsSignIn.has(userId);
    const actorId = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      if (!(await this.team.leave(row.id, actorId, tx))) throw errors.notFound();
      const before = { userId, projectRole: "client_representative", clientSide: row.clientSide };
      await this.record("delete", projectId, row.id, { before, after: { endsSignIn } }, tx);
      if (endsSignIn) await this.signIns.end(userId, actorId, tx);
    });
    this.principals.invalidateEntitlements(userId);
    if (endsSignIn) await this.sessions.revokeAllForUser(userId, "membership_removed");
    return this.view(wedding);
  }

  /** The sign-in and the place on the wedding, or neither. */
  private write(
    { id: projectId, accountId }: WeddingRow,
    plan: SignInPlan,
    clientSide: ClientSide,
    actorId: string,
  ): Promise<OpenedSignIn> {
    return this.prisma.$transaction(async (tx) => {
      const opened = await this.signIns.open(accountId, plan, actorId, tx);
      const { userId, invitation } = opened;
      const status = invitation ? "invited" : "active";
      const place = { userId, clientSide, status } as const;
      const membershipId = await this.family
        .join({ projectId, ...place, actorId }, tx)
        .catch((error: unknown) => {
          // Someone else took the side since it was read: the table lets one hold it.
          const isTaken = error instanceof Prisma.PrismaClientKnownRequestError;
          throw isTaken && error.code === "P2002" ? sideTaken(clientSide) : error;
        });
      const after = { ...place, projectRole: "client_representative" };
      await this.record("create", projectId, membershipId, { after }, tx);
      return opened;
    });
  }

  /** After commit: the invitation goes out, or one who signs in already hears that the wedding is open. */
  private async tell(projectId: string, opened: OpenedSignIn): Promise<WeddingInvitation> {
    if (opened.invitation) return (await this.signIns.send(opened)) ? "sent" : "not_sent";
    this.principals.invalidateEntitlements(opened.userId);
    await this.notices.joinedFamily(projectId, opened.userId);
    return "not_needed";
  }

  private async view(wedding: WeddingRow): Promise<WeddingFamily> {
    const [rows, people] = await Promise.all([
      this.family.list(wedding.id),
      this.signIns.people(wedding.accountId),
    ]);
    const keeps = await this.keepsSignIn(
      wedding,
      rows.map(({ userId }) => userId),
    );
    const relations = new Map(people.map(({ userId, relation }) => [userId, relation]));
    return {
      items: rows.map((row) =>
        toRepresentative(row, {
          relation: relations.get(row.userId) ?? null,
          keepsSignIn: keeps.has(row.userId),
        }),
      ),
    };
  }

  /** Whose sign-in outlasts this wedding: the client's main contact's, and one on another wedding too. */
  private async keepsSignIn(
    { id, accountId }: WeddingRow,
    userIds: readonly string[],
  ): Promise<ReadonlySet<string>> {
    const [people, onAnother] = await Promise.all([
      this.signIns.people(accountId),
      this.family.onAnother(id, userIds),
    ]);
    const main = people.find(({ isMain }) => isMain)?.userId;
    return new Set(userIds.filter((userId) => userId === main || onAnother.has(userId)));
  }

  private record(
    action: "create" | "update" | "delete",
    projectId: string,
    entityId: string,
    change: { before?: Record<string, unknown>; after?: Record<string, unknown> },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    return this.audit.record(
      { action, entityType: "project_member", entityId, projectId, ...change },
      tx,
    );
  }

  private async requireRepresentative(
    projectId: string,
    userId: string,
  ): Promise<RepresentativeRow> {
    const row = (await this.family.list(projectId)).find((member) => member.userId === userId);
    if (!row) throw errors.notFound();
    return row;
  }

  private async require(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingRow> {
    const wedding = await this.weddings.find(principal, access.scope, projectId);
    if (!wedding) throw errors.notFound();
    return wedding;
  }

  /** One that still takes people: not closed, and its client neither paused nor closed. */
  private async requireOpen(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingRow> {
    const wedding = await this.require(principal, access, projectId);
    if (wedding.status === "closed") throw errors.conflict("This wedding is closed");
    const status = await this.accounts.statusOf(wedding.accountId);
    if (status === "suspended") throw errors.conflict("This client’s account is paused");
    if (status !== "prospect" && status !== "active") {
      throw errors.conflict("This client’s account is closed");
    }
    return wedding;
  }
}
