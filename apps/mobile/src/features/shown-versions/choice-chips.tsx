import { View } from "react-native";

import { FilterChip, ScrollRow, useArrowKeys } from "@ampm/ui";

export interface ChipChoice<V extends string> {
  readonly value: V;
  readonly label: string;
  /** What a screen reader says of it, where that is more than its name. */
  readonly spoken?: string | undefined;
  readonly testID?: string | undefined;
}

export interface ChoiceChipsProps<V extends string> {
  /** What is chosen: "Versions". */
  readonly label: string;
  readonly options: readonly ChipChoice<V>[];
  readonly value: V;
  readonly onChange: (value: V) => void;
  /** One line that scrolls to a phone's edges, for as many as may be; otherwise they go on under each other. */
  readonly isLine?: boolean | undefined;
  readonly testID?: string | undefined;
}

/**
 * A few chips of which one is on, brown with a gold line (AApprovals' versions, ADesigns' functions, AInvites' sides). The
 * group is one stop of the Tab key.
 *
 *   <ChoiceChips label="Versions" options={options} value={version.id} onChange={choose} />
 */
export function ChoiceChips<V extends string>(props: ChoiceChipsProps<V>) {
  const { label, options, value, onChange, isLine = false, testID } = props;
  const arrowKeys = useArrowKeys("radio");
  const chips = options.map((option) => {
    const isOn = option.value === value;
    return (
      <FilterChip
        key={option.value}
        role="radio"
        aria-checked={isOn}
        // One of a few rather than a switch: a browser would say "pressed" as well.
        aria-pressed={undefined}
        label={option.label}
        accessibilityLabel={option.spoken ?? option.label}
        selected={isOn}
        onPress={() => onChange(option.value)}
        testID={option.testID}
      />
    );
  });
  return (
    <View role="radiogroup" aria-label={label} testID={testID} {...arrowKeys}>
      {isLine ? (
        <ScrollRow bleeds>{chips}</ScrollRow>
      ) : (
        <View className="flex-row flex-wrap gap-2">{chips}</View>
      )}
    </View>
  );
}
