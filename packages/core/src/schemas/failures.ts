import { z } from "zod";

import { isoDateTime, uuid } from "./common";
import { notificationChannel, recipientType } from "./notification";

/*
 * What failed lately, on the Developer page (D-452): the work the server does by itself, and the messages that did not
 * arrive. It says whom a message was for by name alone, never where it went.
 */

/** A job that gave up at least once, by its last failure. */
export const failedJob = z.object({
  name: z.string(),
  at: isoDateTime,
  /** How many failures are on record. */
  times: z.number().int().positive(),
  /** The last line of what went wrong, without addresses and numbers; null when nothing was written down. */
  problem: z.string().nullable(),
  /** Whether it went well after that; null for a job that keeps no record of its runs. */
  hasWorkedSince: z.boolean().nullable(),
});
export type FailedJob = z.infer<typeof failedJob>;

export const failedMessage = z.object({
  id: uuid,
  templateKey: z.string(),
  channel: notificationChannel,
  recipientType,
  /** The colleague or client it was for; null for a guest, for a hotel, and for an account that is gone. */
  to: z.string().nullable(),
  writtenAt: isoDateTime,
  /** Whether it left AMPM and came back from the provider; otherwise it never went out. */
  hadLeft: z.boolean(),
});
export type FailedMessage = z.infer<typeof failedMessage>;

/** `GET /admin/developer/failures`: the last thirty days, the newest first. */
export const failures = z.object({
  /** False while the queue does not answer: a job that keeps no record of its runs may then be missing. */
  isQueueHeard: z.boolean(),
  jobs: z.array(failedJob),
  /** The newest of them. */
  messages: z.array(failedMessage),
  /** How many there are in all. */
  messageCount: z.number().int().nonnegative(),
});
export type Failures = z.infer<typeof failures>;
