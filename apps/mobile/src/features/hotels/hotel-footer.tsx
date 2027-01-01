import { View } from "react-native";

import type { HotelDetailView } from "@ampm/core";
import { cn, useLargeText } from "@ampm/ui";

import {
  AskAboutDatesButton,
  CompareButton,
  SaveButton,
  type HotelPagePermissions,
} from "./hotel-actions";

export interface HotelFooterProps {
  readonly hotel: HotelDetailView;
  readonly permissions: HotelPagePermissions;
  /** "Ask about 19 to 21 Nov". */
  readonly askLabel: string;
  /** Their enquiry to this hotel, which the button opens once there is one. */
  readonly enquiryId?: string | null | undefined;
}

/**
 * The bar that stays at the foot of the hotel's phone page (AmHotel): the page's one gold button, asking about the dates,
 * or the save for an account that may only keep a list, and beside it the way to the hotels side by side.
 */
export function HotelFooter({ hotel, permissions, askLabel, enquiryId }: HotelFooterProps) {
  const { canRequest, canSave } = permissions;
  // Large text: one button under the other, each with the whole width, so its label is said whole.
  const isStacked = useLargeText();
  const button = isStacked ? "self-stretch" : "flex-1";
  return (
    <View className={cn("gap-2.5", isStacked ? "flex-col-reverse" : "flex-row items-center")}>
      {canSave ? <CompareButton hotel={hotel} isShort /> : null}
      {canRequest ? (
        <AskAboutDatesButton
          hotel={hotel}
          label={askLabel}
          enquiryId={enquiryId}
          className={cn("px-3", button)}
        />
      ) : canSave ? (
        <SaveButton hotel={hotel} className={button} />
      ) : null}
    </View>
  );
}
