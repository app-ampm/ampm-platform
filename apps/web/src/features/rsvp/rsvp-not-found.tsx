"use client";

import { textStyles } from "@ampm/ui/styles";

import { StepHeading } from "@/components/form/step-heading";
import { ButtonLink } from "@/components/site/button-link";

import { PictureSheet } from "./picture-sheet";
import { useRsvpCopy } from "./rsvp-copy";
import { RSVP_ROUTES } from "./rsvp-routes";

/** A mistyped address under /rsvp: nothing typed so far is lost, and the invitation is one press away. */
export function RsvpNotFound() {
  const { notFound } = useRsvpCopy();
  return (
    <PictureSheet city={undefined} headingId="rsvp-not-found" align="start">
      <StepHeading id="rsvp-not-found" title={notFound.title} />
      <p className={textStyles({ tone: "body" })}>{notFound.body}</p>
      <ButtonLink href={RSVP_ROUTES.welcome}>{notFound.back}</ButtonLink>
    </PictureSheet>
  );
}
