import { useRouter } from "expo-router";
import { useState } from "react";

import { countWord, HOTEL_COMPARE_MAX, HOTEL_COMPARE_MIN, type SavedHotelView } from "@ampm/core";

export interface SavedPicks {
  readonly picked: readonly string[];
  readonly isPicked: (hotelId: string) => boolean;
  /** Whether another hotel still fits beside those picked. */
  readonly hasRoom: boolean;
  readonly toggle: (hotelId: string) => void;
  /** "Compare all three", "Compare two"; "Compare" while too few are picked. */
  readonly label: string;
  readonly canOpen: boolean;
  readonly open: () => void;
}

function pickLabel(picked: number, saved: number): string {
  if (picked < HOTEL_COMPARE_MIN) return "Compare";
  if (picked < saved) return `Compare ${countWord(picked)}`;
  return picked === HOTEL_COMPARE_MIN ? "Compare both" : `Compare all ${countWord(picked)}`;
}

/**
 * Which saved hotels stand side by side (ASaved): the first four at the start, so that comparing them is one press, then
 * whichever the client takes out or puts in.
 */
export function useSavedPicks(saved: readonly SavedHotelView[]): SavedPicks {
  const router = useRouter();
  const [chosen, setChosen] = useState<readonly string[] | null>(null);
  const ids = saved.map(({ hotel }) => hotel.id);
  // A hotel taken off the list is no longer among the picks.
  const picked = (chosen ?? ids.slice(0, HOTEL_COMPARE_MAX)).filter((id) => ids.includes(id));
  const canOpen = picked.length >= HOTEL_COMPARE_MIN;
  return {
    picked,
    isPicked: (hotelId) => picked.includes(hotelId),
    hasRoom: picked.length < HOTEL_COMPARE_MAX,
    toggle: (hotelId) =>
      setChosen(
        picked.includes(hotelId) ? picked.filter((id) => id !== hotelId) : [...picked, hotelId],
      ),
    label: pickLabel(picked.length, saved.length),
    canOpen,
    open: () => {
      if (canOpen) router.push({ pathname: "/hotels/compare", params: { ids: picked.join(",") } });
    },
  };
}
