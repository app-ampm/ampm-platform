import { PhoneRow, type PhoneRowProps } from "@/components/phone-row";

import { HotelThumb } from "./hotel-name-cell";

export interface HotelPhoneRowProps extends Omit<PhoneRowProps, "leading" | "title"> {
  readonly name: string;
}

/**
 * A hotel in a phone's list, in the team's new look: its first letter, its name, where it is, and how it stands.
 *
 *   <HotelPhoneRow name="Raj Niwas Palace" detail="Udaipur, 80 rooms"
 *     standing="Checked 3 days ago" press={linkTo(id)} label="Raj Niwas Palace, active" isFirst testID="hotel-row" />
 */
export function HotelPhoneRow({ name, ...row }: HotelPhoneRowProps) {
  return <PhoneRow {...row} title={name} leading={<HotelThumb name={name} />} />;
}
