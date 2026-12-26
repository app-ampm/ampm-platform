import { Inject, Injectable } from "@nestjs/common";
import { errors, indiaDay } from "@ampm/core";

import { newId } from "../../../db/new-id.js";
import { isoDay, storedDay } from "../../../db/stored-times.js";
import { ENV, type Env } from "../../../env.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { GuestAudit } from "../guest-audit.service.js";
import { GuestSettingsRepository } from "../guest-settings.repository.js";
import { guestLinkSecret, guestLinkUrl, hashGuestLink } from "./guest-link-secret.js";
import { linkState } from "./guest-link-state.js";
import {
  GuestLinksRepository,
  type GuestLinkRow,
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
   * passed, or a new one. A household never has two.
   *
   * @example
   * const links = await maker.openFor(projectId, householdIds, { weddingEnds, actorId, tx });
   */
  async openFor(
    projectId: string,
    householdIds: readonly string[],
    making: MakingLinks,
  ): Promise<ReadonlyMap<string, string>> {
    const { weddingEnds, actorId, tx } = making;
    const standing = await this.links.ofHouseholds(projectId, householdIds, tx);
    const today = indiaDay(new Date());
    const open = new Map<string, string>();
    for (const familyGroupId of householdIds) {
      const link = standing.get(familyGroupId);
      if (!link) {
        const target = { linkScope: "household", familyGroupId } as const;
        const made = await this.make({ projectId, target, lastDay: null }, making);
        open.set(familyGroupId, made.id);
        continue;
      }
      if (linkState(link, weddingEnds, today) === "expired") {
        await this.links.setLastDay(link.id, null, actorId, tx);
        const of = { entityType: "rsvp_token", entityId: link.id, projectId } as const;
        const after = { changedFields: ["lastDay"], lastDay: null };
        await this.audit.record({ action: "update", ...of, after }, tx);
      }
      open.set(familyGroupId, link.id);
    }
    return open;
  }

  /** The link that opens for a household now; null when it has none, or one that no longer does. */
  async openOf(projectId: string, householdId: string, weddingEnds: Date): Promise<string | null> {
    const link = (await this.links.ofHouseholds(projectId, [householdId])).get(householdId);
    return link && linkState(link, weddingEnds, indiaDay(new Date())) === "open" ? link.id : null;
  }

  /** The address of the link with this id. It opens the household's invitation, so it is kept nowhere. */
  addressOf(linkId: string): string {
    return guestLinkUrl(this.env.PUBLIC_SITE_URL, guestLinkSecret(linkId, this.keys.guestLinks));
  }
}
