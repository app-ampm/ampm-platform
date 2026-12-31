"use client";

import { ButtonLink } from "@/components/site/button-link";

import { PictureSheet } from "./picture-sheet";
import { useRsvpCopy } from "./rsvp-copy";
import { RSVP_ROUTES } from "./rsvp-routes";

/** A mistyped address under /rsvp: nothing typed so far is lost, and the invitation is one press away. */
export function RsvpNotFound() {
  const { notFound } = useRsvpCopy();
  return (
    <PictureSheet
      picture="tree"
      headingId="rsvp-not-found"
      title={notFound.title}
      lead={notFound.body}
    >
      <ButtonLink href={RSVP_ROUTES.welcome} size="lg">
        {notFound.back}
      </ButtonLink>
    </PictureSheet>
  );
}
