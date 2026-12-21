"use client";

import { cn, filterChipLabelStyles, filterChipStyles } from "@ampm/ui/styles";

import { DESTINATIONS_COPY, type RegionFilter as RegionFilterValue } from "./destinations-content";

export interface RegionFilterProps {
  /** The regions the team entered on the public destinations (`regionsOf`), after All. */
  readonly regions: readonly string[];
  readonly value: RegionFilterValue;
  readonly onChange: (value: RegionFilterValue) => void;
}

/**
 * The region pills, one per region the team entered: outlined, the chosen one filled in midnight.
 * Toggle buttons (aria-pressed) in a named group, wrapping on a phone.
 */
export function RegionFilter({ regions, value, onChange }: RegionFilterProps) {
  const options = [
    { value: "all", label: DESTINATIONS_COPY.all },
    ...regions.map((region) => ({ value: region, label: region })),
  ];
  return (
    <div role="group" aria-label={DESTINATIONS_COPY.filterLabel} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(option.value)}
            className={cn(
              filterChipStyles({ selected: isSelected }),
              "border-strong",
              !isSelected && "bg-transparent",
            )}
          >
            <span className={filterChipLabelStyles({ selected: isSelected })}>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
