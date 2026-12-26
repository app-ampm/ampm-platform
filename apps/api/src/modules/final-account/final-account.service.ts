import { Injectable } from "@nestjs/common";
import {
  errors,
  type DocumentLinkView,
  type FinalAccount,
  type FinalAccountMoveRequest,
  type FinalAccountStatus,
} from "@ampm/core";

import { assertAsSeen } from "../../common/as-seen.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ClosingStatements } from "../wedding-payments/statement/closing-statements.service.js";
import { AccountFiguresReads } from "./account-figures.service.js";
import {
  assertComplete,
  assertMove,
  assertOver,
  NOT_THERE,
  standAs,
  type HeldAccount,
} from "./account-moves.js";
import { FINAL_ACCOUNT } from "./final-account-keys.js";
import { FinalAccountNotices } from "./final-account-notices.js";
import { FinalAccountRepository, type FinalAccountStand } from "./final-account.repository.js";
import {
  hasMoved,
  toFinalAccount,
  waitsFor,
  type AccountForClosing,
} from "./final-account.view.js";

type Tx = Prisma.TransactionClient;

/** The same, inside the change of it. */
interface Held extends HeldAccount {
  readonly tx: Tx;
}

/**
 * What a wedding came to in the end (TW-84, AC-15.4, D-426): prepared by one person, which keeps the figures as they are
 * then, and approved by another. Nothing of it is typed. One that says something else since counts as not approved, until it
 * is prepared again.
 */
@Injectable()
export class FinalAccounts {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly accounts: FinalAccountRepository,
    private readonly figures: AccountFiguresReads,
    private readonly statements: ClosingStatements,
    private readonly config: ConfigService,
    private readonly notices: FinalAccountNotices,
    private readonly audit: AuditService,
  ) {}

  /** A look by a Super Admin who is not in Finance is written down (permission-matrix §9). */
  async open(principal: Principal, access: Access, projectId: string): Promise<FinalAccount> {
    await this.records.require(principal, access, projectId);
    if (
      principal.type === "staff" &&
      !principal.roles.includes("FA") &&
      principal.roles.includes("SA")
    ) {
      const of = { entityType: FINAL_ACCOUNT, entityId: projectId, projectId };
      await this.audit.record({ action: "restricted_read", ...of, after: { screen: "closing" } });
    }
    return this.read(projectId);
  }

  async move(
    principal: Principal,
    access: Access,
    projectId: string,
    request: FinalAccountMoveRequest,
  ): Promise<FinalAccount> {
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const { row, to } = await this.prisma.$transaction(async (tx) => {
      const held = await this.hold(projectId, tx);
      const from = held.row?.status ?? "draft";
      assertAsSeen({ status: from, version: held.row?.version ?? 0 }, request);
      assertMove(principal, held, request.status);
      if (request.status === "reconciled") assertOver(held);
      // A bill on no line is no cost in the figures, so what is missing is asked at the yes as well.
      if (request.status !== "draft") assertComplete(held);
      if (request.status === "approved") await this.assertApprovable(held, actorId);
      await this.write(held, standAs(held, request, actorId), actorId);
      return { row: held.row, to: request.status };
    });
    const moved = { projectId, actorId, preparerId: row?.preparer?.id ?? null };
    if (to === "reconciled") await this.notices.prepared(moved);
    else if (to === "approved") await this.notices.approved(moved);
    else await this.notices.returned(moved, row?.status === "approved");
    return this.read(projectId);
  }

  /** What the family gets, for the team to look at before they do. */
  async statementLink(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<DocumentLinkView> {
    const wedding = await this.records.require(principal, access, projectId);
    if ((await this.standing(projectId)) === "draft") throw errors.conflict(NOT_THERE);
    return this.statements.link(wedding, staffId(principal));
  }

  async standing(projectId: string): Promise<FinalAccountStatus> {
    return (await this.accounts.find(projectId))?.status ?? "draft";
  }

  /** What closing the wedding asks of its money (D-427): what is unpaid or has no invoice, and what the account waits for. */
  async forClosing(projectId: string, tx?: Tx): Promise<AccountForClosing> {
    const [row, figures] = await Promise.all([
      this.accounts.find(projectId, tx),
      this.figures.of(projectId, tx),
    ]);
    return { ...figures, waitsFor: waitsFor(row, figures) };
  }

  private async read(projectId: string): Promise<FinalAccount> {
    const [row, figures, policy] = await Promise.all([
      this.accounts.find(projectId),
      this.figures.of(projectId),
      this.config.get("finance.final_account"),
    ]);
    return toFinalAccount(row, figures, policy);
  }

  private async hold(projectId: string, tx: Tx): Promise<Held> {
    const { status: wedding } = await this.records.hold(projectId, tx);
    const row = await this.accounts.find(projectId, tx);
    const figures = await this.figures.of(projectId, tx);
    return { projectId, wedding, row, figures, isMoved: hasMoved(row, figures), tx };
  }

  /** It still says the same, and somebody else says yes to it. */
  private async assertApprovable({ row, isMoved }: Held, actorId: string): Promise<void> {
    if (isMoved) {
      throw errors.conflict("An invoice or a cost has changed since. Prepare the account again.");
    }
    const { secondPerson } = await this.config.get("finance.final_account");
    if (secondPerson && row?.preparer?.id === actorId) {
      throw errors.conflict("You prepared this account, so somebody else approves it");
    }
  }

  private async write(
    { projectId, row, tx }: Held,
    stand: Partial<FinalAccountStand> & Pick<FinalAccountStand, "status">,
    actorId: string,
  ): Promise<void> {
    if (row) await this.accounts.update(row.id, stand, actorId, tx);
    const entityId = row?.id ?? (await this.accounts.create(projectId, stand, actorId, tx));
    await this.audit.record(
      {
        action: stand.status === "approved" ? "approve" : "update",
        ...{ entityType: FINAL_ACCOUNT, entityId, projectId },
        before: { status: row?.status ?? "draft" },
        after: asRecorded(stand),
      },
      tx,
    );
  }
}

/** What the audit log keeps of a move: the figures it was prepared with, or why it went back. */
function asRecorded(stand: Partial<FinalAccountStand>): object {
  const { status, returnReason, totalClientBilled, totalClientPaid } = stand;
  const { totalHotelCost, totalVendorCost, totalOtherCost } = stand;
  if (status === "draft") return { status, returnReason };
  if (status === "approved") return { status };
  const costs = { totalHotelCost, totalVendorCost, totalOtherCost };
  return { status, totalClientBilled, totalClientPaid, ...costs };
}
