import { Injectable } from "@nestjs/common";
import {
  guestMessageKey,
  type GuestMessageChannel,
  type HouseholdLanguage,
  type InvitationChannel,
  type InvitationType,
} from "@ampm/core";

import { NotificationService } from "../../admin/notification/notification.service.js";
import type { HomeRow } from "./guest-homes.repository.js";
import { routeOf, type Route, type RouteAsk } from "./guest-message-route.js";

/** A message of one kind, meant to go one way. */
export interface MessageMeant extends Pick<RouteAsk, "channel" | "allowed"> {
  readonly type: InvitationType;
}

/** How households are reached as things stand: AMPM's provider, their yes to WhatsApp, and which addresses still work. */
@Injectable()
export class GuestMessageRoutes {
  constructor(private readonly notifications: NotificationService) {}

  /**
   * How a batch nobody chose the way of is meant to go: by WhatsApp where a provider sends it, else by email, so that
   * it leaves the team no more to send by hand than it must.
   */
  async bestFor(
    type: InvitationType,
    allowed: readonly InvitationChannel[],
    language: HouseholdLanguage,
  ): Promise<GuestMessageChannel> {
    if (!allowed.includes("whatsapp")) return "email";
    if (!allowed.includes("email")) return "whatsapp";
    const isLive = await this.notifications.isWhatsappReady(guestMessageKey(type, language));
    return isLive ? "whatsapp" : "email";
  }

  /** The way to each of these households, in their order. */
  async of(homes: readonly HomeRow[], { type, ...meant }: MessageMeant): Promise<Route[]> {
    const suppressed = await this.notifications.suppressedAmong(
      homes.flatMap(({ guests }) => guests.flatMap(({ email }) => (email === null ? [] : [email]))),
    );
    const live = new Map<string, boolean>();
    for (const language of new Set(homes.map((home) => home.language))) {
      const key = guestMessageKey(type, language);
      live.set(language, await this.notifications.isWhatsappReady(key));
    }
    return homes.map(({ guests, language, whatsappOptInAt }) =>
      routeOf(guests, {
        ...meant,
        suppressed,
        isWhatsappLive: live.get(language) ?? false,
        isOptedIn: whatsappOptInAt !== null,
      }),
    );
  }
}
