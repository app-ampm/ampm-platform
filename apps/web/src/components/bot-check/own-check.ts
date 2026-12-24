import { leadingZeroBits, ownCheckInput, ownCheckToken, type BotCheckChallenge } from "@ampm/core";

/*
 * AMPM's own check in the browser (D-334), for a visitor Turnstile fails: ask the API for a puzzle, solve
 * it by trying numbers, and send the answer as the form's token. It needs nothing but the API and the
 * browser's own hashing, so a blocked script or a suspicious network does not stop it.
 */

/** One running check: a rendered Turnstile widget, or AMPM's own. */
export interface RunningCheck {
  /** Starts a fresh check, dropping its token. */
  readonly reset: () => void;
  readonly remove: () => void;
}

/** Asks the API for a puzzle, saying why Turnstile did not do the check. */
export type AskChallenge = (reason: string) => Promise<BotCheckChallenge>;

/** Numbers tried at once: enough to be quick, few enough that the page answers a press between them. */
const BATCH = 512;

/** Asked for again this long before a puzzle ends, so a form never holds a token about to be refused. */
const RENEW_EARLY_MS = 60_000;

/** The first of `count` numbers from `from` that solves the puzzle, or null. */
async function solveBatch(
  { challenge, bits }: BotCheckChallenge,
  from: number,
): Promise<number | null> {
  const encoder = new TextEncoder();
  const solved = await Promise.all(
    Array.from({ length: BATCH }, async (_, step) => {
      const text = encoder.encode(ownCheckInput(challenge, from + step));
      return leadingZeroBits(new Uint8Array(await crypto.subtle.digest("SHA-256", text))) >= bits;
    }),
  );
  const step = solved.indexOf(true);
  return step === -1 ? null : from + step;
}

/**
 * The token that answers a puzzle, or null when `isStopped` says nobody waits for it any more.
 *
 * @example
 * await solveChallenge(await ask("300010"), () => false); // "ampm.<challenge>.20481"
 */
export async function solveChallenge(
  challenge: BotCheckChallenge,
  isStopped: () => boolean,
): Promise<string | null> {
  for (let from = 0; !isStopped(); from += BATCH) {
    const answer = await solveBatch(challenge, from);
    if (answer !== null) return ownCheckToken(challenge.challenge, answer);
  }
  return null;
}

export interface OwnCheckEvents {
  readonly onChecking: () => void;
  readonly onPass: (token: string) => void;
  /** The check has stopped: no puzzle came, or (`canRun` false) this browser cannot hash. */
  readonly onFail: (canRun: boolean) => void;
}

/**
 * Starts AMPM's own check, and runs it again whenever its token is spent (`reset`) or about to end.
 *
 *   const check = startOwnCheck(ask, "300010", { onChecking, onPass, onFail });
 *   check.remove();
 */
export function startOwnCheck(
  ask: AskChallenge,
  reason: string,
  { onChecking, onPass, onFail }: OwnCheckEvents,
): RunningCheck {
  // Each run has its number; an older one that finishes late is no longer listened to.
  let current = 0;
  let renewal: ReturnType<typeof setTimeout> | undefined;
  const stop = (): number => {
    clearTimeout(renewal);
    return ++current;
  };
  const run = async (why: string): Promise<void> => {
    const mine = stop();
    onChecking();
    try {
      const challenge = await ask(why);
      const token = await solveChallenge(challenge, () => mine !== current);
      if (token === null || mine !== current) return;
      const life = challenge.expiresInSeconds * 1000 - RENEW_EARLY_MS;
      renewal = setTimeout(() => void run("renewal"), life);
      onPass(token);
    } catch {
      if (mine === current) onFail(typeof crypto.subtle !== "undefined");
    }
  };
  void run(reason);
  return { reset: () => void run("next_send"), remove: () => void stop() };
}
