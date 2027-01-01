import { numberInput } from "./field-values";
import { VENUE_FIELDS_COPY } from "./section-fields-copy";
import type { VenueRowFields } from "./venues.form";

/** A venue drawn from its own length and width, all venues at one scale. */
export interface VenuePlan {
  readonly key: string;
  readonly name: string;
  /** Its two sides in metres, the longer first: the drawing lies along it. */
  readonly long: number;
  readonly short: number;
  /** How wide the drawing is, of the widest one: 1 for the venue with the longest side. */
  readonly share: number;
  /** Its sides are open: outdoors, or covered with open sides. Drawn with a dashed line. */
  readonly isOpen: boolean;
  /** "24 × 10 metres, outdoor". */
  readonly words: string;
}

type Drawn = Pick<VenueRowFields, "rowId" | "name" | "setting" | "lengthM" | "widthM">;

/** A side as typed, once it reads as metres; null until then. */
function metres(typed: string): number | null {
  const read = numberInput(typed);
  return typeof read === "number" && read > 0 ? read : null;
}

/** The setting in the words its question gives it, inside a sentence; "" while unanswered. */
function settingWords(setting: string): string {
  const { settings } = VENUE_FIELDS_COPY;
  if (!Object.hasOwn(settings, setting)) return "";
  return `, ${settings[setting as keyof typeof settings].toLowerCase()}`;
}

/**
 * The plans the venues' own measures draw, in the form's order: only a venue whose length and width both
 * read as metres, as typed, saved or not.
 *
 * @example
 * venuePlansOf([{ rowId: "r1", name: "Terrace", setting: "outdoor", lengthM: "24", widthM: "10" }]);
 * // [{ key: "r1", name: "Terrace", long: 24, short: 10, share: 1, isOpen: true, words: "24 × 10 metres, outdoor" }]
 */
export function venuePlansOf(rows: readonly Drawn[]): readonly VenuePlan[] {
  const measured = rows.flatMap((row, index) => {
    const [length, width] = [metres(row.lengthM), metres(row.widthM)];
    return length === null || width === null ? [] : [{ row, index, length, width }];
  });
  const widest = Math.max(0, ...measured.flatMap(({ length, width }) => [length, width]));
  return measured.map(({ row, index, length, width }) => {
    const long = Math.max(length, width);
    return {
      key: row.rowId,
      name: row.name.trim() || VENUE_FIELDS_COPY.row(index + 1),
      long,
      short: Math.min(length, width),
      share: long / widest,
      isOpen: row.setting === "outdoor" || row.setting === "semi_open",
      words: `${length} × ${width} metres${settingWords(row.setting)}`,
    };
  });
}
