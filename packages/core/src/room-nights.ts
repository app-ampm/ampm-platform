import { addDays } from "./calendar";

/** Days somebody sleeps somewhere: from the day they arrive to the morning they leave. */
export interface Stay {
  readonly checkIn: string;
  readonly checkOut: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How many nights a stay has: none when it leaves on the day it arrives, or before.
 *
 * @example
 * nightsOf({ checkIn: "2027-02-12", checkOut: "2027-02-15" }); // 3
 */
export const nightsOf = ({ checkIn, checkOut }: Stay): number =>
  Math.max(0, Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / DAY_MS));

/**
 * Whether the hotel's desk may give out a room on this day: from the first night to the last morning (D-423).
 *
 * @example
 * isDeskOpen({ checkIn: "2027-02-12", checkOut: "2027-02-15" }, "2027-02-15"); // true
 */
export const isDeskOpen = ({ checkIn, checkOut }: Stay, today: string): boolean =>
  checkIn <= today && today <= checkOut;

/** Rooms held at a hotel for some nights, as far as counting them goes. */
export interface CountedRooms extends Stay {
  readonly rooms: number;
  readonly roomsGivenBack: number;
  readonly category: { readonly sleeps: number | null };
}

/** Those that are still AMPM's to fill. */
export const roomsKept = ({
  rooms,
  roomsGivenBack,
}: Pick<CountedRooms, "rooms" | "roomsGivenBack">): number => rooms - roomsGivenBack;

/** What a wedding has on its fullest night. */
export interface FullestNight {
  readonly rooms: number;
  /** How many people those hold; null while a kind of room does not say. */
  readonly people: number | null;
}

/**
 * The most rooms on any one night. Two rows for the same rooms on other nights are not twice as many rooms, so what is
 * held is counted night by night.
 *
 * @example
 * fullestNight([friday, saturday]); // { rooms: 40, people: 110 }
 */
export function fullestNight(held: readonly CountedRooms[]): FullestNight {
  const nights = new Set(
    held.flatMap((each) =>
      Array.from({ length: nightsOf(each) }, (_unused, night) => addDays(each.checkIn, night)),
    ),
  );
  let fullest: FullestNight = { rooms: 0, people: 0 };
  for (const night of nights) {
    const that = held.filter(({ checkIn, checkOut }) => checkIn <= night && night < checkOut);
    const rooms = that.reduce((sum, each) => sum + roomsKept(each), 0);
    if (rooms <= fullest.rooms) continue;
    const people = that.reduce<number | null>((sum, each) => {
      if (roomsKept(each) === 0) return sum;
      const { sleeps } = each.category;
      return sum === null || sleeps === null ? null : sum + roomsKept(each) * sleeps;
    }, 0);
    fullest = { rooms, people };
  }
  return fullest;
}
