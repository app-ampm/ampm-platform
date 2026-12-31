import {
  forwardRef,
  type ComponentRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
} from "react";
import { Pressable } from "react-native";

import { cn } from "../../lib/cn";
import { pagePress, type PageHref } from "../link/page-press";
import { Text } from "../text";
import { choiceRowStyles, type ChoiceRowLook } from "./choice-row.styles";

export interface ChoiceRowProps {
  /** What is chosen: "Where", "Nights", "Guests". */
  readonly label: string;
  /** What it is now: "Udaipur", "12 to 14 February 2027". */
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

/**
 * One choice of a search, shown as what it is over what was chosen, and pressed to change it. A sheet of
 * options is `Select` with the same `look`; on its own it opens whatever the caller opens (the page that
 * holds the wedding's dates).
 *
 *   <ChoiceRow label="Nights" value="12 to 14 February 2027" onPress={openDates} />
 *   <ChoiceRow look="bar" label="Where" value="Udaipur" onPress={openPlaces} />
 */
export const ChoiceRow: ForwardRefExoticComponent<
  ChoiceRowProps & RefAttributes<ComponentRef<typeof Pressable>>
> = forwardRef<ComponentRef<typeof Pressable>, ChoiceRowProps>(function ChoiceRow(
  { label, value, onPress, href, look = "row", expanded, className, ...rest },
  ref,
) {
  return (
    <Pressable
      ref={ref}
      accessibilityLabel={`${label}: ${value}`}
      aria-expanded={expanded}
      {...pagePress({ href, onPress })}
      className={cn(choiceRowStyles({ look }), className)}
      {...rest}
    >
      <Text variant="caption" tone="muted" className="lg:text-xs">
        {label}
      </Text>
      <Text weight="semibold" tone="primary" numberOfLines={2} className="text-base">
        {value}
      </Text>
    </Pressable>
  );
});
