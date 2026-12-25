/** One guest's place on a function's list. */
export interface GuestPlace {
  readonly guestId: string;
  readonly functionId: string;
}

/** A place as it is stored; one who was taken off keeps it, and is not invited. */
export interface StoredPlace extends GuestPlace {
  readonly id: string;
  readonly isInvited: boolean;
}

/** The functions guests are to be asked to, and those they are to be taken off. */
export interface WantedPlaces {
  readonly invite: readonly string[];
  readonly takeOff: readonly string[];
}

/** The functions one guest was newly asked to, and taken off. */
interface GuestChange {
  readonly askedTo: readonly string[];
  readonly takenOff: readonly string[];
}

export interface PlaceChanges {
  /** Places nobody had yet. */
  readonly added: readonly GuestPlace[];
  /** Places, by their ids, of those asked back and of those taken off. */
  readonly back: readonly string[];
  readonly off: readonly string[];
  /** Only the guests something changes for. */
  readonly byGuest: ReadonlyMap<string, GuestChange>;
}

/**
 * What has to be written for these guests to stand as wanted: nothing for one who does already.
 *
 * @example
 * placesToChange([asha], { invite: [sangeet], takeOff: [] }, []).added; // [{ guestId: asha, functionId: sangeet }]
 */
export function placesToChange(
  guestIds: readonly string[],
  wanted: WantedPlaces,
  stored: readonly StoredPlace[],
): PlaceChanges {
  const invite = [...new Set(wanted.invite)];
  const takeOff = [...new Set(wanted.takeOff)];
  const places = new Map(stored.map((place) => [`${place.guestId} ${place.functionId}`, place]));
  const placeOf = (guestId: string, functionId: string) => places.get(`${guestId} ${functionId}`);
  const byGuest = new Map(
    guestIds
      .map((id): [string, GuestChange] => [
        id,
        {
          askedTo: invite.filter((functionId) => !placeOf(id, functionId)?.isInvited),
          takenOff: takeOff.filter((functionId) => placeOf(id, functionId)?.isInvited),
        },
      ])
      .filter(([, { askedTo, takenOff }]) => askedTo.length + takenOff.length > 0),
  );
  const each = (which: keyof GuestChange): GuestPlace[] =>
    [...byGuest].flatMap(([guestId, change]) =>
      change[which].map((functionId) => ({ guestId, functionId })),
    );
  const idsOf = (some: readonly GuestPlace[]): string[] =>
    some.flatMap(({ guestId, functionId }) => placeOf(guestId, functionId)?.id ?? []);
  const asked = each("askedTo");
  return {
    added: asked.filter(({ guestId, functionId }) => !placeOf(guestId, functionId)),
    back: idsOf(asked),
    off: idsOf(each("takenOff")),
    byGuest,
  };
}
