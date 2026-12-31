import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn, focusRingStyles, Text, useArrowKeys } from "@ampm/ui";

export interface ChoiceRow<Value extends string> {
  readonly value: Value;
  readonly title: string;
  /** What it means, or what tells it apart from another of its name. */
  readonly detail?: string | undefined;
  readonly testID?: string | undefined;
}

export interface ChoiceRowsProps<Value extends string> {
  /** The question over them. */
  readonly label: string;
  readonly rows: readonly ChoiceRow<Value>[];
  /** Null while nothing is chosen. */
  readonly value: Value | null;
  readonly onChange: (value: Value) => void;
  /** Under the last of them, inside the same rules: another way to answer, which chooses none of these. */
  readonly children?: ReactNode;
  readonly testID?: string | undefined;
}

/** A ring, solid with a small eye once it is the one. */
function Dot({ isOn }: { readonly isOn: boolean }) {
  return (
    <View
      className={cn(
        "h-5 w-5 items-center justify-center rounded-full border-1.5",
        isOn ? "border-primary bg-primary" : "border-strong",
      )}
    >
      {isOn ? <View className="h-2 w-2 rounded-full bg-surface" /> : null}
    </View>
  );
}

interface RowProps {
  readonly row: ChoiceRow<string>;
  readonly isOn: boolean;
  readonly onPress: () => void;
}

function Choice({ row: { title, detail, testID }, isOn, onPress }: RowProps) {
  return (
    <Pressable
      role="radio"
      aria-checked={isOn}
      accessibilityLabel={[title, detail].filter(Boolean).join(". ")}
      onPress={onPress}
      className={cn(
        "min-h-15 flex-row items-center gap-3.5 border-t border-subtle py-2.5 active:opacity-70",
        focusRingStyles,
      )}
      testID={testID}
    >
      <Dot isOn={isOn} />
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {title}
        </Text>
        {detail ? (
          <Text tone="muted" className="text-sm">
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * A question with a few answers, a ruled row each, of which one is chosen (ACalls, AGuestHelp). A keyboard has one stop
 * for them, and the arrows go between.
 *
 *   <ChoiceRows label="Are they coming?" rows={choices} value={coming} onChange={setComing} />
 */
export function ChoiceRows<Value extends string>(props: ChoiceRowsProps<Value>) {
  const { label, rows, value, onChange, children, testID } = props;
  const arrowKeys = useArrowKeys("radio");
  return (
    <View className="gap-2.5" testID={testID}>
      <Text variant="subheading" accessibilityRole="header">
        {label}
      </Text>
      <View className="border-b border-subtle">
        {rows.length > 0 ? (
          <View role="radiogroup" aria-label={label} {...arrowKeys}>
            {rows.map((row) => (
              <Choice
                key={row.value}
                row={row}
                isOn={row.value === value}
                onPress={() => onChange(row.value)}
              />
            ))}
          </View>
        ) : null}
        {children}
      </View>
    </View>
  );
}
