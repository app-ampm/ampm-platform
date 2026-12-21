import type { Instrumentation } from "next";

import { createErrorReporter } from "@ampm/api-client/error-reporter";

import { env } from "@/env";

/**
 * Next calls this for every error its server meets while it draws a page (D-254). The path told is the
 * route's pattern, so no visitor's address leaves the site.
 */
export const onRequestError: Instrumentation.onRequestError = (error, _request, context) => {
  reporterFor(context.routePath).report("server", error);
};

const reporters = new Map<string, ReturnType<typeof createErrorReporter>>();

/** One reporter for each route, so that one failing page cannot use up another's reports. */
function reporterFor(routePath: string): ReturnType<typeof createErrorReporter> {
  const known = reporters.get(routePath);
  if (known) return known;
  const path = () => routePath;
  const reporter = createErrorReporter({ baseUrl: env.NEXT_PUBLIC_API_URL, source: "site", path });
  reporters.set(routePath, reporter);
  return reporter;
}
