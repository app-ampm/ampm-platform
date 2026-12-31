/** A wedding's name as its two people, or null for any other name ("The Kapoor wedding"). */
const coupleOf = (name: string): readonly [string, string] | null => {
  const [first, second, ...more] = name.split(" & ");
  return first && second && more.length === 0 ? [first, second] : null;
};

export interface CoupleNameProps {
  /** As AMPM wrote it: "Ananya & Kabir", or any other name. */
  readonly name: string;
  /** Both names on one line, as over the steps on a phone (AmRsvp2). */
  readonly isOneLine?: boolean | undefined;
}

/**
 * A wedding's name in whatever size its line has: a couple's on two lines, with the sign between them slanted in gold
 * (ARsvp1), and any other as it is written. A screen reader hears it as one name.
 *
 *   <p className={textStyles({ variant: "display" })}><CoupleName name={wedding.name} /></p>
 */
export function CoupleName({ name, isOneLine = false }: CoupleNameProps) {
  const couple = coupleOf(name);
  if (couple === null) return name;
  const [first, second] = couple;
  return (
    <>
      {`${first} `}
      {isOneLine ? null : <br />}
      <span className="font-display-italic text-accent">&</span>
      {` ${second}`}
    </>
  );
}

/** The classes of the names, from the largest down: how many letters fit a line, and the size that takes them. */
type Sizes = readonly (readonly [letters: number, className: string])[];

const INVITATION: Sizes = [
  [8, "text-6.5xl md:text-7xl lg:text-8xl"],
  [13, "text-5.5xl md:text-6.5xl lg:text-7xl"],
  [15, "text-5xl md:text-6xl lg:text-6.5xl"],
  [Infinity, "text-4xl md:text-6xl lg:text-6.5xl"],
];
const BESIDE: Sizes = [
  [10, "text-6xl"],
  [13, "text-5xl"],
  [Infinity, "text-3xl xl:text-4xl"],
];

/**
 * How large a wedding's name stands: by its longer line, so that a long name keeps its words whole.
 *
 * @example
 * coupleSize("Ananya & Kabir", "invitation"); // "text-6.5xl md:text-7xl lg:text-8xl"
 */
export function coupleSize(name: string, where: "invitation" | "beside"): string {
  const [first, second] = coupleOf(name) ?? [name, ""];
  const letters = Math.max(first.length, second.length + 2);
  const sizes = where === "invitation" ? INVITATION : BESIDE;
  return sizes.find(([most]) => letters <= most)?.[1] ?? "";
}
