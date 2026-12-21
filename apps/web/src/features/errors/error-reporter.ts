import { createErrorReporter } from "@ampm/api-client/error-reporter";

import { env } from "@/env";

/** Tells AMPM's API of the website's own errors, for the error tracker (D-254). */
export const errorReporter = createErrorReporter({
  baseUrl: env.NEXT_PUBLIC_API_URL,
  source: "site",
  platform: "web",
  path: () => globalThis.location?.pathname,
});
