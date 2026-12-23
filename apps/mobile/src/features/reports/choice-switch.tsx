import { SegmentedControl, useLayoutAt } from "@ampm/ui";

export interface Choice<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface ChoiceSwitchProps<T extends string> {
  /** What is chosen between, for a screen reader: "Which weddings". */
  readonly label: string;
  readonly choices: readonly Choice<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly testID: string;
}

/**
 * One choice of a few over a report, tighter on a phone. It scrolls sideways once it is too wide, up to a desk's width.
 *
 *   <ChoiceSwitch label="Which weddings" choices={WEDDINGS} value="current" onChange={setWeddings} testID="…" />
 */
export function ChoiceSwitch<T extends string>(props: ChoiceSwitchProps<T>) {
  const { label, choices, value, onChange, testID } = props;
  const isPhone = !useLayoutAt("md");
  const isNarrow = !useLayoutAt("lg");
  return (
    <SegmentedControl
      size={isPhone ? "sm" : "md"}
      scrollable={isNarrow}
      options={choices.map((choice) => ({ value: choice.value, label: choice.label }))}
      value={value}
      onChange={(next) => {
        const choice = choices.find((each) => each.value === next);
        if (choice) onChange(choice.value);
      }}
      accessibilityLabel={label}
      testID={testID}
    />
  );
}
