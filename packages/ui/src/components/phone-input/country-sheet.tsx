import { uiCopy } from "../../copy";
import { SelectSheet } from "../select/select-sheet";
import { COUNTRIES } from "./countries";

export interface CountrySheetProps {
  readonly open: boolean;
  readonly country: string;
  readonly onChoose: (country: string) => void;
  readonly onClose: () => void;
  readonly testID: string | undefined;
}

/**
 * The countries, with a search box over them. `fetchCountrySheet` brings it.
 *
 *   <CountrySheet open={isOpen} country="IN" onChoose={choose} onClose={close} testID="mobile-country" />
 */
export function CountrySheet({ country, ...sheet }: CountrySheetProps) {
  return (
    <SelectSheet
      {...sheet}
      title={uiCopy.phoneInput.country}
      options={COUNTRIES}
      value={country}
      searchable
      searchLabel={uiCopy.phoneInput.search}
      searchPlaceholder={uiCopy.phoneInput.search}
      emptyLabel={uiCopy.select.empty}
      noMatchesLabel={uiCopy.select.noMatches}
    />
  );
}
