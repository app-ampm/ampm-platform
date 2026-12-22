import type { DestinationCreateRequest, HotelMergePreview } from "@ampm/core";

/** The text the hotel gave for a property field in its form, trimmed; null when it gave none. */
function hotelAnswer(preview: HotelMergePreview, column: string): string | null {
  const item = preview.items.find((entry) => entry.key === `field:${column}`);
  const value = item?.incoming;
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/**
 * Where the hotel says it is, from its form's city and state, for the reviewer choosing its place
 * (D-281); null when it gave neither.
 *
 * @example
 * hotelSaysPlace(preview); // "Jaisalmer, Rajasthan"
 */
export function hotelSaysPlace(preview: HotelMergePreview): string | null {
  const parts = [hotelAnswer(preview, "city"), hotelAnswer(preview, "state")];
  const said = parts.filter((part): part is string => part !== null);
  return said.length === 0 ? null : said.join(", ");
}

/**
 * A new place's starting name: the city the hotel gave, or blank when it gave none (D-281).
 *
 * @example
 * newPlaceName(preview); // "Jaisalmer"
 */
export function newPlaceName(preview: HotelMergePreview): string {
  return hotelAnswer(preview, "city") ?? "";
}

/**
 * The body that adds the place the reviewer named (D-281): a draft, kept off the website, in the state
 * the hotel gave. Staff fill in the rest in Destinations, and switch it on before clients see the hotel.
 *
 * @example
 * newPlaceBody(preview, " Jaisalmer "); // { name: "Jaisalmer", state: "Rajasthan", status: "draft", … }
 */
export function newPlaceBody(preview: HotelMergePreview, name: string): DestinationCreateRequest {
  return {
    name: name.trim(),
    state: hotelAnswer(preview, "state"),
    country: "India",
    status: "draft",
    publicVisible: false,
  };
}
