import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { errors, type NewPhoneChange, type PhoneChangeAnswer } from "@ampm/core";

import type { ApiClient, ThroughPhone } from "./client";
import { showChange } from "./day-places";
import { createSender, type Listeners } from "./day-sender";
import type { KeptDay } from "./kept-answers";
import { KEPT_PATIENCE_MS } from "./patience";

const NOT_TAKEN = "That wasn’t taken. Look at it again";
/** What waits is tried again this often while AMPM can be reached. */
export const SEND_AGAIN_MS = 30_000;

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
  const send = createSender({ ...options, listeners });

  async function make(made: NewPhoneChange): Promise<ThroughPhone | null> {
    const kept = await day.put(made);
    if (kept === null) return null;
    const { id } = kept.change;
    showChange(queries, kept.change, kept.by);
    const told = new Promise<PhoneChangeAnswer>((resolve) => listeners.set(id, resolve));
    const sent = send().then(() => null);
    const inTime = await within(KEPT_PATIENCE_MS, Promise.race([told, sent]));
    const isTooLate = inTime === null && listeners.delete(id);
    const answer = isTooLate ? null : (inTime ?? (await told));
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
