import { useState } from "react";
import { View } from "react-native";

import { isIsoDate } from "@ampm/core";

import { uiCopy } from "../../copy";
import { useArrowKeys } from "../../hooks/use-arrow-keys";
import { Button } from "../button";
import { DateInput } from "../date-input";
import { Stack } from "../layout";
import { OptionRow } from "../select/option-row";
import { Sheet } from "../sheet";
import { Text } from "../text";
import { matchPreset, rangeForPreset, type DateRange, type DateRangePreset } from "./date-range";

/** The custom from/to entry; it lives inside the sheet, so it reseeds from `value` on every open. */
function CustomRange(props: {
  readonly value: DateRange;
  readonly earliest: string | undefined;
  readonly onApply: (range: DateRange) => void;
  readonly testID: string | undefined;
}) {
  const [from, setFrom] = useState(props.value.from ?? "");
  const [to, setTo] = useState(props.value.to ?? "");
  const fromValid = from === "" || isIsoDate(from);
  const toValid = to === "" || isIsoDate(to);
  const ordered = from === "" || to === "" || from <= to;
  const canApply = (from !== "" || to !== "") && fromValid && toValid && ordered;
  const id = (suffix: string): string | undefined =>
    props.testID ? `${props.testID}-${suffix}` : undefined;
  return (
    <Stack gap={2}>
      <Text variant="heading" className="pt-2">
        {uiCopy.dateRange.custom}
      </Text>
      <DateInput
        label={uiCopy.dateRange.from}
        value={from}
        onChange={setFrom}
        earliest={props.earliest}
        errorText={fromValid ? undefined : uiCopy.dateRange.invalidDate}
        testID={id("from")}
      />
      <DateInput
        label={uiCopy.dateRange.to}
        value={to}
        onChange={setTo}
        earliest={from || props.earliest}
        opensAt={from}
        errorText={
          !ordered
            ? uiCopy.dateRange.orderError
            : toValid
              ? undefined
              : uiCopy.dateRange.invalidDate
        }
        testID={id("to")}
      />
      <Button
        variant="secondary"
        size="sm"
        disabled={!canApply}
        onPress={() => props.onApply({ from: from || undefined, to: to || undefined })}
        testID={id("apply")}
      >
        {uiCopy.dateRange.apply}
      </Button>
    </Stack>
  );
}

/** The ranges to choose from, and a day to start and to end on, on a sheet. */
export function DateRangeSheet(props: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly value: DateRange;
  readonly now: number;
  readonly presets: readonly DateRangePreset[];
  readonly earliest: string | undefined;
  readonly onChange: (range: DateRange) => void;
  readonly testID: string | undefined;
}) {
  const choose = (range: DateRange): void => {
    props.onChange(range);
    props.onClose();
  };
  const arrowKeys = useArrowKeys("radio");
  const activeKey = matchPreset(props.value, props.now);
  const id = (suffix: string): string | undefined =>
    props.testID ? `${props.testID}-${suffix}` : undefined;
  return (
    <Sheet
      open={props.open}
      onClose={props.onClose}
      title={props.title}
      asksBeforeClosing={false}
      testID={id("sheet")}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={props.title}
        className="gap-2"
        {...arrowKeys}
      >
        {props.presets.map((preset) => (
          <OptionRow
            key={preset.key}
            label={preset.label}
            selected={preset.key === activeKey}
            onPress={() => choose(rangeForPreset(preset.key, props.now))}
            testID={id(`preset-${preset.key}`)}
          />
        ))}
      </View>
      <CustomRange
        value={props.value}
        earliest={props.earliest}
        onApply={choose}
        testID={props.testID}
      />
    </Sheet>
  );
}
