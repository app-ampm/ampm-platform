/*
 * Where everything stands when a hotel's venues are drawn at one scale. Sums only: `VenueScale` draws what they say.
 */

/** A venue the hotel gave the length and the width of. */
export interface ScaledVenue {
  readonly id: string;
  readonly lengthM: number;
  readonly widthM: number;
  /** Open to the sky, or covered with open sides: drawn with a dashed line. */
  readonly isOpenAir: boolean;
  /** How many tables of ten it seats; null when the hotel has not said how many can sit. */
  readonly tables: number | null;
}

/** A venue as it is drawn: its long side lies across. */
export interface DrawnVenue<Venue extends ScaledVenue> {
  readonly venue: Venue;
  readonly width: number;
  readonly height: number;
  /** The column it and its words take; a small venue's words need more room than its drawing. */
  readonly column: number;
}

export interface DrawnRow<Venue extends ScaledVenue> {
  /** The tallest drawing of the row: the others stand on its floor. */
  readonly height: number;
  readonly venues: readonly DrawnVenue<Venue>[];
}

export interface VenuePlan<Venue extends ScaledVenue> {
  readonly pointsPerMetre: number;
  readonly rows: readonly DrawnRow<Venue>[];
}

export interface PlanRoom {
  /** The width there is to draw in. */
  readonly width: number;
  /** One venue under another, as on a phone. */
  readonly isStacked: boolean;
}

/** Between two venues of a row. */
export const VENUE_GAP = 32;
/** What a venue's name and its numbers need. */
const WORDS = 208;
const MOST_IN_A_ROW = 4;
/** One lawn alone need not fill the page. */
const LONGEST = 480;
const TALLEST = 320;

const longSide = (venue: ScaledVenue) => Math.max(venue.lengthM, venue.widthM);
const shortSide = (venue: ScaledVenue) => Math.min(venue.lengthM, venue.widthM);

/** The largest first, as the family looks for the room that takes everyone. */
function bySize<Venue extends ScaledVenue>(venues: readonly Venue[]): Venue[] {
  return [...venues].sort((a, b) => b.lengthM * b.widthM - a.lengthM * a.widthM);
}

function inRowsOf<Item>(items: readonly Item[], size: number): Item[][] {
  const rows: Item[][] = [];
  for (let start = 0; start < items.length; start += size)
    rows.push(items.slice(start, start + size));
  return rows;
}

/** The largest scale at which a row fits: halved until it does, as a small venue keeps the room its words need. */
function scaleThatFits(row: readonly ScaledVenue[], width: number): number {
  const room = width - VENUE_GAP * (row.length - 1);
  const widthAt = (scale: number) =>
    row.reduce((total, venue) => total + Math.max(longSide(venue) * scale, WORDS), 0);
  let low = 0;
  let high = LONGEST / Math.max(...row.map(longSide));
  if (widthAt(high) <= room) return high;
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (widthAt(middle) <= room) low = middle;
    else high = middle;
  }
  return low;
}

/**
 * Every venue at one scale, in as many rows as the width needs. No venues, or no width yet, is an empty plan.
 *
 *   planVenues(venues, { width: 1360, isStacked: false }).rows[0].venues
 */
export function planVenues<Venue extends ScaledVenue>(
  venues: readonly Venue[],
  { width, isStacked }: PlanRoom,
): VenuePlan<Venue> {
  if (venues.length === 0 || width <= 0) return { pointsPerMetre: 0, rows: [] };
  const fitting = Math.max(1, Math.floor((width + VENUE_GAP) / (WORDS + VENUE_GAP)));
  const rows = inRowsOf(bySize(venues), isStacked ? 1 : Math.min(MOST_IN_A_ROW, fitting));
  const pointsPerMetre = isStacked
    ? width / Math.max(...venues.map(longSide))
    : Math.min(
        TALLEST / Math.max(...venues.map(shortSide)),
        ...rows.map((row) => scaleThatFits(row, width)),
      );
  return {
    pointsPerMetre,
    rows: rows.map((row) => {
      const drawn = row.map((venue) => {
        const long = longSide(venue) * pointsPerMetre;
        const height = shortSide(venue) * pointsPerMetre;
        return { venue, width: long, height, column: isStacked ? width : Math.max(long, WORDS) };
      });
      return { height: Math.max(...drawn.map(({ height }) => height)), venues: drawn };
    }),
  };
}

/** An empty place at the end of the last row costs three times what a crooked spacing does. */
const EMPTY_COST = 3;

/**
 * Tables in rows and columns that fill a room of this shape, as evenly as they can.
 *
 *   tableGrid(35, 45, 28) // { columns: 7, rows: 5 }
 */
export function tableGrid(
  tables: number,
  long: number,
  short: number,
): { readonly columns: number; readonly rows: number } {
  let best = { columns: 1, rows: tables, cost: Number.POSITIVE_INFINITY };
  for (let columns = 1; columns <= tables; columns += 1) {
    const rows = Math.ceil(tables / columns);
    const crooked = Math.abs(Math.log(long / columns / (short / rows)));
    const cost = crooked + (EMPTY_COST * (columns * rows - tables)) / tables;
    if (cost < best.cost) best = { columns, rows, cost };
  }
  return { columns: best.columns, rows: best.rows };
}

export interface DrawnTable {
  readonly x: number;
  readonly y: number;
  /** One for the guests who are coming; the rest are spare. */
  readonly isTaken: boolean;
}

export interface DrawnTables {
  readonly radius: number;
  readonly tables: readonly DrawnTable[];
}

/** A round table for ten, half across, in metres. */
const TABLE_RADIUS_M = 0.8;
/** Smaller than this a table is a speck, and a hundred of them a texture. */
const SMALLEST_RADIUS = 2;

/**
 * A venue's tables of ten, with as many taken as the guests need. None where the hotel has not said how many can sit, or
 * where they would be too small to count.
 */
export function drawTables(
  { venue, width, height }: DrawnVenue<ScaledVenue>,
  guests: number | null,
  pointsPerMetre: number,
): DrawnTables {
  const count = venue.tables ?? 0;
  if (count < 1) return { radius: 0, tables: [] };
  const { columns, rows } = tableGrid(count, width, height);
  const [across, down] = [width / columns, height / rows];
  const radius = Math.min(TABLE_RADIUS_M * pointsPerMetre, Math.min(across, down) * 0.32);
  if (radius < SMALLEST_RADIUS) return { radius: 0, tables: [] };
  const taken = guests === null ? count : Math.ceil(guests / 10);
  return {
    radius,
    tables: Array.from({ length: count }, (_, index) => ({
      x: across * ((index % columns) + 0.5),
      y: down * (Math.floor(index / columns) + 0.5),
      isTaken: index < taken,
    })),
  };
}
