import type { RsvpHousehold } from "@ampm/core";
import { cardStyles, cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";

import { askedForIdentity } from "./identity";
import { IdentityList } from "./identity-list";
import { useRsvpCopy } from "./rsvp-copy";
import { listed } from "./rsvp-format";
import { RSVP_ROUTES } from "./rsvp-routes";

export interface IdentityPartProps {
  readonly household: RsvpHousehold;
  /** The page draws it twice, as it stands elsewhere on a phone than at a desk; only one is on screen. */
  readonly at: "phone" | "desk";
}

/**
 * Whose ID the hotel still needs, on the page's one ivory card with the way to send it, or that AMPM has them all
 * (AC-10.9, ARsvp3); nothing where the wedding needs none.
 *
 *   <IdentityPart household={household} at="desk" />
 */
export function IdentityPart({ household, at }: IdentityPartProps) {
  const { identity, locale } = useRsvpCopy();
  const people = askedForIdentity(household);
  if (people.length === 0) return null;
  const due = people.filter(({ isReceived }) => !isReceived).map(({ name }) => name);
  const heading = `rsvp-ids-${at}`;
  const shown = at === "phone" ? "lg:hidden" : "hidden lg:flex";
  if (due.length === 0)
    return (
      <section aria-labelledby={heading} className={cn("flex flex-col gap-3", shown)}>
        <h2 id={heading} className={cn(textStyles({ variant: "heading" }), "text-3xl")}>
          {identity.section}
        </h2>
        <IdentityList people={people} />
      </section>
    );
  return (
    <section
      aria-labelledby={heading}
      className={cn(cardStyles({ tone: "ivory", padding: "none" }), "gap-3 p-5 md:p-9", shown)}
    >
      <h2
        id={heading}
        className={cn(textStyles({ variant: "heading" }), "text-balance text-3xl xl:text-5xl")}
      >
        {identity.title}
      </h2>
      <p className={cn(textStyles({ tone: "body" }), "text-md")}>{identity.lead}</p>
      <p className={cn(textStyles({ variant: "subheading" }), "break-words text-md")}>
        {`${identity.due}: ${listed(due, locale)}`}
      </p>
      <ButtonLink href={RSVP_ROUTES.identity} size="lg" fullWidth className="mt-2.5">
        {identity.send}
      </ButtonLink>
    </section>
  );
}
