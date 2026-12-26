import { onlineManager, type QueryClient } from "@tanstack/react-query";
import {
  errors,
  PHONE_CHANGES_AT_ONCE,
  phoneChangesAnswer,
  type NewPhoneChange,
  type PhoneChangeAnswer,
} from "@ampm/core";

import type { ApiClient, ThroughPhone } from "./client";
import { readAgainAfter, showChange } from "./day-places";
import { KEPT_PATIENCE_MS, type KeptDay } from "./kept-answers";

const NOT_TAKEN = "That wasn’t taken. Look at it again";
const CHANGES_PATH = "/day-phone/changes";
/** What waits is tried again this often while AMPM can be reached. */
export const SEND_AGAIN_MS = 30_000;
/** A whole batch on a bad signal takes longer than a page. */
const SEND_PATIENCE_MS = 20_000;
/** AMPM reads at most 100 kB at once, and a letter may take three of them. */
const BATCH_LETTERS = 30_000;

/** The one way from a phone to AMPM for what is done on a wedding's day (D-413). */
export interface DayLane {
  /**
   * Keeps a change, shows it, and sends it with all that waits before it. Answers once AMPM took it, or that it waits
   * when there is no answer in a few seconds; throws with AMPM's words when it wasn't taken. Null where this phone
   * doesn't keep its wedding: it is then sent the ordinary way.
   */
  readonly make: (made: NewPhoneChange) => Promise<ThroughPhone | null>;
  /** Sends what waits, now and whenever there is a signal. Answers how to stop. */
  readonly start: () => () => void;
}

interface LaneOptions {
  readonly client: ApiClient;
  readonly day: KeptDay;
  readonly queries: QueryClient;
}

/** As many of the first as go at once; the first alone, however long. */
function batchOf<Change>(waiting: readonly Change[]): readonly Change[] {
  let letters = 0;
  const end = waiting.findIndex((change) => {
    letters += JSON.stringify(change).length;
    return letters > BATCH_LETTERS;
  });
  const fit = end === -1 ? waiting.length : Math.max(1, end);
  return waiting.slice(0, Math.min(fit, PHONE_CHANGES_AT_ONCE));
}

/** Those who made a change and wait to hear of it, by its id. */
type Listeners = Map<string, (answer: PhoneChangeAnswer) => void>;

/** Sends what waits, one batch after another; one at a time, however often it is asked for. */
function createSender({ client, day, queries }: LaneOptions, listeners: Listeners) {
  let isWanted = false;
  let running: Promise<void> | null = null;

  /** Sends one batch; whether there may be more to send. */
  async function sendBatch(): Promise<boolean> {
    const waiting = await day.waiting();
    const batch = batchOf(waiting?.toSend ?? []);
    if (waiting === null || batch.length === 0) return false;
    const { answers } = await client.request(CHANGES_PATH, {
      ...{ method: "POST", schema: phoneChangesAnswer, patienceMs: SEND_PATIENCE_MS },
      body: { sentAt: new Date().toISOString(), changes: batch },
    });
    const decided = answers.filter(({ outcome }) => outcome !== "later");
    await day.decided(decided.map((each) => ({ ...each, isTold: listeners.has(each.id) })));
    const ids = new Set(decided.map(({ id }) => id));
    readAgainAfter(
      queries,
      waiting.changes.filter(({ id }) => ids.has(id)),
    );
    for (const answer of decided) listeners.get(answer.id)?.(answer);
    return decided.length === batch.length;
  }

  async function run(): Promise<void> {
    try {
      while (isWanted) {
        isWanted = false;
        if (await sendBatch()) isWanted = true;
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

/** Whichever is first: an answer, or null once `ms` have passed. */
async function within<Answer>(ms: number, asked: Promise<Answer>): Promise<Answer | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const over = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([asked, over]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The lane of one app: what is done on a phone goes into its list first, signal or not, so that everything is sent in
 * the order it was done and nothing twice.
 *
 *   const lane = createDayLane({ client, day: DAY_KEEPER, queries });
 *   useEffect(() => lane.start(), [lane]);
 */
export function createDayLane(options: LaneOptions): DayLane {
  const { day, queries } = options;
  const listeners: Listeners = new Map();
  const send = createSender(options, listeners);

  async function make(made: NewPhoneChange): Promise<ThroughPhone | null> {
    const kept = await day.put(made);
    if (kept === null) return null;
    const { id } = kept.change;
    showChange(queries, kept.change, kept.by);
    const told = new Promise<PhoneChangeAnswer>((resolve) => listeners.set(id, resolve));
    const answer = await within(KEPT_PATIENCE_MS, Promise.race([told, send().then(() => null)]));
    listeners.delete(id);
    if (answer === null) return { isWaiting: true };
    if (answer.outcome !== "applied") throw errors.conflict(answer.message ?? NOT_TAKEN);
    return { isWaiting: false };
  }

  function start(): () => void {
    void send();
    const unwatch = onlineManager.subscribe((isOnline) => void (isOnline && send()));
    // Whoever has just signed in again may have left something here before.
    const unhear = day.subscribe(({ kind }) => void (kind === "changes" && send()));
    const timer = setInterval(() => void send(), SEND_AGAIN_MS);
    return () => {
      unwatch();
      unhear();
      clearInterval(timer);
    };
  }

  return { make, start };
}
