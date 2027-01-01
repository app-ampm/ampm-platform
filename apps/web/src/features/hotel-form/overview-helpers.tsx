import type { HotelFormContributor } from "@ampm/core";
import { avatarStyles, cn, flatTintStyles, initialsOf, textStyles } from "@ampm/ui/styles";

import { partHeadingStyles, partStyles } from "./form-card.styles";
import { OVERVIEW_COPY } from "./overview-copy";

const COPY = OVERVIEW_COPY.helpers;

/** A person's initials inside a gold line; a colleague never named has none. */
function HelperDisc({ name }: { readonly name: string | null }) {
  if (name === null)
    return (
      <span
        aria-hidden
        className={cn(avatarStyles({ tone: "line" }), flatTintStyles, "shrink-0")}
      />
    );
  return (
    <span aria-hidden className={cn(avatarStyles({ tone: "line" }), "shrink-0")}>
      <span className={cn(textStyles({ variant: "label", tone: "primary" }), "text-md lg:text-md")}>
        {initialsOf(name)}
      </span>
    </span>
  );
}

/** One person helping: their name (", you" for the person) over their designation, or unnamed. */
function Helper({ person }: { readonly person: HotelFormContributor }) {
  const { fullName, designation, isYou } = person;
  const name = fullName === null ? COPY.unnamed : isYou ? COPY.you(fullName) : fullName;
  return (
    <li className="flex min-w-0 flex-row items-center gap-3">
      <HelperDisc name={fullName} />
      <div className="flex min-w-0 flex-col">
        <p className={cn(textStyles({ variant: "subheading", tone: "primary" }), "break-words")}>
          {name}
        </p>
        {fullName === null || designation === null ? null : (
          <p className={cn(textStyles({ variant: "bodySmall", tone: "body" }), "break-words")}>
            {designation}
          </p>
        )}
      </div>
    </li>
  );
}

/**
 * "Who’s helping" (HF-04; D-190 §3): the name and designation of each person who signed in on this
 * request, the signed-in person marked as you; never a mobile, and a colleague who withdrew their consent
 * named nowhere. Alone, the person is told colleagues can help with the same link.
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
    <section aria-labelledby="hf-helpers" className={partStyles}>
      <h2 id="hf-helpers" className={partHeadingStyles}>
        {COPY.heading}
      </h2>
      <ul className="flex flex-col gap-4">
        {contributors.map((person, place) => (
          // The list is the API's, oldest first, and holds no id: two unnamed colleagues read alike.
          <Helper key={place} person={person} />
        ))}
      </ul>
      {others.length === 0 ? (
        <p className={textStyles({ variant: "bodySmall", tone: "body" })}>{COPY.onlyYou}</p>
      ) : null}
    </section>
  );
}
