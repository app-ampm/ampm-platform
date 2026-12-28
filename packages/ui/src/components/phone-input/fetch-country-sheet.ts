import { CountrySheet } from "./country-sheet";

/** The list of countries, which a phone has with the app. */
export const fetchCountrySheet = (): Promise<typeof CountrySheet> => Promise.resolve(CountrySheet);
