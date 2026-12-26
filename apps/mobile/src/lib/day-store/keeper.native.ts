import { errorReporter } from "@/lib/error-reporter";

import { DAY_FILE } from "./day-file.native";
import { DayKeeper } from "./day-keeper";

/** The phone's keeper of the wedding days (D-412); a browser has none (`keeper.web.ts`). */
export const DAY_KEEPER: DayKeeper | null = new DayKeeper({
  file: DAY_FILE,
  onTrouble: (error) => errorReporter.report("app", error),
});
