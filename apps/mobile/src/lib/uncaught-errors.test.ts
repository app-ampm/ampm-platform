import {
  LEAVES_WITHIN_MS,
  reportUncaughtErrors,
  STARTING_MS,
  type PhoneErrors,
} from "./uncaught-errors";

/* An error nothing caught, on a phone (D-465). */

const BUG = new TypeError("undefined is not a function");

/** A phone's own hooks for errors, with the reporter beside them. */
function phone(isDeveloping = false) {
  const closes = jest.fn();
  const report = jest.fn();
  let handler: ReturnType<PhoneErrors["ErrorUtils"]["getGlobalHandler"]> = closes;
  let rejected: (id: number, reason: unknown) => void = () => undefined;
  const track = jest.fn((options: { onUnhandled: typeof rejected }) => {
    rejected = options.onUnhandled;
  });
  const ErrorUtils = {
    getGlobalHandler: () => handler,
    setGlobalHandler: (next: typeof handler) => void (handler = next),
  };
  const HermesInternal = { enablePromiseRejectionTracker: track };
  reportUncaughtErrors({ ErrorUtils, HermesInternal }, { report }, isDeveloping);
  return {
    ...{ closes, report, track },
    throws: (isFatal: boolean) => handler(BUG, isFatal),
    rejects: (reason: unknown) => rejected(1, reason),
  };
}

describe("reportUncaughtErrors", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("reports an error in a press, and leaves the page open", () => {
    const { throws, report, closes } = phone();
    jest.advanceTimersByTime(STARTING_MS);
    throws(true);
    jest.runAllTimers();
    expect(report).toHaveBeenCalledWith("window", BUG);
    expect(closes).not.toHaveBeenCalled();
  });

  it("lets an app that can't start end, once the report has had time to leave", () => {
    const { throws, report, closes } = phone();
    throws(true);
    expect(report).toHaveBeenCalledTimes(1);
    expect(closes).not.toHaveBeenCalled();
    jest.advanceTimersByTime(LEAVES_WITHIN_MS);
    expect(closes).toHaveBeenCalledWith(BUG, true);
  });

  it("reports a promise nobody waited for", () => {
    const { rejects, report, track } = phone();
    rejects(BUG);
    expect(report).toHaveBeenCalledWith("window", BUG);
    expect(track).toHaveBeenCalledWith(expect.objectContaining({ allRejections: true }));
  });

  it("keeps React Native's red screen while developing", () => {
    const { throws, report, closes, track } = phone(true);
    throws(true);
    expect(report).toHaveBeenCalledTimes(1);
    expect(closes).toHaveBeenCalledWith(BUG, true);
    expect(track).not.toHaveBeenCalled();
  });
});
