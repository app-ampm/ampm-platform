import type { WeddingProjectStaffView } from "@ampm/core";

import { useMayOnWedding } from "./use-wedding-permissions";

const PLACES = "projects.project_hotels_external_venues";

export interface WeddingPlacesPermissions {
  /** Whether the wedding has a Hotels tab for them. */
  readonly canOpen: boolean;
  /** Put a hotel or a venue on the wedding, say what a hotel is to it, and take either off. */
  readonly canChoose: boolean;
  /** Change a venue's details, which someone who may not choose the places still may. */
  readonly canEditVenues: boolean;
}

/**
 * What the person may do with where a wedding happens (permission-matrix §5.5, one row for its hotels and
 * the venues outside them). A closed wedding's places stay as they were. The server decides.
 *
 *   const { canOpen, canChoose } = useWeddingPlacesPermissions(wedding);
 */
export function useWeddingPlacesPermissions(
  wedding: WeddingProjectStaffView,
): WeddingPlacesPermissions {
  const mayOn = useMayOnWedding();
  const may = (key: string): boolean => mayOn(key)(wedding);
  const isOpen = wedding.status !== "closed";
  return {
    canOpen: may(`${PLACES}.read`),
    canChoose: isOpen && may(`${PLACES}.create`),
    canEditVenues: isOpen && may(`${PLACES}.update`),
  };
}
