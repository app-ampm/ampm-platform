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
import type { FunctionColour } from "../function-bar";
import { Icon, type IconName } from "../icon";
import { Text } from "../text";
import {
  filterChipCountStyles,
  filterChipLabelStyles,
  filterChipStyles,
  filterChipTargetStyles,
  functionChipInk,
  functionChipStyles,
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
  /**
   * The wedding function the chip stands for. It is chosen as any other: its name says which it is.
   */
  readonly of?: FunctionColour | undefined;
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
  readonly of: FunctionColour | undefined;
  readonly icon: IconName | undefined;
  readonly iconFilled: boolean;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly testID: string | undefined;
}

/** The ink of the label and the icon on the pill's fill. */
function chipInk({ of, selected, disabled }: PillProps): string {
  if (disabled) return "text-muted";
  if (!selected) return "text-primary";
  if (of) return functionChipInk[of];
  return "text-highlight-ink";
}

/** The visible pill; the pressable around it takes focus, hover and press. */
function ChipPill(pill: PillProps) {
  const { label, count, kind, of, selected, disabled, testID } = pill;
  const look = { kind, selected, disabled };
  const icon = pill.icon ?? (kind === "filter" && selected ? "check" : undefined);
  return (
    <View
      className={cn(
        filterChipStyles({ ...look, nested: true }),
        of && !disabled && functionChipStyles({ kind, of, selected }),
      )}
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
        className={cn(filterChipLabelStyles(look), of && chipInk(pill))}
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
 *   <FilterChip kind="filter" of="sangeet" label="Sangeet" selected={hasSangeet} onPress={toggle} />
 *   <FilterChip of="haldi" label="Haldi" selected={isOpen} onPress={openHaldi} />
 */
export const FilterChip: ForwardRefExoticComponent<
  FilterChipProps & RefAttributes<ComponentRef<typeof Pressable>>
> = forwardRef<ComponentRef<typeof Pressable>, FilterChipProps>(function FilterChip(
  {
    label,
    kind = "view",
    of,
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
      <ChipPill {...{ label, count, kind, of, icon, iconFilled, selected, disabled, testID }} />
    </Pressable>
  );
});
