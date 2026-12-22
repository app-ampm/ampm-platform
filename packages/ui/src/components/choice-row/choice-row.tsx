import {
  forwardRef,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { Pressable, View } from "react-native";

import { cn } from "../../lib/cn";
import { Icon, type IconName } from "../icon";
import { pagePress, type PageHref } from "../link/page-press";
import { Text } from "../text";
import { choiceRowStyles, choiceRowWellStyles, type ChoiceRowLook } from "./choice-row.styles";

export interface ChoiceRowProps {
  readonly icon: IconName;
  /** What is chosen: "Place", "Dates", "Guests". */
  readonly label: string;
  /** What it is now: "Udaipur", "12–14 Feb 2027". */
  readonly value: string;
  /** Opens the way to change it: a sheet of options, or the page that holds it. */
  readonly onPress: () => void;
  /** The page it opens, where it opens one: a real link in a browser. */
  readonly href?: PageHref | undefined;
  /** `row` (default) in a phone's card, `bar` as one field of a desk's search bar. */
  readonly look?: ChoiceRowLook | undefined;
  /** Whether the sheet it opens is open, for screen readers. */
  readonly expanded?: boolean | undefined;
  readonly accessibilityHint?: string | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

function ChoiceText({ label, value, look }: Pick<ChoiceRowProps, "label" | "value" | "look">) {
  const isBar = look === "bar";
  return (
    <View className="min-w-0 flex-1">
      <Text
        variant="caption"
        weight={isBar ? "semibold" : "medium"}
        className={isBar ? "text-sm lg:text-sm" : "text-xs lg:text-xs"}
      >
        {label}
      </Text>
      <Text
        variant="subheading"
        weight={isBar ? "extrabold" : "bold"}
        accessibilityRole="none"
        numberOfLines={1}
        className={isBar ? "text-lg" : "text-base"}
      >
        {value}
      </Text>
    </View>
  );
}

/**
 * One choice of a search, shown as what it is over what was chosen, and pressed to change it. A sheet of
 * options is `Select` with the same `look`; on its own it opens whatever the caller opens (the page that
 * holds the wedding's dates).
 *
 *   <ChoiceRow icon="calendar" label="Dates" value="12–14 Feb 2027" onPress={openDates} />
 *   <ChoiceRow look="bar" icon="map-pin" label="Place" value="Udaipur" onPress={openPlaces} />
 */
export const ChoiceRow: ForwardRefExoticComponent<
  ChoiceRowProps & RefAttributes<ComponentRef<typeof Pressable>>
> = forwardRef<ComponentRef<typeof Pressable>, ChoiceRowProps>(function ChoiceRow(
  { icon, label, value, onPress, href, look = "row", expanded, className, ...rest },
  ref,
) {
  return (
    <Pressable
      ref={ref}
      accessibilityLabel={`${label}: ${value}`}
      {...(expanded === undefined ? {} : { accessibilityState: { expanded } })}
      {...pagePress({ href, onPress })}
      className={cn(choiceRowStyles({ look }), className)}
      {...rest}
    >
      {look === "bar" ? (
        <Icon name={icon} tone="highlight" />
      ) : (
        <View className={choiceRowWellStyles}>
          <Icon name={icon} size="sm" />
        </View>
      )}
      <ChoiceText label={label} value={value} look={look} />
      {look === "row" ? <Icon name="chevron-right" size="sm" /> : null}
    </Pressable>
  );
});
