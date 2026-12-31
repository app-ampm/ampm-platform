"use client";

import { filterChipLabelStyles, filterChipStyles } from "@ampm/ui/styles";

export interface TopicPill {
  readonly value: string;
  readonly label: string;
}

export interface TopicPillsProps {
  /** What the pills choose, for a screen reader: "Filter destinations by region". */
  readonly label: string;
  readonly options: readonly TopicPill[];
  readonly value: string;
  readonly onChange: (value: string) => void;
}

/**
 * The pills that narrow a list on the page, one of them pressed: toggle buttons in a named group, wrapping on a phone.
 *
 *   <TopicPills label="Topic" options={topics} value={topic} onChange={setTopic} />
 */
export function TopicPills({ label, options, value, onChange }: TopicPillsProps) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const isChosen = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isChosen}
            onClick={() => onChange(option.value)}
            className={filterChipStyles({ selected: isChosen })}
          >
            <span className={filterChipLabelStyles({ selected: isChosen })}>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
