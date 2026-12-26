import { Injectable } from "@nestjs/common";
import {
  errors,
  formatDay,
  indiaDay,
  MAX_LOST_ITEMS,
  type LostItemAddRequest,
  type LostItemMoveRequest,
  type LostItemOwnerSent,
  type LostItemStatus,
  type LostItemUpdateRequest,
  type WeddingLostProperty,
} from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import { assertAsSeen } from "../../common/as-seen.js";
import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay, storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { LostPropertyBoard } from "./lost-property-board.service.js";
import { LOST_ITEM } from "./lost-property-keys.js";
import {
  LostPropertyRepository,
  type LostItemAt,
  type LostItemRow,
  type LostItemStand,
} from "./lost-property.repository.js";

type Tx = Prisma.TransactionClient;
type Owner = Pick<LostItemStand, "ownerId" | "ownerName">;

const NOBODY = { ownerId: null, ownerName: null } as const satisfies Owner;
const NOT_ON_LIST = "They are no longer on the guest list";
const TOO_MANY = `A wedding holds ${MAX_LOST_ITEMS} of these at most`;

/**
 * What was found at a wedding (TW-45, D-425): it is written down, found to be somebody's, and given back or sent
 * elsewhere. Whoever has the right to change one does all of it, and §7 says which way.
 */
@Injectable()
export class LostProperty {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly items: LostPropertyRepository,
    private readonly board: LostPropertyBoard,
    private readonly audit: AuditService,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    { foundOn, ...item }: LostItemAddRequest,
  ): Promise<WeddingLostProperty> {
    await this.records.requireOpen(principal, access, projectId);
    assertPast(foundOn);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if ((await this.items.count(projectId, tx)) >= MAX_LOST_ITEMS)
        throw errors.conflict(TOO_MANY);
      await this.assertFunction(projectId, item.functionId, tx);
      const data = { ...item, foundOn: storedDay(foundOn) };
      const itemId = await this.items.add(projectId, data, staffId(principal), tx);
      await this.record("create", { projectId, itemId }, { after: { ...item, foundOn } }, tx);
    });
    return this.board.read(projectId);
  }

  async change(
    principal: Principal,
    access: Access,
    at: LostItemAt,
    { version, ...sent }: LostItemUpdateRequest,
  ): Promise<WeddingLostProperty> {
    if (sent.foundOn !== undefined) assertPast(sent.foundOn);
    await this.onOne(principal, access, at, async (row, tx) => {
      assertAsSeen(row, { version });
      const changed = changesOf(asSent(row), sent);
      if (!isChanged(changed)) return;
      if (changed.after.functionId !== undefined) {
        await this.assertFunction(at.projectId, changed.after.functionId, tx);
      }
      const { foundOn, ...words } = changed.after;
      const patch = { ...words, ...(foundOn !== undefined && { foundOn: storedDay(foundOn) }) };
      await this.items.update(at.itemId, patch, staffId(principal), tx);
      await this.record("update", at, changed, tx);
    });
    return this.board.read(at.projectId);
  }

  async move(
    principal: Principal,
    access: Access,
    at: LostItemAt,
    request: LostItemMoveRequest,
  ): Promise<WeddingLostProperty> {
    await this.onOne(principal, access, at, async (row, tx) => {
      assertAsSeen(row, request);
      assertMove(principal, at.projectId, row.status, request.status);
      const owner = await this.ownerFor(at.projectId, row, request, tx);
      const after = standAs(request, owner);
      await this.items.update(at.itemId, after, staffId(principal), tx);
      await this.record("update", at, { before: asRecorded(row), after: asRecorded(after) }, tx);
    });
    return this.board.read(at.projectId);
  }

  private async onOne(
    principal: Principal,
    access: Access,
    at: LostItemAt,
    change: (row: LostItemRow, tx: Tx) => Promise<void>,
  ): Promise<void> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(at.projectId, tx);
      const row = await this.items.find(at, tx);
      if (!row) throw errors.notFound();
      await change(row, tx);
    });
  }

  /** Whose it then is: whoever was sent, else whoever was known. */
  private async ownerFor(
    projectId: string,
    row: LostItemRow,
    { status, owner }: LostItemMoveRequest,
    tx: Tx,
  ): Promise<Owner> {
    if (status !== "claimed" && status !== "returned") return NOBODY;
    if (owner) return this.toOwner(projectId, owner, tx);
    if (row.ownerId !== null || row.ownerName !== null) return row;
    const message = status === "claimed" ? "Say whose it is" : "Say who took it";
    throw errors.validation([{ path: "owner", message }]);
  }

  private async toOwner(projectId: string, sent: LostItemOwnerSent, tx: Tx): Promise<Owner> {
    if ("name" in sent) return { ownerId: null, ownerName: sent.name };
    if (await this.items.isOnGuestList(projectId, sent.guestId, tx)) {
      return { ownerId: sent.guestId, ownerName: null };
    }
    throw errors.validation([{ path: "owner", message: NOT_ON_LIST }]);
  }

  private async assertFunction(projectId: string, id: string | null, tx: Tx): Promise<void> {
    if (id !== null) await this.functions.requireOne(projectId, id, tx);
  }

  private async record(
    action: "create" | "update",
    { projectId, itemId }: LostItemAt,
    images: { readonly before?: object; readonly after: object },
    tx: Tx,
  ): Promise<void> {
    await this.audit.record(
      { action, entityType: LOST_ITEM, entityId: itemId, projectId, ...images },
      tx,
    );
  }
}

const asSent = ({ what, place, functionId, foundOn, keptAt }: LostItemRow) => ({
  ...{ what, place, functionId, keptAt },
  foundOn: isoDay(foundOn),
});

/** Ids and words of ours for the audit log; that there is a name, never the name of somebody on no list. */
const asRecorded = ({ status, ownerId, ownerName, outcome }: LostItemStand) => ({
  status,
  ownerId,
  hasOwnerName: ownerName !== null,
  outcome,
});

/** Refuses (422) a day that is still to come. */
function assertPast(foundOn: string): void {
  const today = indiaDay(new Date());
  if (foundOn <= today) return;
  const message = `Choose ${formatDay(today)} or a day before it`;
  throw errors.validation([{ path: "foundOn", message }]);
}

/** Refuses a move §7 has not (409), or not for them (403). Whose a claimed one is may be put right at any time. */
function assertMove(
  principal: Principal,
  projectId: string,
  from: LostItemStatus,
  to: LostItemStatus,
): void {
  if (from === to && to === "claimed") return;
  if (canTransition(toPolicyPrincipal(principal), LOST_ITEM, from, to, { projectId })) return;
  throw hasTransition(LOST_ITEM, from, to)
    ? errors.forbidden()
    : errors.conflict("Take back what was said of it first");
}

/** Where it stands after a move, with all that goes with it and nothing of what went before. */
function standAs({ status, outcome }: LostItemMoveRequest, owner: Owner): LostItemStand {
  const isSettled = status === "returned" || status === "disposed";
  return {
    status,
    ownerId: owner.ownerId,
    ownerName: owner.ownerName,
    outcome: status === "disposed" ? (outcome ?? null) : null,
    settledAt: isSettled ? new Date() : null,
  };
}
