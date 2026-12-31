import { Inject, Injectable } from "@nestjs/common";
import { errors, indiaDay } from "@ampm/core";

import { newId } from "../../../db/new-id.js";
import { isoDay, storedDay } from "../../../db/stored-times.js";
import { ENV, type Env } from "../../../env.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { GuestAudit } from "../guest-audit.service.js";
import { GuestSettingsRepository } from "../guest-settings.repository.js";
import {
  guestLinkSecret,
  guestLinkUrl,
  hashGuestLink,
  madeLinkSecret,
  type StoredLink,
} from "./guest-link-secret.js";
import { linkState } from "./guest-link-state.js";
import {
  GuestLinksRepository,
  type GuestLinkRow,
  type HouseholdLink,
  type LinkTarget,
} from "./guest-links.repository.js";

type Tx = Prisma.TransactionClient;

const NOBODY_TO_RING =
  "Write the phone guests can ring first, in “How guests are asked” on the guest list.";
const WEDDING_OVER = "This wedding’s last day is over";

/** Which link, for whom, and until when; null follows the wedding's last day. */
export interface LinkToMake {
  readonly projectId: string;
  readonly target: LinkTarget;
  readonly lastDay: string | null;
}

/** A wedding held still by the transaction, and in whose name its links are made: null for AMPM's own schedule. */
export interface MakingLinks {
  readonly weddingEnds: Date;
  readonly actorId: string | null;
  readonly tx: Tx;
}

/** A link as a message carries it. The address opens the household's invitation, so it is kept nowhere. */
export interface SendableLink {
  readonly id: string;
  readonly address: string;
}

/** Makes the links guests answer from, for the team's own page (`GuestLinks`) and for the messages they are sent in. */
@Injectable()
export class GuestLinkMaker {
  constructor(
    private readonly links: GuestLinksRepository,
    private readonly settings: GuestSettingsRepository,
    private readonly audit: GuestAudit,
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Refuses a link nobody could use: no number to ring, or a wedding that is over. */
  async assertUsable(projectId: string, weddingEnds: Date, tx: Tx): Promise<void> {
    const settings = await this.settings.find(projectId, tx);
    if (!settings?.rsvpPhone) throw errors.conflict(NOBODY_TO_RING);
    this.assertNotOver(weddingEnds);
  }

  assertNotOver(weddingEnds: Date): void {
    if (isoDay(weddingEnds) < indiaDay(new Date())) throw errors.conflict(WEDDING_OVER);
  }

  async make(
    { projectId, target, lastDay }: LinkToMake,
    { actorId, tx }: Pick<MakingLinks, "actorId" | "tx">,
  ): Promise<GuestLinkRow> {
    const id = newId();
    const tokenHash = hashGuestLink(guestLinkSecret(id, this.keys.guestLinks));
    const day = lastDay === null ? null : storedDay(lastDay);
    const row = await this.links.create(
      { id, projectId, target, tokenHash, lastDay: day },
      actorId,
      tx,
    );
    const of = { entityType: "rsvp_token", entityId: id, projectId } as const;
    await this.audit.record({ action: "create", ...of, after: { ...target, lastDay } }, tx);
    return row;
  }

  /**
   * A link that opens for each of these households, by the household: the one it has, opened again if its last day has
   * passed, or a new one. A household never has two: one whose address can't be told any more (D-480) is stopped, and the
   * new one goes out with this message.
   *
   * @example
   * const links = await maker.openFor(projectId, householdIds, { weddingEnds, actorId, tx });
   */
  async openFor(
    projectId: string,
    householdIds: readonly string[],
    making: MakingLinks,
  ): Promise<ReadonlyMap<string, SendableLink>> {
    const standing = await this.links.ofHouseholds(projectId, householdIds, making.tx);
    const open = new Map<string, SendableLink>();
    for (const familyGroupId of householdIds) {
      const link = standing.get(familyGroupId);
      const sendable = link ? this.sendable(link) : null;
      if (link && sendable) {
        await this.openAgain(projectId, link, making);
        open.set(familyGroupId, sendable);
        continue;
      }
      if (link) await this.stop(projectId, link.id, making);
      const target = { linkScope: "household", familyGroupId } as const;
      const made = this.sendable(await this.make({ projectId, target, lastDay: null }, making));
      if (made) open.set(familyGroupId, made);
    }
    return open;
  }

  /** The link that opens for a household now; null when it has none, or one that no longer does or can't be told. */
  async openOf(
    projectId: string,
    householdId: string,
    weddingEnds: Date,
  ): Promise<SendableLink | null> {
    const link = (await this.links.ofHouseholds(projectId, [householdId])).get(householdId);
    if (!link || linkState(link, weddingEnds, indiaDay(new Date())) !== "open") return null;
    return this.sendable(link);
  }

  private sendable(link: StoredLink): SendableLink | null {
    const secret = madeLinkSecret(link, this.keys.guestLinks);
    if (secret === null) return null;
    return { id: link.id, address: guestLinkUrl(this.env.PUBLIC_SITE_URL, secret) };
  }

  /** Lets a link whose own last day has passed open until the wedding's. */
  private async openAgain(
    projectId: string,
    link: HouseholdLink,
    { weddingEnds, actorId, tx }: MakingLinks,
  ): Promise<void> {
    if (linkState(link, weddingEnds, indiaDay(new Date())) !== "expired") return;
    await this.links.setLastDay(link.id, null, actorId, tx);
    const of = { entityType: "rsvp_token", entityId: link.id, projectId } as const;
    const after = { changedFields: ["lastDay"], lastDay: null };
    await this.audit.record({ action: "update", ...of, after }, tx);
  }

  private async stop(projectId: string, id: string, { actorId, tx }: MakingLinks): Promise<void> {
    await this.links.stop(id, actorId, tx);
    const of = { entityType: "rsvp_token", entityId: id, projectId } as const;
    await this.audit.record({ action: "update", ...of, after: { status: "stopped" } }, tx);
  }
}
