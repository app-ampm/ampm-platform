import { FilterChip, ScrollRow } from "@ampm/ui";

import type { VendorGroup } from "./vendor-options.format";

export interface OptionChipsProps {
  readonly groups: readonly VendorGroup[];
  /** Null shows them all. */
  readonly categoryId: string | null;
  readonly onCategory: (categoryId: string | null) => void;
}

/** What the wedding's vendors do, as chips with how many are offered for each (Admin-VendorOptions). */
export function OptionChips({ groups, categoryId, onCategory }: OptionChipsProps) {
  const total = groups.reduce((sum, { options }) => sum + options.length, 0);
  return (
    <ScrollRow accessibilityLabel="What they do" testID="wedding-vendors-chips">
      <FilterChip
        label="Everyone"
        count={total}
        selected={categoryId === null}
        onPress={() => onCategory(null)}
        testID="wedding-vendors-chip-all"
      />
      {groups.map(({ category, options }) => (
        <FilterChip
          key={category.id}
          label={category.name}
          count={options.length}
          selected={categoryId === category.id}
          onPress={() => onCategory(category.id)}
          testID={`wedding-vendors-chip-${category.id}`}
        />
      ))}
    </ScrollRow>
  );
}
