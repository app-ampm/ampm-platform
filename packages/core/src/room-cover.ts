import { addDays } from "./calendar";
import { nightsOf, type Stay } from "./room-nights";
import type { GuestAgeBand } from "./schemas/guests";

/** Rooms of one kind a hotel holds for some nights, without those that were given back. */
export interface HeldRooms extends Stay {
  readonly categoryId: string;
  readonly rooms: number;
}

/** A room on the rooming board, as far as counting it goes. */
export interface CoveredRoom extends Stay {
  readonly categoryId: string;
  /** Booked apart from the rooms the hotel holds, so it takes none of them. */
  readonly isApart: boolean;
}

/** A night with more rooms of a kind on the board than its hotel holds. */
export interface ShortNight {
  readonly night: string;
  readonly categoryId: string;
  readonly held: number;
  readonly onBoard: number;
}

const isOn = (night: string, { checkIn, checkOut }: Stay): boolean =>
  checkIn <= night && night < checkOut;

/**
 * The first night on which there are more rooms on the board than are held, or null when every room is one of those.
 * Rooms are held night by night, so a stay may stand on two rows of rooms held.
 *
 * @example
 * firstShortNight(held, rooms); // { night: "2027-02-12", categoryId, held: 20, onBoard: 21 }
 */
export function firstShortNight(
  held: readonly HeldRooms[],
  rooms: readonly CoveredRoom[],
): ShortNight | null {
  const counted = rooms.filter(({ isApart }) => !isApart);
  const nights = new Set(
    counted.flatMap((room) =>
      Array.from({ length: nightsOf(room) }, (_unused, night) => addDays(room.checkIn, night)),
    ),
  );
  for (const night of [...nights].sort()) {
    const onBoard = new Map<string, number>();
    for (const room of counted.filter((each) => isOn(night, each))) {
      onBoard.set(room.categoryId, (onBoard.get(room.categoryId) ?? 0) + 1);
    }
    for (const [categoryId, count] of onBoard) {
      const those = held.filter((each) => each.categoryId === categoryId && isOn(night, each));
      const all = those.reduce((sum, each) => sum + each.rooms, 0);
      if (count > all) return { night, categoryId, held: all, onBoard: count };
    }
  }
  return null;
}

/** Whether two stays have a night in common: one may leave on the morning the other comes. */
export const nightsMeet = (one: Stay, other: Stay): boolean =>
  one.checkIn < other.checkOut && other.checkIn < one.checkOut;

/**
 * How many beds people need: a baby sleeps in a cot, so it takes none.
 *
 * @example
 * bedsNeeded([{ ageBand: "adult" }, { ageBand: "infant" }]); // 1
 */
export const bedsNeeded = (people: readonly { readonly ageBand: GuestAgeBand }[]): number =>
  people.filter(({ ageBand }) => ageBand !== "infant").length;

/** How many a room sleeps with its extra beds, or null while nobody wrote down how many its kind does. */
export const bedsIn = ({
  sleeps,
  extraBeds,
}: {
  readonly sleeps: number | null;
  readonly extraBeds: number;
}): number | null => (sleeps === null ? null : sleeps + extraBeds);
