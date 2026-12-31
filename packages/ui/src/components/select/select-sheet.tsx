import { useState } from "react";
import { View } from "react-native";

import { useArrowKeys } from "../../hooks/use-arrow-keys";
import { Input } from "../input";
import { Sheet } from "../sheet";
import { Text } from "../text";
import { OptionRow } from "./option-row";

export interface SelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
  /** A second line under the label (a hint, a code), optional. */
  readonly description?: string | undefined;
  readonly disabled?: boolean | undefined;
}

/** The radio group of options, or the empty line when there are none to show. */
function SelectOptions<T extends string>({
  shown,
  value,
  onChoose,
  title,
  empty,
  testID,
}: {
  readonly shown: readonly SelectOption<T>[];
  readonly value: T | null;
  readonly onChoose: (value: T) => void;
  readonly title: string;
  readonly empty: string | null;
  readonly testID: string | undefined;
}) {
  const arrowKeys = useArrowKeys("radio");
  if (empty) {
    return (
      <Text variant="bodySmall" tone="muted" testID={testID ? `${testID}-empty` : undefined}>
        {empty}
      </Text>
    );
  }
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={title}
      className="gap-2"
      {...arrowKeys}
    >
      {shown.map((option) => (
        <OptionRow
          key={option.value}
          label={option.label}
          description={option.description}
          disabled={option.disabled}
          selected={option.value === value}
          onPress={() => onChoose(option.value)}
          testID={testID ? `${testID}-option-${option.value}` : undefined}
        />
      ))}
    </View>
  );
}

export interface SelectSheetProps<T extends string> {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly options: readonly SelectOption<T>[];
  readonly value: T | null;
  readonly onChoose: (value: T) => void;
  readonly searchable: boolean;
  readonly searchLabel: string;
  readonly searchPlaceholder: string;
  readonly emptyLabel: string;
  readonly noMatchesLabel: string;
  readonly testID: string | undefined;
}

/** The option list on a sheet: an optional search box, then the options; the search resets on close. */
export function SelectSheet<T extends string>(props: SelectSheetProps<T>) {
  const { open, title, options, value, searchable, testID } = props;
  const [query, setQuery] = useState("");
  const close = (): void => {
    setQuery("");
    props.onClose();
  };
  const choose = (next: T): void => {
    setQuery("");
    props.onChoose(next);
  };
  const trimmed = query.trim().toLowerCase();
  const shown = trimmed
    ? options.filter((option) => option.label.toLowerCase().includes(trimmed))
    : options;
  const empty =
    options.length === 0 ? props.emptyLabel : shown.length === 0 ? props.noMatchesLabel : null;
  return (
    <Sheet
      open={open}
      onClose={close}
      title={title}
      testID={testID ? `${testID}-sheet` : undefined}
    >
      {searchable ? (
        <Input
          label={props.searchLabel}
          leadingIcon="search"
          placeholder={props.searchPlaceholder}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          autoCapitalize="none"
          testID={testID ? `${testID}-search` : undefined}
        />
      ) : null}
      <SelectOptions
        shown={shown}
        value={value}
        onChoose={choose}
        title={title}
        empty={empty}
        testID={testID}
      />
    </Sheet>
  );
}
