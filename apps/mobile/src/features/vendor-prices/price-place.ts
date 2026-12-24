import type {
  VendorOptionItem,
  VendorProposalItem,
  VendorProposalPlace,
  VendorProposalPlaces,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

/*
 * Where a vendor's price goes in the budget (D-332): the line it is an answer for, or a new one. Vendors offered for
 * the same work share a line, which is what makes them a choice. No fetching, no rendering.
 */

type Line = VendorProposalPlaces["lines"][number];

/** A place as the choice between them holds it: "line:<id>" or "category:<id>". */
type PlaceKey = string;

const LINE = "line:";
const CATEGORY = "category:";

/** What the person is choosing for: the vendor, and every version of every vendor on the wedding. */
export interface PlaceFor {
  readonly option: VendorOptionItem;
  readonly options: readonly VendorOptionItem[];
  readonly versions: readonly VendorProposalItem[];
}

/** A line another vendor's price was agreed on takes no other. */
const isFree = ({ agreedWith }: Line, { option }: Pick<PlaceFor, "option">): boolean =>
  agreedWith === null || agreedWith.optionId === option.id;

function lineHint({ categoryName, isDeciding, agreedWith }: Line): string {
  if (agreedWith) return `${categoryName}. The price they agreed to is on it`;
  return isDeciding ? `${categoryName}. They’re choosing a vendor for it` : categoryName;
}

/** The lines the price can go on, then a new one in each category. */
export function placeOptions(
  { lines, categories }: VendorProposalPlaces,
  of: Pick<PlaceFor, "option">,
): SelectOption<PlaceKey>[] {
  return [
    ...lines
      .filter((line) => isFree(line, of))
      .map((line) => ({
        value: `${LINE}${line.id}`,
        label: line.title,
        description: lineHint(line),
      })),
    ...categories.map(({ id, name }) => ({
      value: `${CATEGORY}${id}`,
      label: `A new line in ${name}`,
    })),
  ];
}

/** Vendors for the same work: the same kind, for the same function or all of the wedding. */
const isSameWork = (a: VendorOptionItem, b: VendorOptionItem): boolean =>
  a.category.id === b.category.id && a.function?.id === b.function?.id;

/** The line the family already has a price of this vendor on, or of another for the same work. */
function knownLine({ option, options, versions }: PlaceFor): string | undefined {
  const own = versions.filter(({ optionId, budgetLine }) => optionId === option.id && budgetLine);
  const rivals = new Set(options.filter((it) => isSameWork(it, option)).map(({ id }) => id));
  const waiting = versions.find(
    ({ optionId, status, budgetLine }) => status === "shared" && budgetLine && rivals.has(optionId),
  );
  return (own[0] ?? waiting)?.budgetLine?.id;
}

/**
 * Where a price most likely goes: where this vendor's last one was, where another vendor's for the same work waits, or
 * a new line in the category of the same name. Null when none of them is there, so the person chooses.
 *
 * @example
 * likelyPlace(places, { option, options, versions }); // "line:0192…"
 */
export function likelyPlace(places: VendorProposalPlaces, of: PlaceFor): PlaceKey | null {
  const known = knownLine(of);
  const line = places.lines.find((it) => it.id === known && isFree(it, of));
  if (line) return `${LINE}${line.id}`;
  const name = of.option.category.name.toLowerCase();
  const category = places.categories.find((it) => it.name.toLowerCase() === name);
  return category ? `${CATEGORY}${category.id}` : null;
}

/** The chosen place as a share sends it. */
export function placeOf(key: PlaceKey): VendorProposalPlace {
  return key.startsWith(LINE)
    ? { lineId: key.slice(LINE.length) }
    : { categoryId: key.slice(CATEGORY.length) };
}

/** What sharing it there means for the family's choice, under the field; undefined for a line of its own. */
export function placeHelp(
  places: VendorProposalPlaces,
  key: PlaceKey | null,
  { option, versions }: Pick<PlaceFor, "option" | "versions">,
): string | undefined {
  if (key === null) return undefined;
  const line = places.lines.find(({ id }) => key === `${LINE}${id}`);
  if (!line) return "The family sees the new line once they say yes";
  const waiting = versions.filter(
    ({ status, budgetLine }) => status === "shared" && budgetLine?.id === line.id,
  );
  // This vendor's own price before gives way to the new one, which leaves nobody else to choose between.
  const isOnlyTheirs =
    waiting.length > 0 && waiting.every(({ optionId }) => optionId === option.id);
  return line.isDeciding && !isOnlyTheirs
    ? "They’re deciding on another vendor for it, so they choose one of them"
    : "Their yes writes this price on it";
}
