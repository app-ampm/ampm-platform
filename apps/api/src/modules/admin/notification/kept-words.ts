import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";

import { ENV, type Env } from "../../../env.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import type { NotificationRow } from "./notification.repository.js";

/** Where the sealed words stand in a row's data. A `$` never names a value of a template (`NOTIFICATION_GATE_REF_KEY`). */
const KEPT = "$kept";

/** How long Meta goes on trying to hand a report over, and so how long one may still ask for the words. */
export const WORDS_KEPT_FOR_MS = 7 * 24 * 60 * 60 * 1000;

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
 * comes or a week has passed. While Meta has no way to report, nothing is kept.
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

  /** What stays on a row that was just sent; null when nothing does. */
  keep(row: NotificationRow): Readonly<Record<string, string>> | null {
    if (row.channel !== "whatsapp" || !this.env.WHATSAPP_APP_SECRET) return null;
    const { data, replyTo } = row;
    return { [KEPT]: this.keys.sentWords.seal(JSON.stringify({ data, replyTo })) };
  }

  /** The words again; null once they are gone, or when the key that sealed them is another now. */
  open(row: Pick<NotificationRow, "data">): Words | null {
    const kept = keptData.safeParse(row.data);
    if (!kept.success) return null;
    try {
      return words.parse(JSON.parse(this.keys.sentWords.open(kept.data[KEPT])));
    } catch {
      return null;
    }
  }
}
