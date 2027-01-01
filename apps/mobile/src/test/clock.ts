/** Everything a fake clock could take over but the date, so waits and presses still run in real time. */
const REAL_TIMERS = [
  "hrtime",
  "nextTick",
  "performance",
  "queueMicrotask",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "requestIdleCallback",
  "cancelIdleCallback",
  "setImmediate",
  "clearImmediate",
  "setInterval",
  "clearInterval",
  "setTimeout",
  "clearTimeout",
] as const;

/**
 * Sets the day the screens under test read, so "12 to 14 Feb" and "until 5 Dec" say the same whenever the
 * suite runs. Only the date is held; timers stay real.
 *
 *   beforeEach(() => setToday("2026-12-21T06:30:00.000Z"));
 */
export function setToday(iso: string): void {
  jest.useFakeTimers({ now: new Date(iso), doNotFake: [...REAL_TIMERS] });
}
