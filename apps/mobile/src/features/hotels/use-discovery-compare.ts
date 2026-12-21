import { useSaveHotels } from "@ampm/api-client";
import { useToast } from "@ampm/ui";

import { useHotelCompareSelection, type HotelCompareSelection } from "./hotel-compare-select";

/**
 * Discovery's compare mode (B12b): the shared 2 to 4 pick, but a picked hotel is saved before the compare
 * opens, because the compare endpoint returns only saved hotels. A failed save keeps the picks and tells
 * the user, so the compare never opens missing a column.
 */
export function useDiscoveryCompare(): HotelCompareSelection {
  const saveHotels = useSaveHotels();
  const toast = useToast();
  return useHotelCompareSelection(async (ids) => {
    try {
      await saveHotels.mutateAsync(ids);
    } catch (error) {
      toast.show({ title: "Could not add those hotels to compare", tone: "danger" });
      throw error;
    }
  });
}
