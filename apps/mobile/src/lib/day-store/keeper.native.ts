import { uuid } from "expo";

import { phoneOf, type ConnectPhone } from "@ampm/api-client";

import { isAttended } from "@/lib/attended";
import { errorReporter } from "@/lib/error-reporter";

import { DAY_FILE } from "./day-file.native";
import { DayKeeper } from "./day-keeper";

const keeper = new DayKeeper({
  file: DAY_FILE,
  random: () => uuid.v4(),
  onTrouble: (error) => errorReporter.report("app", error),
});

/** The phone's keeper of the wedding days (D-412); a browser has none (`keeper.web.ts`). */
export const DAY_KEEPER: DayKeeper | null = keeper;

/** What makes the app's client a phone's: it reads what is kept, and changes what it keeps without a signal. */
export const DAY_PHONE: ConnectPhone | null = phoneOf(keeper, isAttended);
