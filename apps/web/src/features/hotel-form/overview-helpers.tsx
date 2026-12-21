import type { HotelFormContributor } from "@ampm/core";
import { avatarStyles, cn, flatTintStyles, initialsOf, textStyles } from "@ampm/ui/styles";

import { formCardStyles } from "./form-card.styles";
import { OVERVIEW_COPY } from "./overview-copy";

const COPY = OVERVIEW_COPY.helpers;

/** A person's initials, gold and peacock in turn; a colleague never named has none. */
function HelperDisc({ name, place }: { readonly name: string | null; readonly place: number }) {
  if (name === null)
    return <span aria-hidden className={cn(avatarStyles(), flatTintStyles, "shrink-0")} />;
  const isGold = place % 2 === 0;
  return (
    // The night scope's own peacock, on which midnight initials read, whatever the card's scope.
    <span
      aria-hidden
      className={cn("on-night", avatarStyles({ tone: isGold ? "brand" : "highlight" }), "shrink-0")}
    >
      <span className={textStyles({ variant: "label", tone: isGold ? "onBrand" : "onHighlight" })}>
        {initialsOf(name)}
      </span>
    </span>
  );
}

/** One person helping: their name (", you" for the person) over their designation, or unnamed. */
function Helper({
  person,
  place,
}: {
  readonly person: HotelFormContributor;
  readonly place: number;
}) {
  const { fullName, designation, isYou } = person;
  const name = fullName === null ? COPY.unnamed : isYou ? COPY.you(fullName) : fullName;
  return (
    <li className="flex min-w-0 flex-row items-center gap-3">
      <HelperDisc name={fullName} place={place} />
      <div className="flex min-w-0 flex-col">
        <p className={cn(textStyles({ variant: "subheading", tone: "primary" }), "break-words")}>
          {name}
        </p>
        {fullName === null || designation === null ? null : (
          <p className={cn(textStyles({ variant: "bodySmall", tone: "muted" }), "break-words")}>
            {designation}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * "Who’s helping" (HF-04; D-190 §3; Hotel-2-Overview): the name and designation of each person who signed
 * in on this request, the signed-in person marked as you; never a mobile, and a colleague who withdrew
 * their consent named nowhere. Alone, the person is told colleagues can help with the same link.
 *
 *   <Helpers contributors={draft.contributors} />
 */
export function Helpers({
  contributors,
}: {
  readonly contributors: readonly HotelFormContributor[];
}) {
  const others = contributors.filter((person) => !person.isYou);
  return (
    <section aria-labelledby="hf-helpers" className={cn(formCardStyles, "gap-3.5")}>
      <h2 id="hf-helpers" className={textStyles({ variant: "heading" })}>
        {COPY.heading}
      </h2>
      <ul className="flex flex-col gap-3">
        {contributors.map((person, place) => (
          // The list is the API's, oldest first, and holds no id: two unnamed colleagues read alike.
          <Helper key={place} person={person} place={place} />
        ))}
      </ul>
      {others.length === 0 ? (
        <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{COPY.onlyYou}</p>
      ) : null}
    </section>
  );
}
