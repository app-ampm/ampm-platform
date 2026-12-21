import { Toggle } from "@ampm/ui";

import { useWebsiteLock } from "./use-website-switch";

export interface HotelWebsiteFieldProps {
  readonly value: boolean;
  readonly onChange: (value: boolean) => void;
  /** The hotel being edited and whether it is on the website now; null for a new one, which has no photos. */
  readonly hotel: { readonly id: string; readonly publicShowcase: boolean } | null;
}

/** The switch once the hotel exists: locked until its photos are cleared (`useWebsiteLock`). */
function SavedHotelField({
  value,
  onChange,
  hotel,
}: HotelWebsiteFieldProps & { readonly hotel: NonNullable<HotelWebsiteFieldProps["hotel"]> }) {
  const lock = useWebsiteLock(hotel.id, hotel.publicShowcase);
  return (
    <Toggle
      label="Show it on the website"
      description={lock.note}
      value={value}
      disabled={lock.isLocked}
      onValueChange={onChange}
      testID="hotel-showcase"
    />
  );
}

/**
 * The hotel editor's website switch, under the same lock as the record's own (Admin-Hotels): a hotel goes
 * on the website only once its photos are cleared, so a new one waits for its photos. Reads the hotel's
 * photos, so mount it only while the editor is open.
 *
 *   <HotelWebsiteField value={draft.publicShowcase} onChange={(publicShowcase) => patch({ publicShowcase })} hotel={hotel} />
 */
export function HotelWebsiteField({ value, onChange, hotel }: HotelWebsiteFieldProps) {
  if (hotel) return <SavedHotelField value={value} onChange={onChange} hotel={hotel} />;
  return (
    <Toggle
      label="Show it on the website"
      description="Add the hotel and its photos first."
      value={value}
      disabled
      onValueChange={onChange}
      testID="hotel-showcase"
    />
  );
}
