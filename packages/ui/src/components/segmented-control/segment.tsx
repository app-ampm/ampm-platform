import { Pressable, View, type KeyUpEvent, type LayoutChangeEvent } from "react-native";

import { uiCopy } from "../../copy";
import { spacePress } from "../../lib/space-press";
import { Text } from "../text";
import {
  segmentLabelStyles,
  segmentStyles,
  segmentTargetStyles,
  type SegmentedControlSize,
  type SegmentedControlVariant,
} from "./segmented-control.styles";
import type { SegmentedControlOption } from "./segmented-control.types";

export interface SegmentProps {
  readonly option: SegmentedControlOption;
  readonly selected: boolean;
  /** True once the sliding pill paints the selected segment; until then the segment paints itself. */
  readonly indicator: boolean;
  readonly size: SegmentedControlSize;
  readonly variant: SegmentedControlVariant;
  readonly fullWidth: boolean;
  readonly onChange: (value: string) => void;
  readonly onLayout: (event: LayoutChangeEvent) => void;
  /** The Tab key moved here: a pointer that presses a segment does not count. */
  readonly onKeyboardReach: () => void;
  readonly testID: string | undefined;
}

type PillProps = Pick<
  SegmentProps,
  "option" | "selected" | "indicator" | "size" | "variant" | "fullWidth" | "testID"
>;

/** The visible pill and its label; the pressable around it takes focus, hover and press. */
function SegmentPill({ option, selected, indicator, size, variant, fullWidth, testID }: PillProps) {
  const disabled = option.disabled === true;
  const { label, badge } = option;
  return (
    <View
      className={segmentStyles({
        size,
        variant,
        selected,
        indicator,
        disabled,
        fullWidth,
        nested: true,
      })}
      testID={testID ? `${testID}-pill` : undefined}
    >
      <Text
        variant="label"
        tone="inherit"
        numberOfLines={1}
        className={segmentLabelStyles({
          state: selected ? "selected" : disabled ? "disabled" : "default",
          variant,
          size,
        })}
      >
        {badge === undefined ? label : uiCopy.segmentedControl.withBadge(label, badge)}
      </Text>
    </View>
  );
}

/**
 * One segment: a tab with its selected state, a 44px target around the visible pill, and Space as well
 * as Enter on the web. aria-selected and aria-disabled rather than accessibilityState: React Native maps
 * them to the native state, and react-native-web (which drops accessibilityState) writes them for the
 * browser. Internal to the SegmentedControl.
 */
export function Segment({
  option,
  size,
  fullWidth,
  onChange,
  onLayout,
  onKeyboardReach,
  ...pill
}: SegmentProps) {
  const disabled = option.disabled === true;
  const { label, badge } = option;
  const select = () => {
    if (!pill.selected) onChange(option.value);
  };
  const space = spacePress(disabled ? undefined : select);
  // Tab goes down on the element it leaves and comes up on the one it reaches.
  const onKeyUp = (event: KeyUpEvent) => {
    space.onKeyUp?.(event);
    if (event.nativeEvent.key === "Tab") onKeyboardReach();
  };
  return (
    <Pressable
      accessibilityRole="tab"
      aria-selected={pill.selected}
      aria-disabled={disabled}
      accessibilityLabel={
        badge === undefined ? label : uiCopy.segmentedControl.withBadge(label, badge)
      }
      {...space}
      onKeyUp={onKeyUp}
      disabled={disabled}
      onPress={select}
      onLayout={onLayout}
      className={segmentTargetStyles({ size, disabled, fullWidth })}
      testID={pill.testID}
    >
      <SegmentPill option={option} size={size} fullWidth={fullWidth} {...pill} />
    </Pressable>
  );
}
