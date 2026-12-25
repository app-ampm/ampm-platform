import { FilterChip, ScrollRow, Select, useLayoutAt } from "@ampm/ui";

export interface ViewOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface ViewPickProps<T extends string> {
  /** What is chosen, for a screen reader over the chips: "Which plans". */
  readonly label: string;
  readonly views: readonly ViewOption<T>[];
  readonly value: T;
  /** The one the page opens with: any other counts as a choice made. */
  readonly usual: T;
  readonly onChange: (value: T) => void;
  /** Keeps to the one pick on a phone too, for names too long to stand side by side. */
  readonly isPick?: boolean | undefined;
  readonly testID: string;
}

/**
 * Which part of a team list to show, in the team's new look: one "Show" pick at a desk, and on a phone a chip for each,
 * one press away, in a row that moves sideways.
 *
 *   <ViewPick label="Which plans" views={FINANCE_TABS} value={tab} usual="awaiting" onChange={setTab} testID="finance-tab" />
 */
export function ViewPick<T extends string>(props: ViewPickProps<T>) {
  const { label, views, value, usual, onChange, isPick = false, testID } = props;
  const isWide = useLayoutAt("md");
  if (isWide || isPick) {
    return (
      <Select<T>
        look="pill"
        label="Show"
        value={value}
        isOn={value !== usual}
        options={views}
        onChange={onChange}
        sheetTitle={label}
        testID={testID}
      />
    );
  }
  return (
    <ScrollRow bleeds accessibilityLabel={label} testID={testID}>
      {views.map((view) => (
        <FilterChip
          key={view.value}
          label={view.label}
          selected={view.value === value}
          onPress={() => onChange(view.value)}
          testID={`${testID}-${view.value}`}
        />
      ))}
    </ScrollRow>
  );
}
