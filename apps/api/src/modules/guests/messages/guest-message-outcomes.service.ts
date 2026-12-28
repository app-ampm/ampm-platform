import { Injectable, type OnModuleInit } from "@nestjs/common";
import { GUEST_MESSAGE_PREFIX, type GuestMessageReason } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import {
  NotificationFollowers,
  type MovedNotification,
  type NotificationMove,
  type SendFailure,
} from "../../admin/notification/notification-followers.js";
import type { GatedNotification } from "../../admin/notification/notification-send-gates.js";
import { NotificationService } from "../../admin/notification/notification.service.js";
import { GuestMessageRuns } from "./guest-message-runs.service.js";
import { GuestRecipientsRepository } from "./guest-recipients.repository.js";

type Tx = Prisma.TransactionClient;

const ENTITY = "invitation_recipient";

/** Why a message failed, as the team reads it. An address AMPM stopped writing to is one a message came back from. */
const WHY: Readonly<Record<Exclude<SendFailure, "dropped">, GuestMessageReason>> = {
  no_address: "no_address",
  suppressed: "bounced",
  bounced: "bounced",
  refused: "refused",
  gave_up: "gave_up",
};

/**
 * What becomes of a guest's message once it is queued (D-372): whether it may still go when its turn comes, and what
 * the mail server and the provider say of it afterwards, written on the household's row in the same transaction.
 */
@Injectable()
export class GuestMessageOutcomes implements OnModuleInit {
  constructor(
    private readonly notifications: NotificationService,
    private readonly followers: NotificationFollowers,
    private readonly recipients: GuestRecipientsRepository,
    private readonly runs: GuestMessageRuns,
  ) {}

  onModuleInit(): void {
    this.notifications.registerSendGate(GUEST_MESSAGE_PREFIX, (message) => this.admits(message));
    this.followers.register(GUEST_MESSAGE_PREFIX, (moved, move, tx) =>
      this.follow(moved, move, tx),
    );
  }

  /** A queue may be long: a message goes only while guests may be written to, and nobody called it off. */
  private async admits({ entityType, entityId }: GatedNotification): Promise<boolean> {
    // The one that somebody of the team sends to themselves to look at.
    if (entityType !== ENTITY || entityId === null) return true;
    if (!(await this.runs.isOpen())) return false;
    const message = await this.recipients.standing(entityId);
    return message?.status === "sending" && message.batch.cancelledAt === null;
  }

  private async follow(
    { entityType, entityId }: MovedNotification,
    move: NotificationMove,
    tx: Tx,
  ): Promise<void> {
    if (entityType !== ENTITY || entityId === null) return;
    const where = { id: entityId };
    if (move.to === "rerouted" && move.cameBackAt) {
      // It counted as sent: the email starts over, or its gate would take it for one that went already.
      const step = { status: "sending", handedAt: move.cameBackAt, sentAt: null } as const;
      await this.recipients.move(where, ["sent"], { ...step, channel: "email" }, tx);
    } else if (move.to === "rerouted") {
      await this.recipients.wentByEmail(entityId, tx);
    } else if (move.to === "sent") {
      const step = { status: "sent", sentAt: move.at } as const;
      await this.recipients.move(where, ["sending"], step, tx);
    } else if (move.to === "delivered") {
      const step = { status: "delivered", deliveredAt: move.at } as const;
      await this.recipients.move(where, ["sent"], step, tx);
    } else if (move.why === "dropped") {
      await this.putBack(entityId, tx);
    } else {
      const step = { status: "failed", reason: WHY[move.why] } as const;
      await this.recipients.move(where, ["sending", "sent", "delivered"], step, tx);
    }
  }

  /** One whose gate was shut waits for the next run, unless its batch was called off. */
  private async putBack(id: string, tx: Tx): Promise<void> {
    const message = await this.recipients.standing(id, tx);
    const step =
      message?.batch.cancelledAt == null
        ? ({ status: "waiting", handedAt: null } as const)
        : ({ status: "cancelled", reason: "called_off" } as const);
    await this.recipients.move({ id }, ["sending"], step, tx);
  }
}
