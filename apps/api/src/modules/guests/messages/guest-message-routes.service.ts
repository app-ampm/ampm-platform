import { Injectable } from "@nestjs/common";
import { guestMessageKey, type InvitationType } from "@ampm/core";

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
