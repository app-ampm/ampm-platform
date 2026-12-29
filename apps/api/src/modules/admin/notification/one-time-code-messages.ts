import { Inject, Injectable } from "@nestjs/common";
import { CODE_TEMPLATE, type CodeChannel } from "@ampm/core";

import { AppLogger } from "../../../common/logger.service.js";
import { ENV, type Env } from "../../../env.js";
import { NOTIFICATION_ADAPTERS, type NotificationAdapters } from "./notification.adapter.js";
import { NotificationService } from "./notification.service.js";

/** Where somebody can be reached: the mobile (E.164), the email, or both. */
export interface CodeAddresses {
  readonly phone: string | null;
  readonly email: string | null;
}

/** The record a code is about: the login that signs in, the request for the demo, or a guest's household. */
export interface CodeSubject {
  readonly entityType: "user" | "demo_request" | "family_group";
  readonly id: string;
}

/** India's text messages go through a sender registered there (DLT), which reaches Indian numbers only. */
const isIndian = (phone: string) => phone.startsWith("+91");

/** How long a WhatsApp code that didn't arrive has the next one go by SMS. */
const MISSED_FOR_MS = 15 * 60 * 1000;

/**
 * How a one-time code reaches somebody (D-442), for every place that sends one: the sign-in, the activation, the
 * website's demo form and the guests' shared links. One code goes to all the addresses there are: by WhatsApp to the mobile, or by SMS to an Indian
 * one while WhatsApp can't carry it or its last code there didn't arrive (a number that isn't on WhatsApp), and by email to the email. It goes whatever the person's notification settings say,
 * and to the address given here, not to one read from a record.
 *
 * @example
 * const ways = await messages.waysTo({ phone: "+447911123456", email: null }); // []: nothing reaches a mobile yet
 * await messages.send(code, { phone, email }, { entityType: "user", id: user.id });
 */
@Injectable()
export class OneTimeCodeMessages {
  constructor(
    private readonly notifications: NotificationService,
    private readonly logger: AppLogger,
    @Inject(NOTIFICATION_ADAPTERS) private readonly adapters: NotificationAdapters,
    @Inject(ENV) private readonly env: Pick<Env, "NODE_ENV">,
  ) {}

  /**
   * The ways a code can really take to these addresses now, the mobile's first; none when nothing would arrive. With whom
   * it is about, what became of the last one counts too.
   */
  async waysTo({ phone, email }: CodeAddresses, about?: CodeSubject): Promise<CodeChannel[]> {
    const byMobile = phone ? await this.mobileChannel(phone, about) : null;
    const hasEmail = email !== null && !(await this.isUnreachable(email));
    return [...(byMobile ? [byMobile] : []), ...(hasEmail ? (["email"] as const) : [])];
  }

  /**
   * The ways codes travel at this moment, whoever asks: what a sign-in may say to an address nobody has, too (D-147).
   */
  async waysNow(): Promise<CodeChannel[]> {
    const byMobile = await this.mobileChannel("+91");
    return [...(byMobile ? [byMobile] : []), "email"];
  }

  /** Sends the code each way there is; answers the ways it took, and throws when every one of them failed. */
  async send(code: string, to: CodeAddresses, about: CodeSubject): Promise<CodeChannel[]> {
    const ways = await this.waysTo(to, about);
    const sent: CodeChannel[] = [];
    for (const channel of ways) {
      const address = channel === "email" ? to.email : to.phone;
      if (address && (await this.queue(code, channel, address, about))) sent.push(channel);
    }
    if (ways.length > 0 && sent.length === 0) throw new Error("no way left for a one-time code");
    return sent;
  }

  private async queue(
    code: string,
    channel: CodeChannel,
    recipientAddress: string,
    about: CodeSubject,
  ): Promise<boolean> {
    try {
      await this.notifications.queue({
        recipientType: "external",
        recipientId: about.id,
        recipientAddress,
        channel,
        eventType: CODE_TEMPLATE,
        templateKey: CODE_TEMPLATE,
        entityType: about.entityType,
        entityId: about.id,
        variables: { code },
        required: true,
      });
      return true;
    } catch {
      // Without the error, which may repeat what the message holds.
      this.logger.warn("notification.code_not_queued", { channel, entityType: about.entityType });
      return false;
    }
  }

  /** Off the production server SMS counts as working: its stand-in writes to the log, for any number. */
  private async mobileChannel(phone: string, about?: CodeSubject): Promise<CodeChannel | null> {
    const isTexted = isIndian(phone) && this.adapters.isLive("sms");
    if (await this.notifications.isWhatsappReady(CODE_TEMPLATE)) {
      return isTexted && about && (await this.missedLast(about)) ? "sms" : "whatsapp";
    }
    return isTexted || this.env.NODE_ENV !== "production" ? "sms" : null;
  }

  /** Meta says that a number isn't on WhatsApp only after it took the message, so the next code goes another way. */
  private missedLast({ id }: CodeSubject): Promise<boolean> {
    const since = new Date(Date.now() - MISSED_FOR_MS);
    return this.notifications.hasMissedWhatsapp(id, CODE_TEMPLATE, since);
  }

  /** An address that bounced, or complained of AMPM (D-213). */
  private async isUnreachable(email: string): Promise<boolean> {
    return (await this.notifications.suppressedAmong([email])).size > 0;
  }
}
