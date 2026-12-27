import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../../generated/prisma/client.js";
import type { NotificationRow } from "./notification.repository.js";

/*
 * What becomes of a message, for a module that keeps its own record of whom it wrote to (D-372: a wedding's guests).
 * The follower is told in the transaction that moves the message's row, so the two records cannot part.
 */

/**
 * Why a message did not go. `dropped`: its gate said no when its turn came. `suppressed`: AMPM no longer writes to the
 * address, after a bounce or a complaint (D-213). `refused`: the provider's final no. `gave_up`: every attempt failed.
 * `bounced`: it went, and came back.
 */
export type SendFailure =
  "dropped" | "no_address" | "suppressed" | "refused" | "gave_up" | "bounced";

/**
 * One step of a message. `rerouted`: this one failed, and the same message is on its way by email (D-244); with
 * `cameBackAt`, the provider had taken it first and reported only then that it could not be delivered (D-439).
 */
export type NotificationMove =
  | { readonly to: "sent"; readonly at: Date }
  | { readonly to: "delivered"; readonly at: Date }
  | { readonly to: "failed"; readonly why: SendFailure }
  | { readonly to: "rerouted"; readonly cameBackAt?: Date };

/** The message that moved: never its address or its words. */
export type MovedNotification = Pick<NotificationRow, "templateKey" | "entityType" | "entityId">;

export type NotificationFollower = (
  moved: MovedNotification,
  move: NotificationMove,
  tx: Prisma.TransactionClient,
) => Promise<void>;

/**
 * The followers, by template-key prefix: one for each, as with the send gates (`SendGates`).
 *
 * @example
 * followers.register("guest_message.", (moved, move, tx) => recipients.follow(moved, move, tx));
 */
@Injectable()
export class NotificationFollowers {
  private readonly followers = new Map<string, NotificationFollower>();

  register(prefix: string, follower: NotificationFollower): void {
    if (prefix === "" || this.followers.has(prefix)) {
      throw new Error(`A follower of "${prefix}" is already registered, or the prefix is empty`);
    }
    this.followers.set(prefix, follower);
  }

  /** Whoever follows messages of this template; undefined when nobody does. */
  of(templateKey: string): NotificationFollower | undefined {
    for (const [prefix, follower] of this.followers) {
      if (templateKey.startsWith(prefix)) return follower;
    }
    return undefined;
  }
}
