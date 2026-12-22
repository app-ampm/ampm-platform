/**
 * The most guests a venue takes: seated at round tables or standing, whichever is more; null when the
 * hotel gave neither. Theatre rows do not count, as they say nothing of a wedding. It is the count behind
 * the API's capacity range and the search's guest filter, so a page that uses it never disagrees with them.
 *
 * @example
 * mostVenueGuests({ capacityBanquet: 300, capacityReception: 420 }); // 420
 */
export function mostVenueGuests(venue: {
  readonly capacityBanquet: number | null;
  readonly capacityReception: number | null;
}): number | null {
  const counts = [venue.capacityBanquet, venue.capacityReception].filter(
    (count): count is number => count !== null,
  );
  return counts.length > 0 ? Math.max(...counts) : null;
}
