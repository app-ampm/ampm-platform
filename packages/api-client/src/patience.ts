/** How long the app waits for something to show, and for a change to be made; then it says that there is no signal (D-463). */
export const READ_PATIENCE_MS = 20_000;
export const CHANGE_PATIENCE_MS = 60_000;
/** For a file, which is as long on its way as the signal makes it, at the least. */
const UPLOAD_PATIENCE_MS = 5 * 60_000;
/** What a poor signal still carries: 20 KB a second. */
const SLOW_BYTES_PER_MS = 20;
/** Where the upload tells how far it is: as long as nothing of it moves. */
export const UPLOAD_STALL_MS = 60_000;

/** How long a phone that keeps its owner's weddings waits for an answer: a bad signal is worse than none. */
export const KEPT_PATIENCE_MS = 6_000;

function sizeOf(body: BodyInit): number {
  if (body instanceof Blob) return body.size;
  return body instanceof ArrayBuffer || ArrayBuffer.isView(body) ? body.byteLength : 0;
}

/**
 * How long a file may be on its way where nothing tells how far it is: as long as a poor signal takes for its size.
 *
 * @example
 * uploadPatience(photo); // a photo of 24 MB: twenty minutes
 */
export const uploadPatience = (body: BodyInit): number =>
  Math.max(UPLOAD_PATIENCE_MS, sizeOf(body) / SLOW_BYTES_PER_MS);

/** Later than this, and it was the phone that slept: a busy one is late by less. */
const SLEPT_MS = 5_000;

/**
 * Calls `act` after `ms` of the app being awake; gives back what stops it. Timers stand still while a phone sleeps or
 * another app is in front, and all go off as it wakes, before the answer that came meanwhile is read. So one that is
 * much too late starts over.
 *
 * @example
 * const stop = afterAwake(READ_PATIENCE_MS, () => controller.abort());
 */
export function afterAwake(ms: number, act: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const start = (): void => {
    const due = Date.now() + ms;
    timer = setTimeout(() => (Date.now() - due > SLEPT_MS ? start() : act()), ms);
  };
  start();
  return () => clearTimeout(timer);
}

/** Ends a request that takes longer than its caller can wait, or that its caller ends. */
export function startWait(patienceMs: number, callers: AbortSignal | null | undefined) {
  const controller = new AbortController();
  let isOver = false;
  const end = (): void => controller.abort();
  const stopWaiting = afterAwake(patienceMs, () => {
    isOver = true;
    end();
  });
  callers?.addEventListener("abort", end, { once: true });
  if (callers?.aborted) end();
  const stop = (): void => {
    stopWaiting();
    callers?.removeEventListener("abort", end);
  };
  return { signal: controller.signal, isOver: () => isOver, stop };
}

/**
 * Whichever is first: an answer, or null once `ms` have passed.
 *
 * @example
 * await within(1_500, day.unsent()); // null when the phone's file doesn't answer
 */
export async function within<Answer>(ms: number, asked: Promise<Answer>): Promise<Answer | null> {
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
