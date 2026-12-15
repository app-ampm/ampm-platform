import type { HotelFormCapacity, HotelFormRange } from "../schemas/hotel-form-fields.js";

/*
 * Pure display formatters for a hotel form answer's values (D-190 §5): a saved number, capacity or layout
 * as a person reads it. Shared by the public form's own fields and the staff review's read-only answers
 * (answer-lines.ts), so one place decides how a range or a count reads.
 */

/** A saved number as a field shows it: blank when it is not given. */
export const numberText = (value: number | null | undefined): string =>
  value === null || value === undefined ? "" : String(value);

/**
 * A capacity as its field shows it: a number of guests, or a range with an en dash, an end not given yet
 * left blank beside it.
 *
 * @example
 * capacityText({ min: 250, max: 300 }); // "250–300"
 * capacityText({ min: 250 }); // "250–"
 */
export function capacityText(capacity: HotelFormCapacity | null | undefined): string {
  if (capacity === null || capacity === undefined) return "";
  if (typeof capacity === "number") return String(capacity);
  const [min, max] = [numberText(capacity.min), numberText(capacity.max)];
  return min === "" && max === "" ? "" : `${min}–${max}`;
}

/**
 * A layout's guests as its field shows them: the most, or the range from the fewest.
 *
 * @example
 * layoutGuestsText({ min: 30, max: 40 }); // "30–40"
 */
export function layoutGuestsText(entry: HotelFormRange): string {
  const hasMin = entry.min !== null && entry.min !== undefined;
  return hasMin ? capacityText({ min: entry.min, max: entry.max }) : numberText(entry.max);
}
