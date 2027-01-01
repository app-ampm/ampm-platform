import {
  forwardRef,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { Pressable, View, type PressableProps } from "react-native";

import { uiCopy } from "../../copy";
import { useUnsavedField } from "../../hooks/use-unsaved-field";
import { cn } from "../../lib/cn";
import { Icon, type IconName } from "../icon";
import { Text } from "../text";
import {
  filterChipCountStyles,
  filterChipLabelStyles,
  filterChipStyles,
  filterChipTargetStyles,
  type FilterChipKind,
} from "./filter-chip.styles";

export interface FilterChipProps extends Omit<PressableProps, "children" | "disabled" | "style"> {
  /** The choice's name: "Needs you", "Lake view", "300+". */
  readonly label: string;
  /**
   * `view` (default) is one way to look at a list, of several. `filter` is one of several that
   * can be on at once, and shows a tick. On, both are brown with a gold line.
   */
  readonly kind?: FilterChipKind | undefined;
  readonly selected?: boolean | undefined;
  readonly icon?: IconName | undefined;
  /** A heart that is on. */
  readonly iconFilled?: boolean | undefined;
  /** A number after the label, quieter than it: "Old rates 27". */
  readonly count?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string;
}

interface PillProps {
  readonly label: string;
  readonly count: number | undefined;
  readonly kind: FilterChipKind;
  readonly icon: IconName | undefined;
  readonly iconFilled: boolean;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly testID: string | undefined;
}

/** The ink of the label and the icon on the pill's fill. */
function chipInk({ selected, disabled }: PillProps): string {
  if (disabled) return "text-muted";
  return selected ? "text-highlight-ink" : "text-primary";
}

/** The visible pill; the pressable around it takes focus, hover and press. */
function ChipPill(pill: PillProps) {
  const { label, count, kind, selected, disabled, testID } = pill;
  const look = { kind, selected, disabled };
  const icon = pill.icon ?? (kind === "filter" && selected ? "check" : undefined);
  return (
    <View
      className={filterChipStyles({ ...look, nested: true })}
      testID={testID ? `${testID}-pill` : undefined}
    >
      {icon ? (
        <Icon
          name={icon}
          size="sm"
          tone="inherit"
          filled={pill.iconFilled}
          className={chipInk(pill)}
        />
      ) : null}
      <Text
        variant="label"
        tone="inherit"
        numberOfLines={1}
        className={filterChipLabelStyles(look)}
      >
        {label}
      </Text>
      {count === undefined ? null : (
        <Text variant="data" tone="inherit" className={filterChipCountStyles({ kind, selected })}>
          {String(count)}
        </Text>
      )}
    </View>
  );
}

/**
 * A choice pill over a list. It reads as a button with a selected state (a toggle button on the web);
 * the screen owns which are on. A horizontal ScrollView of chips clips at its edges, so give its content
 * 4 above and below (`py-1`). States: default, hover (web), pressed, focus-visible (the ring), selected,
 * disabled.
 *
 *   <FilterChip label="Old rates" count={27} selected={view === "old"} onPress={() => setView("old")} />
 *   <FilterChip kind="filter" label="Lake view" selected={lakeView} onPress={toggleLakeView} />
 */
export const FilterChip: ForwardRefExoticComponent<
  FilterChipProps & RefAttributes<ComponentRef<typeof Pressable>>
> = forwardRef<ComponentRef<typeof Pressable>, FilterChipProps>(function FilterChip(
  {
    label,
    kind = "view",
    selected = false,
    icon,
    iconFilled = false,
    count,
    disabled = false,
    className,
    accessibilityLabel,
    testID,
    onPress,
    ...rest
  },
  ref,
) {
  const press = useUnsavedField(selected, onPress);
  const spoken = count === undefined ? label : uiCopy.filterChip.spokenWithCount(label, count);
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? spoken}
      accessibilityState={{ selected, disabled }}
      // react-native-web drops accessibilityState: aria-pressed makes it a toggle in the browser.
      aria-pressed={selected}
      disabled={disabled}
      className={cn(filterChipTargetStyles({ kind, disabled }), className)}
      testID={testID}
      onPress={press}
      {...rest}
    >
      <ChipPill {...{ label, count, kind, icon, iconFilled, selected, disabled, testID }} />
    </Pressable>
  );
});
