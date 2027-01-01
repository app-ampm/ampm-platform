/**
 * How wide a table's lines are on a phone or tablet: as wide as its place, or as its columns need. Inside a sideways
 * scroll nothing else bounds a line, so a long name would either run on without wrapping or wrap over the next row,
 * counted as a single line. Nothing until the place has been measured. Internal to the DataTable.
 */
export const linesWidth = (
  least: number,
  room: number | undefined,
): { readonly width: number } | { readonly minWidth: number } | undefined =>
  room === undefined ? undefined : { width: Math.max(room, least) };
