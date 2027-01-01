import { createChangeWatch } from "@ampm/ui";

/** The changes this app sends: what says that one failed goes once it is made (`createChangeWatch`). */
export const changes = createChangeWatch();
