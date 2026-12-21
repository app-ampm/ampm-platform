/*
 * A hotel's star category (`hotels.star_category`, free text). The catalogue keeps a plain rating as its
 * number ("5"), as the seed, the import and the staff editor give it; the hotel form's list says "5 star".
 * One reading of both, so the merge writes the catalogue's form and every screen shows the same words.
 * A category with words of its own ("5 star deluxe", "Heritage") is kept as it is.
 */

/** A rating, then "star" however it is joined, then any words of its own: "5", "5-star", "5 star deluxe". */
const RATING = /^(\d(?:\.\d)?)(?:[\s-]*stars?)?(?:\s+(\S.*))?$/i;

/**
 * A star category as the catalogue keeps it: a plain rating as its number, anything else trimmed.
 *
 * @example
 * catalogueStars("5 star"); // "5"
 * catalogueStars("5 star deluxe"); // "5 star deluxe"
 */
export function catalogueStars(category: string): string {
  const text = category.trim();
  const [, rating, words] = RATING.exec(text) ?? [];
  return rating !== undefined && words === undefined ? rating : text;
}

/**
 * A star category as people read it, however it is stored.
 *
 * @example
 * starsLabel("5"); // "5-star"
 * starsLabel("5 star deluxe"); // "5-star deluxe"
 * starsLabel("Heritage"); // "Heritage"
 */
export function starsLabel(category: string): string {
  const text = category.trim();
  const [, rating, words] = RATING.exec(text) ?? [];
  if (rating === undefined) return text;
  return words === undefined ? `${rating}-star` : `${rating}-star ${words}`;
}
