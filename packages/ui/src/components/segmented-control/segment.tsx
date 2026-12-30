import { Pressable, View, type KeyUpEvent, type LayoutChangeEvent } from "react-native";

import { uiCopy } from "../../copy";
import { pagePress } from "../link/page-press";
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
  /** The segment was pressed while it is the selected one. */
  readonly onReselect?: (() => void) | undefined;
  readonly onLayout: (event: LayoutChangeEvent) => void;
  /** The Tab key or an arrow moved here: a pointer that presses a segment does not count. */
  readonly onKeyboardReach: () => void;
  readonly testID: string | undefined;
}

type PillProps = Pick<
  SegmentProps,
  "option" | "selected" | "indicator" | "size" | "variant" | "fullWidth" | "testID"
>;

/** The keys that move the focus to a segment. */
const MOVES: ReadonlySet<string> = new Set(["Tab", "ArrowLeft", "ArrowRight", "Home", "End"]);

/** "Waiting, 4", or the name alone where there is no count. */
const wordsOf = ({ label, badge }: SegmentedControlOption): string =>
  badge === undefined ? label : uiCopy.segmentedControl.withBadge(label, badge);

/** The visible pill and its label; the pressable around it takes focus, hover and press. */
function SegmentPill({ option, selected, indicator, size, variant, fullWidth, testID }: PillProps) {
  const disabled = option.disabled === true;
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
        {wordsOf(option)}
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
  onReselect,
  onLayout,
  onKeyboardReach,
  ...pill
}: SegmentProps) {
  const disabled = option.disabled === true;
  const select = () => {
    if (pill.selected) onReselect?.();
    else onChange(option.value);
  };
  const space = spacePress(disabled ? undefined : select);
  // A key that moves goes down on the element it leaves and comes up on the one it reaches.
  const onKeyUp = (event: KeyUpEvent) => {
    space.onKeyUp?.(event);
    if (MOVES.has(event.nativeEvent.key)) onKeyboardReach();
  };
  return (
    <Pressable
      {...pagePress({ href: disabled ? undefined : option.href, onPress: select })}
      accessibilityRole="tab"
      aria-selected={pill.selected}
      aria-disabled={disabled}
      accessibilityLabel={wordsOf(option)}
      {...space}
      onKeyUp={onKeyUp}
      disabled={disabled}
      onLayout={onLayout}
      className={segmentTargetStyles({ size, disabled, fullWidth })}
      testID={pill.testID}
    >
      <SegmentPill option={option} size={size} fullWidth={fullWidth} {...pill} />
    </Pressable>
  );
}
