import { onlineManager, type QueryClient } from "@tanstack/react-query";
import {
  isAppError,
  PHONE_CHANGES_AT_ONCE,
  phoneChangesAnswer,
  type AppError,
  type ErrorCode,
  type PhoneChangeAnswer,
} from "@ampm/core";

import { isUnwordedFailure, type ApiClient } from "./client";
import { readAgainAfter } from "./day-places";
import type { KeptDay, WaitingChanges } from "./kept-answers";

const CHANGES_PATH = "/day-phone/changes";
/** A whole batch on a bad signal takes longer than a page. */
const SEND_PATIENCE_MS = 20_000;
/** AMPM reads at most 100 kB at once, and a letter may take three of them. */
const BATCH_LETTERS = 30_000;
/** So many in a row that nobody let through: it isn't what they say, and the rest needn't be tried now. */
const MOST_HELD = 3;
const NOT_READ = "AMPM couldn’t read this. Do it again.";

/** What AMPM answers to a list it won't have, whatever is sent again. Any other failure may be over the next time. */
const REFUSALS: readonly ErrorCode[] = [
  "validation_failed",
  "forbidden",
  "conflict",
  "payload_too_large",
  "unsupported_media_type",
];
const isRefusal = (error: unknown): error is AppError =>
  isAppError(error) && REFUSALS.includes(error.code) && error.status !== 429;

type Sent = WaitingChanges["toSend"][number];
/** The record a change is of, as far as it can be read: what is done to it stays in its order. */
const recordIn = (sent: Sent): string =>
  "recordId" in sent && typeof sent.recordId === "string" ? sent.recordId : sent.id;

/** As many of the first as go at once; the first alone, however long. */
function batchOf(waiting: readonly Sent[]): readonly Sent[] {
  let letters = 0;
  const end = waiting.findIndex((change) => {
    letters += JSON.stringify(change).length;
    return letters > BATCH_LETTERS;
  });
  const fit = end === -1 ? waiting.length : Math.max(1, end);
  return waiting.slice(0, Math.min(fit, PHONE_CHANGES_AT_ONCE));
}

/** One time that everything which waits is sent. */
interface Round {
  /** A list was refused, so each goes by itself until the one it was about is found. */
  isOneByOne: boolean;
  /** What something on the way to AMPM wouldn't let through: left for the next time, with all of the same record. */
  readonly held: Set<string>;
  lastSent: string | undefined;
}
const newRound = (): Round => ({ isOneByOne: false, held: new Set(), lastSent: undefined });

/** Those who made a change and wait to hear of it, by its id. */
export type Listeners = Map<string, (answer: PhoneChangeAnswer) => void>;

export interface SenderOptions {
  readonly client: ApiClient;
  readonly day: KeptDay;
  readonly queries: QueryClient;
  readonly listeners: Listeners;
}

/**
 * Sends what waits, one batch after another; one at a time, however often it is asked for.
 *
 *   const send = createSender({ client, day, queries, listeners });
 *   await send();
 */
export function createSender({ client, day, queries, listeners }: SenderOptions) {
  let isWanted = false;
  let running: Promise<void> | null = null;

  /** What AMPM says to a batch: null where the round goes on without an answer to it. */
  async function ask(batch: readonly Sent[], madeBy: string, round: Round) {
    const body = { sentAt: new Date().toISOString(), madeBy, changes: batch };
    const patienceMs = SEND_PATIENCE_MS;
    try {
      const options = { method: "POST", schema: phoneChangesAnswer, patienceMs, body } as const;
      return (await client.request(CHANGES_PATH, options)).answers;
    } catch (error) {
      const [first] = batch;
      if (!isRefusal(error) || first === undefined) throw error;
      if (batch.length > 1) {
        round.isOneByOne = true;
        return null;
      }
      if (!isUnwordedFailure(error)) {
        return [{ id: first.id, outcome: "refused", message: NOT_READ } as const];
      }
      round.held.add(recordIn(first));
      if (round.held.size >= MOST_HELD) throw error;
      return null;
    }
  }

  async function take(answers: readonly PhoneChangeAnswer[], { changes }: WaitingChanges) {
    // Taken from the list now: whoever stops waiting meanwhile sees that they are about to be told.
    const told = answers.map((answer) => {
      const tell = listeners.get(answer.id);
      listeners.delete(answer.id);
      return { answer, tell };
    });
    await day.decided(told.map(({ answer, tell }) => ({ ...answer, isTold: tell !== undefined })));
    const ids = new Set(answers.map(({ id }) => id));
    readAgainAfter(
      queries,
      changes.filter(({ id }) => ids.has(id)),
    );
    for (const { answer, tell } of told) tell?.(answer);
  }

  /** Sends one batch; whether there may be more to send. */
  async function sendBatch(round: Round): Promise<boolean> {
    const waiting = await day.waiting();
    if (waiting === null) return false;
    const free = waiting.toSend.filter((sent) => !round.held.has(recordIn(sent)));
    const batch = round.isOneByOne ? free.slice(0, 1) : batchOf(free);
    const [first] = batch;
    // Decided, and still there: the phone couldn't write that down. It is sent again in its time, not at once for ever.
    if (first === undefined || first.id === round.lastSent) return false;
    const answers = await ask(batch, waiting.by.id, round);
    if (answers === null) return true;
    round.lastSent = first.id;
    const decided = answers.filter(({ outcome }) => outcome !== "later");
    await take(decided, waiting);
    return decided.length === batch.length;
  }

  async function run(): Promise<void> {
    const round = newRound();
    try {
      while (isWanted) {
        isWanted = false;
        if (await sendBatch(round)) isWanted = true;
      }
    } catch {
      // No answer, or not one that decides anything: all of it waits for the next time.
    } finally {
      running = null;
    }
  }

  return (): Promise<void> => {
    if (!onlineManager.isOnline()) return Promise.resolve();
    isWanted = true;
    running ??= run();
    return running;
  };
}
