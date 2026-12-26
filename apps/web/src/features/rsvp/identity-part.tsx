import type { RsvpHousehold } from "@ampm/core";
import { textStyles } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";

import { askedForIdentity } from "./identity";
import { IdentityList } from "./identity-list";
import { useRsvpCopy } from "./rsvp-copy";
import { RSVP_ROUTES } from "./rsvp-routes";

/**
 * Whose ID AMPM has for the hotel, and the way to send the others, on the thank you (AC-10.9); nothing where the wedding
 * needs none.
 *
 *   <IdentityPart household={household} />
 */
export function IdentityPart({ household }: { readonly household: RsvpHousehold }) {
  const { identity } = useRsvpCopy();
  const people = askedForIdentity(household);
  if (people.length === 0) return null;
  return (
    <section aria-labelledby="rsvp-ids" className="flex w-full flex-col gap-3 text-left">
      <h2 id="rsvp-ids" className={textStyles({ variant: "subheading" })}>
        {identity.section}
      </h2>
      <IdentityList people={people} />
      {people.some(({ isReceived }) => !isReceived) ? (
        <ButtonLink href={RSVP_ROUTES.identity} variant="secondary" className="w-full">
          {identity.send}
        </ButtonLink>
      ) : null}
    </section>
  );
}
