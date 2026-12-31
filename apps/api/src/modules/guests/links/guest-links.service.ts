import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  type GuestLink,
  type GuestLinkCreateRequest,
  type GuestLinkPage,
  type GuestLinksQuery,
  type GuestLinkUpdateRequest,
} from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { isoDay, storedDay } from "../../../db/stored-times.js";
import { ENV, type Env } from "../../../env.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestAudit } from "../guest-audit.service.js";
import { LINKS } from "../guest-reach.js";
import { HouseholdsRepository } from "../households.repository.js";
import { GuestLinkMaker } from "./guest-link-maker.service.js";
import { linkState, linksStanding } from "./guest-link-state.js";
import { toGuestLink } from "./guest-link.view.js";
import {
  GuestLinksRepository,
  type GuestLinkRow,
  type LinkTarget,
} from "./guest-links.repository.js";

type Tx = Prisma.TransactionClient;

const HAS_ONE = "There is a link for them already. Replace it if it should no longer open.";
const IS_STOPPED = "This link was stopped. Make a new one.";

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
    private readonly maker: GuestLinkMaker,
    private readonly audit: GuestAudit,
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** The links; their addresses only for whoever may also change a link, since an address opens a home's page. */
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
    const mayHand = can(toPolicyPrincipal(principal), `${LINKS}.update`, { projectId });
    const items = page.rows.map((row) => ({
      ...this.view(row, dateTo),
      ...(mayHand ? {} : { url: null }),
    }));
    return { items, nextCursor: page.nextCursor };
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
      const link = { projectId, target, lastDay: request.lastDay };
      return this.view(await this.maker.make(link, { actorId: staffId(principal), tx }), dateTo);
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
      const next = { projectId, target, lastDay };
      return this.view(await this.maker.make(next, { actorId: staffId(principal), tx }), dateTo);
    });
  }

  private async require(projectId: string, id: string, tx: Tx): Promise<GuestLinkRow> {
    const link = await this.links.find(projectId, id, tx);
    if (!link) throw errors.notFound();
    return link;
  }

  /** Refuses a link nobody could use (`GuestLinkMaker.assertUsable`), or a last day out of the wedding's reach. */
  private async assertCanSend(
    projectId: string,
    weddingEnds: Date,
    lastDay: string | null,
    tx: Tx,
  ): Promise<void> {
    await this.maker.assertUsable(projectId, weddingEnds, tx);
    const today = indiaDay(new Date());
    const ends = isoDay(weddingEnds);
    if (lastDay === null || (lastDay >= today && lastDay <= ends)) return;
    const message =
      lastDay < today ? "Choose today or a later day" : "Choose a day no later than the wedding";
    throw errors.validation([{ path: "lastDay", message }]);
  }

  private async stopped(link: GuestLinkRow, projectId: string, principal: Principal, tx: Tx) {
    if (link.revokedAt !== null) return link;
    const row = await this.links.stop(link.id, staffId(principal), tx);
    const of = { entityType: "rsvp_token", entityId: link.id, projectId } as const;
    await this.audit.record({ action: "update", ...of, after: { status: "stopped" } }, tx);
    return row;
  }

  private view(row: GuestLinkRow, weddingEnds: Date): GuestLink {
    const sent = { keys: this.keys.guestLinks, siteUrl: this.env.PUBLIC_SITE_URL };
    return toGuestLink(row, weddingEnds, indiaDay(new Date()), sent);
  }
}
