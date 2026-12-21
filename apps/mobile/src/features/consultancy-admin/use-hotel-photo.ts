import { useHotelMedia, useMediaDownloadUrl } from "@ampm/api-client";

/**
 * The signed address of a hotel's first photo that has passed its scan; null while there is none, while
 * it loads, and for a role that may not read the hotel's media (the caller then shows the place's drawing).
 */
export function useHotelPhoto(hotelId: string): string | null {
  const media = useHotelMedia(hotelId);
  const photo = media.data?.items.find(
    ({ kind, scanStatus }) => kind === "image" && scanStatus === "clean",
  );
  const link = useMediaDownloadUrl(photo?.id ?? "", "web", photo !== undefined);
  return photo && link.data ? link.data.url : null;
}
