import { Injectable } from "@nestjs/common";
import { indiaDay, type GuestMessageReason } from "@ampm/core";

import { AppLogger } from "../../../common/logger.service.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { NotificationService } from "../../admin/notification/notification.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { GuestSettingsRepository, type StoredGuestSettings } from "../guest-settings.repository.js";
import { GuestLinkMaker, type SendableLink } from "../links/guest-link-maker.service.js";
import { GuestBatchesRepository, type BatchRow } from "./guest-batches.repository.js";
import { GuestHomesRepository, isUnanswered, type HomeRow } from "./guest-homes.repository.js";
import { GuestMessageClock } from "./guest-message-clock.js";
import type { Route } from "./guest-message-route.js";
import { GuestMessageRoutes } from "./guest-message-routes.service.js";
import { carriesLink, messageOf, wordsFor } from "./guest-message-words.js";
import { GuestRecipientsRepository } from "./guest-recipients.repository.js";

type Tx = Prisma.TransactionClient;

/** How many households one step takes: few enough that a wedding is held for a moment only. */
const STEP = 100;
/** How many of them are written down for the queue at the same time. */
const AT_ONCE = 10;

/** A message held by this run, and the household it goes to. */
interface Held {
  readonly id: string;
  readonly home: HomeRow;
}

/** One on its way to the mail server or the provider. */
interface Outgoing extends Held {
  readonly guestId: string;
  readonly channel: "email" | "whatsapp";
  readonly link: SendableLink | null;
}

/** All that the messages of one step share. */
interface Step {
  readonly batch: BatchRow;
  readonly wedding: string;
  readonly settings: StoredGuestSettings | null;
  readonly outgoing: readonly Outgoing[];
}

/** Hands a batch's messages over, a step at a time: to the mail server's queue, or to the team to send by hand (D-372). */
@Injectable()
export class GuestHandovers {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly batches: GuestBatchesRepository,
    private readonly recipients: GuestRecipientsRepository,
    private readonly homes: GuestHomesRepository,
    private readonly routes: GuestMessageRoutes,
    private readonly links: GuestLinkMaker,
    private readonly settings: GuestSettingsRepository,
    private readonly notifications: NotificationService,
    private readonly clock: GuestMessageClock,
    private readonly logger: AppLogger,
  ) {}

  /** The next step of a batch; answers how many messages it settled, and 0 when nothing is left. */
  async next(batchId: string): Promise<number> {
    const { settled, step } = await this.prisma.$transaction((tx) => this.hold(batchId, tx));
    for (let at = 0; step && at < step.outgoing.length; at += AT_ONCE) {
      const together = step.outgoing.slice(at, at + AT_ONCE);
      await Promise.all(together.map((message) => this.queue(message, step)));
    }
    return settled;
  }

  /**
   * Holds the next messages, decides what becomes of each as things stand now, and writes it down. What is to be
   * queued is `sending` before it is, so that a server that stops in between leaves a trace (`recoverLost`).
   */
  private async hold(batchId: string, tx: Tx): Promise<{ settled: number; step?: Step }> {
    const batch = await this.batches.byId(batchId, tx);
    if (!batch || batch.cancelledAt !== null) return { settled: 0 };
    const { projectId } = batch;
    const wedding = await this.records.lock(projectId, tx);
    const held = await this.recipients.claim(batchId, STEP, tx);
    if (held.length === 0) return { settled: 0 };
    const settled = held.length;
    const isOver = isoDay(wedding.dateTo) < indiaDay(this.clock.now());
    if (wedding.status === "closed" || isOver || batch.invitation.status === "closed") {
      await this.leave(held, "called_off", tx);
      return { settled };
    }
    if (batch.version.status !== "approved") {
      await this.leave(held, "words_changed", tx);
      return { settled };
    }
    const going = await this.stillFor(batch, held, tx);
    const outgoing = await this.handOver(batch, going, wedding.dateTo, tx);
    const settings = await this.settings.find(projectId, tx);
    return { settled, step: { batch, wedding: batch.project.name, settings, outgoing } };
  }

  /** Those of the households that are still to be written to; the others' messages are called off, with why. */
  private async stillFor(
    batch: BatchRow,
    held: readonly { readonly id: string; readonly householdId: string }[],
    tx: Tx,
  ): Promise<Held[]> {
    const ids = held.map(({ householdId }) => householdId);
    const rows = await this.homes.among(batch.projectId, { side: null, language: null, ids }, tx);
    const byId = new Map(rows.map((home) => [home.id, home]));
    const onList = held.flatMap(({ id, householdId }) => {
      const home = byId.get(householdId);
      return home ? [{ id, home }] : [];
    });
    await this.leave(
      held.filter(({ householdId }) => !byId.has(householdId)),
      "left_list",
      tx,
    );
    if (!batch.unansweredOnly) return onList;
    await this.leave(
      onList.filter(({ home }) => !isUnanswered(home)),
      "answered",
      tx,
    );
    return onList.filter(({ home }) => isUnanswered(home));
  }

  private async leave(
    messages: readonly { readonly id: string }[],
    reason: GuestMessageReason,
    tx: Tx,
  ) {
    if (messages.length === 0) return;
    const where = { id: { in: messages.map(({ id }) => id) } };
    await this.recipients.move(where, ["waiting"], { status: "cancelled", reason }, tx);
  }

  /** Writes down how each household is reached, with the link that goes to it; answers those the queue takes. */
  private async handOver(
    batch: BatchRow,
    going: readonly Held[],
    weddingEnds: Date,
    tx: Tx,
  ): Promise<Outgoing[]> {
    const { invitationType: type, channels: allowed } = batch.invitation;
    const homes = going.map(({ home }) => home);
    const routes = await this.routes.of(homes, { type, channel: batch.channel, allowed });
    const reached = going.flatMap((held, at) => {
      const route = routes[at];
      return route && route.way !== null ? [{ ...held, route }] : [];
    });
    const lost = going.filter((_, at) => routes[at]?.way === null).map(({ id }) => id);
    const nowhere = { status: "failed", reason: "no_address" } as const;
    if (lost.length > 0) await this.recipients.move({ id: { in: lost } }, ["waiting"], nowhere, tx);
    const links = carriesLink(type)
      ? await this.links.openFor(
          batch.projectId,
          reached.map(({ home }) => home.id),
          { weddingEnds, actorId: batch.askedBy, tx },
        )
      : null;
    const outgoing: Outgoing[] = [];
    for (const { id, home, route } of reached) {
      const link = links?.get(home.id) ?? null;
      await this.write(id, route, link?.id ?? null, tx);
      if (route.way !== "by_hand") {
        outgoing.push({ id, home, guestId: route.guestId, channel: route.way, link });
      }
    }
    return outgoing;
  }

  private async write(
    id: string,
    { way, guestId }: Exclude<Route, { readonly way: null }>,
    rsvpTokenId: string | null,
    tx: Tx,
  ): Promise<void> {
    const byHand = way === "by_hand";
    const step = {
      status: byHand ? "by_hand" : "sending",
      channel: byHand ? "whatsapp" : way,
      guestId,
      rsvpTokenId,
      handedAt: this.clock.now(),
    } as const;
    await this.recipients.move({ id }, ["waiting"], step, tx);
  }

  /** Gives one message to the queue. One it does not take is marked as failed there, and the others go on. */
  private async queue(
    { id, home, guestId, channel, link }: Outgoing,
    { batch, wedding, settings }: Step,
  ): Promise<void> {
    const { templateKey, variables } = messageOf({
      type: batch.invitation.invitationType,
      language: home.language,
      household: home.name,
      words: wordsFor(batch.version, home.side, batch.othersRead) ?? "",
      wedding,
      settings,
      link: link?.address ?? null,
    });
    try {
      await this.notifications.queue({
        recipientType: "guest",
        recipientId: guestId,
        channel,
        eventType: templateKey,
        templateKey,
        variables,
        entityType: "invitation_recipient",
        entityId: id,
      });
    } catch {
      this.logger.warn("guest_messages.not_queued", { messageId: id });
    }
  }
}
