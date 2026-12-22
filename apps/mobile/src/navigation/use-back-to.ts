import { useRouter, type Href } from "expo-router";

/**
 * The way back of a page that opens over another: to the page it was opened from, or, opened by its
 * address with nothing behind it, to the page it belongs to.
 *
 *   const back = useBackTo({ pathname: "/hotels-admin/[hotelId]/details", params: { hotelId } });
 *   <ScreenHeader title="Edit" onBack={back} backLabel="Back to the hotel" />
 */
export function useBackTo(home: Href): () => void {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace(home));
}
