import type { NotificationChannel } from "../schemas/notification";

/** Who a topic is offered to: the client portal (clients and demo prospects), the team, or both. */
export type NotificationAudience = "client" | "staff";

/**
 * A group of notices a person turns on or off together, per channel (CP-39's "per event type"; the
 * staff Settings list). Each lists the event types it covers (`notifications.event_type`, the key the
 * per-user preference is stored under) and the channels a person may choose for it.
 */
export interface NotificationTopic {
  readonly key: string;
  readonly audiences: readonly NotificationAudience[];
  readonly label: string;
  readonly description: string;
  readonly eventTypes: readonly string[];
  readonly channels: readonly NotificationChannel[];
  /**
   * Locked on (W2 slice 2c, D-211): sent whatever the person's preferences say, and shown locked. A
   * stored preference never silences one, except its push, which is an extra (`isLockedOn`).
   */
  readonly mandatory: boolean;
  /** The `feature.flags` switch that must be on before the topic is offered to anyone (D-306). */
  readonly feature?: string | undefined;
}

/** The team's topics that are also pushed (D-245): what waits on a person, not reports or alerts. */
export const STAFF_PUSHED_CHANNELS: readonly NotificationChannel[] = ["in_app", "push", "email"];
