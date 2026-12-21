import { Linking } from "react-native";

import type { useStaffHotel } from "@ampm/api-client";
import { Button, useToast, type ButtonProps } from "@ampm/ui";

import { telUrl } from "@/lib/contact-links";

type HotelRead = ReturnType<typeof useStaffHotel>["data"];

export interface HotelPhone {
  readonly name: string;
  readonly url: string;
}

/**
 * Who to ring at the hotel: its main contact with a number, else the first with one. The contacts are in
 * the hotel's record only for a reader of them, so without that grant there is nobody to ring.
 */
export function hotelPhone(hotel: HotelRead): HotelPhone | null {
  if (!hotel || !("contacts" in hotel)) return null;
  const mainFirst = [...hotel.contacts].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  for (const { name, phone } of mainFirst) {
    const url = telUrl(phone);
    if (url) return { name, url };
  }
  return null;
}

/**
 * Rings the hotel in the device's own dialler.
 *
 *   {phone ? <CallHotelButton phone={phone} size="lg" /> : null}
 */
export function CallHotelButton({
  phone,
  size,
  className,
}: { readonly phone: HotelPhone } & Pick<ButtonProps, "size" | "className">) {
  const toast = useToast();
  const call = (): void => {
    Linking.openURL(phone.url).catch(() =>
      toast.show({ title: "This device can’t make calls", tone: "danger" }),
    );
  };
  return (
    <Button
      variant="secondary"
      size={size}
      icon="phone"
      className={className}
      accessibilityLabel={`Call the hotel: ${phone.name}`}
      onPress={call}
      testID="enquiry-call-hotel"
    >
      Call the hotel
    </Button>
  );
}
