import type { AppLogger } from "../logger.service.js";
import type { ErrorTracker } from "./error-tracker.js";

/**
 * Tells of an error nothing caught, an unhandled rejection included, before the process stops as Node
 * would have stopped it: logged and tracked, then exit code 1 once the tracker is done (three seconds at
 * most). Docker starts the container again.
 *
 * @example
 * reportCrashes(app.get(AppLogger), app.get(ErrorTracker)); // main.ts and worker.ts
 */
export function reportCrashes(
  logger: AppLogger,
  tracker: ErrorTracker,
  target: Pick<NodeJS.Process, "once" | "exit"> = process,
): void {
  target.once("uncaughtException", (error: unknown) => {
    const stack = error instanceof Error ? error.stack : undefined;
    logger.error("process.crashed", { error: String(error), stack }, error);
    void tracker.flush().finally(() => target.exit(1));
  });
}
