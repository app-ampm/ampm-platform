import type { ErrorReporter } from "@ampm/api-client/error-reporter";

import type { PageErrorScope } from "./error-log";

/*
 * Telling of an error takes AMPM's API client and its data rules, more than all the rest a page of the site needs. So
 * they load when there is an error to tell, and no page waits for them (D-468). One met while they can't load, such as a
 * lost connection, goes untold.
 */

/** `errorReporter`, loaded once there is something to report. */
export const errorTeller: ErrorReporter = {
  report(scope, error) {
    void import("./error-reporter")
      .then(({ errorReporter }) => errorReporter.report(scope, error))
      .catch(() => undefined);
  },
};

/**
 * `logPageError`, loaded once a boundary caught something.
 *
 *   useEffect(() => tellPageError("page", error), [error]);
 */
export function tellPageError(scope: PageErrorScope, error: unknown): void {
  void import("./error-log")
    .then(({ logPageError }) => logPageError(scope, error))
    .catch(() => undefined);
}
