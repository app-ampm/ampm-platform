/*
 * Where every room stands when a budget is drawn as a floor plan. Sums only: `BudgetRooms` draws what they say.
 */

/** One part of a budget. All three amounts are in the same money, whichever the page counts in. */
export interface BudgetRoom {
  readonly id: string;
  readonly name: string;
  /** What it may come to: the area of its room. Nothing planned has no room. */
  readonly planned: number;
  readonly approved: number;
  /** Left out where nobody knows what is paid of this part alone, as on the client's own page. */
  readonly paid?: number | undefined;
}

/** How much of its words a room has space for: name over amount, the same smaller, both in one line, or none. */
export type RoomWords = "full" | "small" | "line" | "none";

export interface DrawnRoom<Room extends BudgetRoom> {
  readonly room: Room;
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  /** How much of the room is filled from its floor, from 0 to 1. Paid lies over approved. */
  readonly approvedShare: number;
  readonly paidShare: number;
  readonly words: RoomWords;
}

interface Space {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

type Sized<Room> = { readonly room: Room; readonly area: number };

const share = (part: number, whole: number) =>
  whole > 0 ? Math.min(1, Math.max(0, part / whole)) : 0;

const sumOf = (rooms: readonly Sized<unknown>[]) =>
  rooms.reduce((total, { area }) => total + area, 0);

/**
 * Whether the next strip stands as a column or lies as a row. Against the shorter side its rooms come out near square;
 * a space only a little wider than high still takes a row, as words need width more than height.
 */
const isColumnIn = ({ width, height }: Space): boolean => width >= height * 1.25;

/** How far the least square room of a strip is from a square, when the strip lies along a side this long. */
function crookedness(strip: readonly Sized<unknown>[], side: number): number {
  const depth = sumOf(strip) / side;
  return Math.max(
    ...strip.map(({ area }) => {
      const length = area / depth;
      return Math.max(length / depth, depth / length);
    }),
  );
}

/** The narrowest and the lowest a room's words fit in; found by drawing it, at the app's 14 and 12 point words. */
const FULL = { width: 116, height: 96 } as const;
const SMALL = { width: 92, height: 76 } as const;
const LINE = { width: 176, height: 44 } as const;

const holds = (size: { readonly width: number; readonly height: number }, least: typeof size) =>
  size.width >= least.width && size.height >= least.height;

function wordsIn(size: { readonly width: number; readonly height: number }): RoomWords {
  if (holds(size, FULL)) return "full";
  if (holds(size, LINE) && size.height < SMALL.height) return "line";
  if (holds(size, SMALL)) return "small";
  return "none";
}

function drawStrip<Room extends BudgetRoom>(
  strip: readonly Sized<Room>[],
  space: Space,
): { readonly drawn: DrawnRoom<Room>[]; readonly rest: Space } {
  const isColumn = isColumnIn(space);
  const side = isColumn ? space.height : space.width;
  const depth = sumOf(strip) / side;
  let along = 0;
  const drawn = strip.map(({ room, area }) => {
    const length = area / depth;
    const place = isColumn
      ? { left: space.left, top: space.top + along, width: depth, height: length }
      : { left: space.left + along, top: space.top, width: length, height: depth };
    along += length;
    return {
      room,
      ...place,
      approvedShare: share(room.approved, room.planned),
      paidShare: share(room.paid ?? 0, room.planned),
      words: wordsIn(place),
    };
  });
  const rest = isColumn
    ? { ...space, left: space.left + depth, width: space.width - depth }
    : { ...space, top: space.top + depth, height: space.height - depth };
  return { drawn, rest };
}

/**
 * Every part of a budget as a room of a plan this wide and this high, the largest first: each room's area is its share
 * of what is planned. Nothing planned, or no width yet, is an empty plan.
 *
 *   planRooms(rooms, { width: 736, height: 400 })[0].width
 */
export function planRooms<Room extends BudgetRoom>(
  rooms: readonly Room[],
  { width, height }: { readonly width: number; readonly height: number },
): DrawnRoom<Room>[] {
  const planned = rooms.filter((room) => room.planned > 0);
  const whole = planned.reduce((total, room) => total + room.planned, 0);
  if (whole === 0 || width <= 0 || height <= 0) return [];
  const left = planned
    .sort((a, b) => b.planned - a.planned)
    .map((room) => ({ room, area: (room.planned / whole) * width * height }));
  const plan: DrawnRoom<Room>[] = [];
  let space: Space = { left: 0, top: 0, width, height };
  while (left.length > 0) {
    const side = isColumnIn(space) ? space.height : space.width;
    let count = 1;
    while (
      count < left.length &&
      crookedness(left.slice(0, count + 1), side) <= crookedness(left.slice(0, count), side)
    )
      count += 1;
    const { drawn, rest } = drawStrip(left.splice(0, count), space);
    plan.push(...drawn);
    space = rest;
  }
  return plan;
}

/**
 * The hatching of a room, as one path of slanted lines this far apart that covers it from edge to edge; what runs past
 * its corners is cut off by the drawing it stands in.
 *
 *   hatching(120, 80, 10) // "M0 0L0 0M0 10L10 0…"
 */
export function hatching(width: number, height: number, apart: number): string {
  if (width <= 0 || height <= 0) return "";
  const lines = Math.floor((width + height) / apart);
  return Array.from({ length: lines }, (_, index) => {
    const reach = (index + 1) * apart;
    return `M0 ${reach}L${reach} 0`;
  }).join("");
}
