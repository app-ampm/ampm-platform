"use client";

import { useContext } from "react";

import { avatarStyles, cn, initialsOf, textStyles } from "@ampm/ui/styles";

import { HOTEL_FORM_COPY as COPY } from "./hotel-form-copy";
import { HotelFormSiteContext } from "./hotel-form-provider";

/**
 * Who is filling the form in, at the end of its bar once they have signed in: their name from a tablet,
 * their initials always (the name still read aloud on a phone). Nothing before the code, and nothing on a
 * page drawn without the form's layout.
 *
 *   <SignedInAs />
 */
export function SignedInAs() {
  const flow = useContext(HotelFormSiteContext)?.flow;
  const name = flow?.me.data?.person.fullName;
  if (flow?.state.phase.kind !== "signed_in" || name === undefined) return null;
  return (
    <p className="flex min-w-0 flex-row items-center gap-3 md:border-l md:border-subtle md:pl-4">
      <span className="sr-only">{COPY.signedIn.signedInAs} </span>
      <span
        className={cn(
          textStyles({ variant: "bodySmall", tone: "primary" }),
          "sr-only md:not-sr-only md:truncate",
        )}
      >
        {name}
      </span>
      <span
        aria-hidden
        className={cn(
          avatarStyles({ tone: "line", size: "sm" }),
          textStyles({ variant: "label", tone: "primary" }),
          "shrink-0 text-2xs lg:text-2xs",
        )}
      >
        {initialsOf(name)}
      </span>
    </p>
  );
}
