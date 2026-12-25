import { useEffect, useState } from "react";

import { Input, useDebouncedValue } from "@ampm/ui";

export interface SearchFieldProps {
  /** What it searches, as its spoken name: "Search leads". */
  readonly label: string;
  /** What may be typed, inside the empty field: "Couple, place or code". Default the label. */
  readonly hint?: string | undefined;
  /** Called with the words once typing pauses; "" clears the search. */
  readonly onSearch: (words: string) => void;
  /** What was searched before this field was there: the window crossed from a phone's page to a desk's. */
  readonly initialWords?: string | undefined;
  /** Takes the cursor when it opens (a phone's search, behind its round button). */
  readonly autoFocus?: boolean | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * The search pill of a team page (Admin-Leads, Admin-Accounts): it keeps what is typed and passes it on
 * when typing pauses, so a list asks the server once.
 *
 *   <SearchField label="Search leads" onSearch={setWords} />
 */
export function SearchField({
  label,
  hint = label,
  onSearch,
  initialWords = "",
  autoFocus,
  className,
  testID,
}: SearchFieldProps) {
  const [words, setWords] = useState(initialWords);
  const settled = useDebouncedValue(words.trim());
  useEffect(() => onSearch(settled), [onSearch, settled]);
  return (
    <Input
      label={label}
      placeholder={hint}
      value={words}
      onChangeText={setWords}
      leadingIcon="search"
      autoFocus={autoFocus}
      autoCorrect={false}
      autoCapitalize="none"
      returnKeyType="search"
      className={className}
      testID={testID}
    />
  );
}
