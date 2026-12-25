import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import {
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  Text,
  type PressTarget,
} from "@ampm/ui";

import { HotelThumb } from "./hotel-name-cell";

export interface HotelPhoneRowProps {
  readonly hotelId: string;
  /** Where the hotel is, which picks its drawing. */
  readonly place: string | null;
  readonly name: string;
  /** Under the name: where it is, and what the list is about. */
  readonly detail: string | undefined;
  /** How it stands. */
  readonly standing: string;
  /** The standing is something to see to. */
  readonly isAlert?: boolean | undefined;
  readonly trailing?: ReactNode;
  /** The page it opens, or what it does here. */
  readonly press: PressTarget;
  /** What a screen reader hears for the row. */
  readonly label: string;
  readonly isFirst: boolean;
  readonly testID: string;
}

/**
 * A hotel in a phone's list, in the team's new look: its place's drawing, its name, where it is, and how it stands.
 *
 *   <HotelPhoneRow hotelId={id} place="Udaipur" name="Raj Niwas Palace" detail="Udaipur, 80 rooms"
 *     standing="Checked 3 days ago" press={linkTo(id)} label="Raj Niwas Palace, active" isFirst testID="hotel-row" />
 */
export function HotelPhoneRow(props: HotelPhoneRowProps) {
  const { hotelId, place, name, detail, standing, isAlert, trailing, press, label } = props;
  return (
    <Pressable
      accessibilityLabel={label}
      {...pagePress(press)}
      className={cn(
        "flex-row items-center gap-3 py-3",
        !props.isFirst && "border-t border-subtle",
        pressableRowStyles,
        focusRingStyles,
      )}
      testID={props.testID}
    >
      <HotelThumb hotelId={hotelId} place={place} />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="extrabold">{name}</Text>
        {detail ? (
          <Text tone="muted" className="text-sm">
            {detail}
          </Text>
        ) : null}
        <Text
          weight={isAlert ? "bold" : "medium"}
          className={cn("text-sm", isAlert && "text-alert")}
        >
          {standing}
        </Text>
      </View>
      {trailing}
    </Pressable>
  );
}
