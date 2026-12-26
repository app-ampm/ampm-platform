import type { ConnectPhone } from "@ampm/api-client";

import type { DayKeeper } from "./day-keeper";

/** A browser keeps nothing of a wedding (D-412): it may be anybody's computer, and it can't keep a key. */
export const DAY_KEEPER: DayKeeper | null = null;
export const DAY_PHONE: ConnectPhone | null = null;
