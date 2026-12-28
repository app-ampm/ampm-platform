import { DIAL_CODES } from "@ampm/core";

import type { SelectOption } from "../select/select-sheet";

/** Every country by its name, its code in the label too, so that either finds it in the search box. */
export const COUNTRIES: readonly SelectOption<string>[] = DIAL_CODES.map(({ iso, name, code }) => ({
  value: iso,
  label: `${name} (+${code})`,
}));
