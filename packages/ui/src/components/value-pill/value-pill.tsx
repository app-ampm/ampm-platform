import type { ComponentRef, Ref } from "react";
import { Pressable } from "react-native";

import { cn } from "../../lib/cn";
import { Icon } from "../icon";
import { Text } from "../text";
import { valuePillStyles } from "./value-pill.styles";

export interface ValuePillProps {
  /** What is chosen: "Stage", "With". */
  readonly label: string;
  /** What it is now: "All", "Sameer Sales". */
  readonly value: string;
  /** The value as it is said, where that differs from how it is written. */
  readonly spoken?: string | undefined;
  /** Whether the choice narrows the list. */
  readonly isOn?: boolean | undefined;
  /** Whether the sheet it opens is open. */
  readonly expanded: boolean;
  readonly onPress: () => void;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
  readonly ref?: Ref<ComponentRef<typeof Pressable>> | undefined;
}

/**
 * One choice over a list, its value beside its name, pressed to change it. A sheet of options is `Select`
 * with `look="pill"`, dates are `DateRangeField` with the same; on its own it opens whatever the caller does.
 *
 *   <ValuePill label="Stage" value="All" expanded={isOpen} onPress={openStages} />
 */
export function ValuePill(props: ValuePillProps) {
  const {
    label,
    value,
    spoken = value,
    isOn = false,
    expanded,
    onPress,
    className,
    testID,
  } = props;
  return (
    <Pressable
      ref={props.ref}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${spoken}`}
      // aria-*, not accessibilityState, which react-native-web drops: a browser must hear it too.
      aria-expanded={expanded}
      onPress={onPress}
      className={cn(valuePillStyles({ isOn }), className)}
      testID={testID}
    >
      <Text
        weight="medium"
        tone={isOn ? "onHighlight" : "muted"}
        numberOfLines={1}
        className="shrink-0 text-sm"
      >
        {label}
      </Text>
      <Text
        weight="semibold"
        tone={isOn ? "onHighlight" : "primary"}
        numberOfLines={1}
        className="min-w-0 shrink text-sm"
      >
        {value}
      </Text>
      <Icon name="chevron-down" size="sm" tone={isOn ? "onHighlight" : "muted"} />
    </Pressable>
  );
}
