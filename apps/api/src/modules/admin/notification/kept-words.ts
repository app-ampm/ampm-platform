import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";

import { ENV, type Env } from "../../../env.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import type { NotificationRow } from "./notification.repository.js";

/** Where the sealed words stand in a row's data. A `$` never names a value of a template (`NOTIFICATION_GATE_REF_KEY`). */
const KEPT = "$kept";

/**
 * How long a message may still go by email instead. Meta reports what it can't deliver within minutes as a rule; what a
 * report of days ago would send may no longer hold: a reminder the household has answered, a link the team has stopped.
 */
export const WORDS_KEPT_FOR_MS = 24 * 60 * 60 * 1000;

const keptData = z.object({ [KEPT]: z.string() });
const words = z.object({
  data: z.record(z.string(), z.string()).nullable(),
  replyTo: z.string().nullable(),
});

/** What a message says, as far as it differs from one to the next. */
export type Words = Pick<NotificationRow, "data" | "replyTo">;

/**
 * The words of a WhatsApp message between the sending and Meta's report on it (D-439). Every other row loses them as it is
 * sent (D-044); this one may have to go by email yet, so they stay on it, sealed under a key of their own, until the report
 * comes or a day has passed. While Meta has no way to report, nothing is kept.
 *
 * @example
 * const kept = this.words.keep(row); // { $kept: "v1.…" }, or null
 */
@Injectable()
export class KeptWords {
  constructor(
    @Inject(ENV) private readonly env: Pick<Env, "WHATSAPP_APP_SECRET">,
    @Inject(SIGN_IN_KEYS) private readonly keys: Pick<SignInKeys, "sentWords">,
  ) {}

  /**
   * What stays on a row that was just sent; null when nothing does. Nothing does of a message to an address of its own
   * (`external`): it has no email to go to instead, and what it says may be a one-time code (D-442).
   */
  keep(row: NotificationRow): Readonly<Record<string, string>> | null {
    if (row.channel !== "whatsapp" || row.recipientType === "external") return null;
    if (!this.env.WHATSAPP_APP_SECRET) return null;
    const { data, replyTo } = row;
    return { [KEPT]: this.keys.sentWords.seal(JSON.stringify({ data, replyTo })) };
  }

  /** The words again; null once they are gone or their day is over, or when the key that sealed them is another now. */
  open({ data, sentAt }: Pick<NotificationRow, "data" | "sentAt">, now: Date): Words | null {
    const kept = keptData.safeParse(data);
    if (!kept.success || !sentAt) return null;
    if (now.getTime() - sentAt.getTime() > WORDS_KEPT_FOR_MS) return null;
    try {
      return words.parse(JSON.parse(this.keys.sentWords.open(kept.data[KEPT])));
    } catch {
      return null;
    }
  }
}
