/*
 * The Invite a new hotel sheet's words for the proposed hotel (D-188 §7, D-192), in one place: the
 * website field, optional since D-192 and called the hotel website so it is never mistaken for AMPM's own
 * page address (a destination's "Web address"), the place, optional since D-281, and the warning of a
 * live invite of the same name.
 */

export const inviteHotelCopy = {
  websiteLabel: "Hotel website",
  websiteHelp:
    "You can leave it out. With it, we can tell whether the hotel is already asked or in our list.",
  websitePlaceholder: "e.g. https://www.hotel.example",
  /** The place is optional (D-281): the hotel gives its city, and the reviewer chooses the place then. */
  placeHelp:
    "Leave it if the city isn’t in the list. The hotel tells us its city, and you choose the place when its form comes back.",
  placeNone: "Not sure yet",
  /** A live invite that names no place yet. */
  noPlaceYet: "No place chosen yet",
  /** Under the warning: a name is not proof, so the warning never blocks. */
  liveRequestsNote: "Two hotels can share a name. Check it, then send this one if it is another.",
  testRequest: "A test",
} as const;

/**
 * The warning's heading: how many live invites have the name typed, and where when they all name the same
 * place (null when they do not, or name none yet: D-281).
 *
 * @example
 * liveRequestsHeading(1, "Jaisalmer"); // "1 form out now already has this name in Jaisalmer"
 * liveRequestsHeading(2, null); // "2 forms out now already have this name"
 */
export function liveRequestsHeading(count: number, destinationName: string | null): string {
  const invites =
    count === 1 ? "1 form out now already has" : `${count} forms out now already have`;
  return destinationName === null
    ? `${invites} this name`
    : `${invites} this name in ${destinationName}`;
}

/**
 * The one place every live invite names, or null when they name different places or one names none.
 *
 * @example
 * sharedPlace([{ destinationName: "Jaipur" }, { destinationName: null }]); // null
 */
export function sharedPlace(
  requests: readonly { readonly destinationName: string | null }[],
): string | null {
  const places = new Set(requests.map((request) => request.destinationName));
  const [only] = [...places];
  return places.size === 1 && only !== undefined ? only : null;
}
