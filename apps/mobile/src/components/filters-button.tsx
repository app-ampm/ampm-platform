import { Button } from "@ampm/ui";

export interface FiltersButtonProps {
  /** How many filters are on that the page itself does not show. */
  readonly count: number;
  /** A phone's is round, beside the title; a desk's says its name in the row over the list. */
  readonly isPhone: boolean;
  readonly onPress: () => void;
  /** Whether what it opens stands on the page and is open; left out where it opens a sheet. */
  readonly isOpen?: boolean | undefined;
  readonly testID: string;
}

/**
 * Opens the rest of what narrows a team list, in the team's new look; it says how many of them are on.
 *
 *   <FiltersButton count={2} isPhone onPress={toggle} isOpen={areOpen} testID="leads-filters-toggle" />
 */
export function FiltersButton({ count, isPhone, onPress, isOpen, testID }: FiltersButtonProps) {
  const label = count === 0 ? "Filters" : `Filters, ${count} on`;
  return (
    <Button
      variant={count > 0 ? "ink" : "night"}
      size={isPhone ? "sm" : "md"}
      icon="sliders"
      accessibilityLabel={label}
      aria-expanded={isOpen}
      onPress={onPress}
      testID={testID}
    >
      {isPhone ? undefined : label}
    </Button>
  );
}
