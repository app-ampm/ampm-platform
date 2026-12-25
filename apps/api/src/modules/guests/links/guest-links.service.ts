import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  uuidv7,
  type GuestLink,
  type GuestLinkCreateRequest,
  type GuestLinkPage,
  type GuestLinksQuery,
  type GuestLinkUpdateRequest,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { isoDay, storedDay } from "../../../db/stored-times.js";
import { ENV, type Env } from "../../../env.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { GuestSettingsRepository } from "../guest-settings.repository.js";
import { HouseholdsRepository } from "../households.repository.js";
import { guestLinkSecret, hashGuestLink } from "./guest-link-secret.js";
import { linkState, linksStanding } from "./guest-link-state.js";
import { toGuestLink } from "./guest-link.view.js";
import {
  GuestLinksRepository,
  type GuestLinkRow,
  type LinkTarget,
} from "./guest-links.repository.js";

type Tx = Prisma.TransactionClient;

const NOBODY_TO_RING =
  "Write the RSVP team’s phone number in the guest settings first. Guests ring it when they need help.";
const HAS_ONE = "There is a link for them already. Replace it if it should no longer open.";
const IS_STOPPED = "This link was stopped. Make a new one.";
const WEDDING_OVER = "This wedding’s last day is over";

/** A link by its wedding: one named under another wedding is not there. */
export interface GuestLinkRef {
  readonly projectId: string;
  readonly linkId: string;
}

const targetOf = (request: GuestLinkCreateRequest): LinkTarget => {
  if (request.scope === "household")
    return { linkScope: "household", familyGroupId: request.householdId };
  if (request.scope === "side") return { linkScope: "side", side: request.side };
  return { linkScope: "wedding" };
};

/** Whom an existing link is for. */
const targetOfRow = ({ linkScope, side, household }: GuestLinkRow): LinkTarget => {
  if (household) return { linkScope: "household", familyGroupId: household.id };
  if (linkScope === "side" && (side === "bride" || side === "groom")) return { linkScope, side };
  return { linkScope: "wedding" };
};

/**
 * The links guests answer from, as the team hands them out (TW-54, AC-10.5, D-364). There is one at a time for each
 * household, each side and the whole wedding. A link that is stopped refuses the next request made with it, in a
 * page that is open too, since every request asks again where its link stands.
 */
@Injectable()
export class GuestLinks {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly links: GuestLinksRepository,
    private readonly households: HouseholdsRepository,
    private readonly settings: GuestSettingsRepository,
    private readonly audit: GuestAudit,
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
    { kind, householdId, state, ...paging }: GuestLinksQuery,
  ): Promise<GuestLinkPage> {
    const { dateTo } = await this.records.require(principal, access, projectId);
    const which: Prisma.RsvpTokenWhereInput = {
      ...(kind === "shared" && { linkScope: { not: "household" } }),
      ...(kind === "household" && { linkScope: "household" }),
      ...(householdId !== undefined && { familyGroupId: householdId }),
    };
    const standing = state ? linksStanding(state, dateTo, indiaDay(new Date())) : {};
    const page = await this.links.list(projectId, { AND: [which, standing] }, paging);
    return { items: page.rows.map((row) => this.view(row, dateTo)), nextCursor: page.nextCursor };
  }

  /** A new link, once there is a number a guest can ring. */
  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    request: GuestLinkCreateRequest,
  ): Promise<GuestLink> {
    await this.records.requireOpen(principal, access, projectId);
    const target = targetOf(request);
    return this.prisma.$transaction(async (tx) => {
      const { dateTo } = await this.records.hold(projectId, tx);
      await this.assertCanSend(projectId, dateTo, request.lastDay, tx);
      if (target.linkScope === "household") {
        const household = await this.households.edited(projectId, target.familyGroupId, tx);
        if (!household) throw errors.notFound();
      }
      if (await this.links.standing(projectId, target, tx)) throw errors.conflict(HAS_ONE);
      return this.issue(projectId, target, request.lastDay, { principal, dateTo, tx });
    });
  }

  /** Another last day, for a link that has passed its own too: it opens again. */
  async update(
    principal: Principal,
    access: Access,
    { projectId, linkId }: GuestLinkRef,
    { lastDay }: GuestLinkUpdateRequest,
  ): Promise<GuestLink> {
    await this.records.requireOpen(principal, access, projectId);
    return this.prisma.$transaction(async (tx) => {
      const { dateTo } = await this.records.hold(projectId, tx);
      const link = await this.require(projectId, linkId, tx);
      if (link.revokedAt !== null) throw errors.conflict(IS_STOPPED);
      if ((link.lastDay && isoDay(link.lastDay)) === lastDay) return this.view(link, dateTo);
      await this.assertCanSend(projectId, dateTo, lastDay, tx);
      const day = lastDay === null ? null : storedDay(lastDay);
      const changed = await this.links.setLastDay(linkId, day, staffId(principal), tx);
      const after = { changedFields: ["lastDay"], lastDay };
      const of = { entityType: "rsvp_token", entityId: linkId, projectId } as const;
      await this.audit.record({ action: "update", ...of, after }, tx);
      return this.view(changed, dateTo);
    });
  }

  /** Stops a link at once; one that is stopped already stays so. */
  async stop(
    principal: Principal,
    access: Access,
    { projectId, linkId }: GuestLinkRef,
  ): Promise<GuestLink> {
    const { dateTo } = await this.records.require(principal, access, projectId);
    return this.prisma.$transaction(async (tx) => {
      await this.records.lock(projectId, tx);
      const link = await this.require(projectId, linkId, tx);
      const stopped = await this.stopped(link, projectId, principal, tx);
      return this.view(stopped, dateTo);
    });
  }

  /** Stops a link and puts another in its place, which opens as long as it did. */
  async replace(
    principal: Principal,
    access: Access,
    { projectId, linkId }: GuestLinkRef,
  ): Promise<GuestLink> {
    await this.records.requireOpen(principal, access, projectId);
    return this.prisma.$transaction(async (tx) => {
      const { dateTo } = await this.records.hold(projectId, tx);
      const link = await this.require(projectId, linkId, tx);
      const isPast = linkState({ ...link, revokedAt: null }, dateTo, indiaDay(new Date()));
      const lastDay = isPast === "expired" || !link.lastDay ? null : isoDay(link.lastDay);
      await this.assertCanSend(projectId, dateTo, lastDay, tx);
      await this.stopped(link, projectId, principal, tx);
      const target = targetOfRow(link);
      if (target.linkScope === "household") {
        const household = await this.households.edited(projectId, target.familyGroupId, tx);
        if (!household) throw errors.notFound();
      }
      if (await this.links.standing(projectId, target, tx)) throw errors.conflict(HAS_ONE);
      return this.issue(projectId, target, lastDay, { principal, dateTo, tx });
    });
  }

  private async require(projectId: string, id: string, tx: Tx): Promise<GuestLinkRow> {
    const link = await this.links.find(projectId, id, tx);
    if (!link) throw errors.notFound();
    return link;
  }

  /** Refuses a link nobody could use: no number to ring, a wedding that is over, or a last day out of its reach. */
  private async assertCanSend(
    projectId: string,
    weddingEnds: Date,
    lastDay: string | null,
    tx: Tx,
  ): Promise<void> {
    const settings = await this.settings.find(projectId, tx);
    if (!settings?.rsvpPhone) throw errors.conflict(NOBODY_TO_RING);
    const today = indiaDay(new Date());
    const ends = isoDay(weddingEnds);
    if (ends < today) throw errors.conflict(WEDDING_OVER);
    if (lastDay === null || (lastDay >= today && lastDay <= ends)) return;
    const message =
      lastDay < today ? "Choose today or a later day" : "Choose a day no later than the wedding";
    throw errors.validation([{ path: "lastDay", message }]);
  }

  private async issue(
    projectId: string,
    target: LinkTarget,
    lastDay: string | null,
    { principal, dateTo, tx }: { principal: Principal; dateTo: Date; tx: Tx },
  ): Promise<GuestLink> {
    const id = uuidv7();
    const tokenHash = hashGuestLink(guestLinkSecret(id, this.keys.guestLinks));
    const day = lastDay === null ? null : storedDay(lastDay);
    const link = { id, projectId, target, tokenHash, lastDay: day };
    const row = await this.links.create(link, staffId(principal), tx);
    const of = { entityType: "rsvp_token", entityId: id, projectId } as const;
    await this.audit.record({ action: "create", ...of, after: { ...target, lastDay } }, tx);
    return this.view(row, dateTo);
  }

  private async stopped(link: GuestLinkRow, projectId: string, principal: Principal, tx: Tx) {
    if (link.revokedAt !== null) return link;
    const row = await this.links.stop(link.id, staffId(principal), tx);
    const of = { entityType: "rsvp_token", entityId: link.id, projectId } as const;
    await this.audit.record({ action: "update", ...of, after: { status: "stopped" } }, tx);
    return row;
  }

  private view(row: GuestLinkRow, weddingEnds: Date): GuestLink {
    const sent = { key: this.keys.guestLinks, siteUrl: this.env.PUBLIC_SITE_URL };
    return toGuestLink(row, weddingEnds, indiaDay(new Date()), sent);
  }
}
