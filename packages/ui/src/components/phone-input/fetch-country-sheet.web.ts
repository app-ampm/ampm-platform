import type { CountrySheet } from "./country-sheet";

/**
 * The list of countries, fetched when somebody first opens it: sign-in is the first page there is, and the sheet with all
 * that it needs would weigh on everybody's first visit (D-351).
 */
export const fetchCountrySheet = async (): Promise<typeof CountrySheet> =>
  (await import("./country-sheet")).CountrySheet;
