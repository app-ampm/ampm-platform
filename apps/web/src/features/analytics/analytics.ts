import { env } from "@/env";

import { analyticsSetup } from "./analytics-setup";

/** The site's visit counter from its configuration, or null while it is off (the default; D-243). */
export const analytics = analyticsSetup(env);
