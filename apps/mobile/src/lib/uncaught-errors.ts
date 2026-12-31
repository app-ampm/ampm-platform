import type { ErrorReporter } from "@ampm/api-client";

import { errorReporter } from "./error-reporter";

/** How long after its start such an error still closes the app. */
export const STARTING_MS = 15_000;
/** Time for the report to leave the phone before the app ends. */
export const LEAVES_WITHIN_MS = 1_500;

type Handler = (error: unknown, isFatal?: boolean) => void;

/** What React Native and its engine offer for errors nothing caught; neither has types of its own. */
export interface PhoneErrors {
  readonly ErrorUtils: {
    readonly getGlobalHandler: () => Handler;
    readonly setGlobalHandler: (handler: Handler) => void;
  };
  readonly HermesInternal?:
    | {
        readonly enablePromiseRejectionTracker?: (options: {
          readonly allRejections: boolean;
          readonly onUnhandled: (id: number, reason: unknown) => void;
          readonly onHandled: (id: number) => void;
        }) => void;
      }
    | null
    | undefined;
}

/**
 * Reports what no boundary catches on a phone (D-465): an error in a press or in the background, and a promise nobody
 * waited for. The page stays as it is, as in a browser, where React Native would close the app, with what was typed in
 * it and before the report has left. Only as the app starts is it still closed, a moment later: expo-updates then goes
 * back to the version before one that can't start.
 *
 * While developing, React Native's own red screen shows as well.
 *
 *   reportUncaughtErrors(); // app/_layout.tsx, as the app loads
 */
export function reportUncaughtErrors(
  phone: PhoneErrors = globalThis as unknown as PhoneErrors,
  reporter: Pick<ErrorReporter, "report"> = errorReporter,
  isDeveloping: boolean = __DEV__,
): void {
  const handOn = phone.ErrorUtils.getGlobalHandler();
  const startedAt = Date.now();
  phone.ErrorUtils.setGlobalHandler((error, isFatal) => {
    reporter.report("window", error);
    if (isDeveloping || !isFatal) return handOn(error, isFatal);
    const isStarting = Date.now() - startedAt < STARTING_MS;
    if (isStarting) setTimeout(() => handOn(error, isFatal), LEAVES_WITHIN_MS);
  });
  // React Native has this on while developing only, and shows what it finds itself.
  if (isDeveloping) return;
  phone.HermesInternal?.enablePromiseRejectionTracker?.({
    allRejections: true,
    onUnhandled: (_id, reason) => reporter.report("window", reason),
    onHandled: () => undefined,
  });
}
