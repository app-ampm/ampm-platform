"use client";

import { useState } from "react";
import { textStyles } from "@ampm/ui/styles";

import { FormButton } from "@/components/form/form-button";
import { StepHeading } from "@/components/form/step-heading";

import { ContactCard } from "./contact-card";
import type { OpenInvitation } from "./flow";
import { ItsUsStep } from "./its-us-step";
import { NotUsStep } from "./not-us-step";
import { PictureSheet } from "./picture-sheet";
import { useRsvpCopy } from "./rsvp-copy";
import { RsvpGate, RsvpLoading } from "./rsvp-gate";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { useSendTo } from "./use-send-to";
import { WhoStep } from "./who-step";

interface HeldProps {
  readonly invitation: OpenInvitation;
  /** Back to the name and the number; a household's own link has none to try again. */
  readonly onAgain: () => void;
}

/**
 * Not found, or not theirs: the RSVP team looks into it. One and the same page whatever the reason, so nobody learns
 * from it who is invited (AC-10.12).
 */
function Held({ invitation, onAgain }: HeldProps) {
  const { held } = useRsvpCopy();
  return (
    <PictureSheet city={invitation.wedding.city} headingId="rsvp-held" align="start">
      <StepHeading id="rsvp-held" title={held.title} />
      <p className={textStyles({ tone: "body" })}>{held.body}</p>
      <ContactCard contact={invitation.contact} />
      {invitation.scope === "household" ? null : (
        <FormButton variant="secondary" onClick={onAgain}>
          {held.again}
        </FormButton>
      )}
    </PictureSheet>
  );
}

function HouseholdSteps({ invitation }: { readonly invitation: OpenInvitation }) {
  const { session } = useRsvpSite().flow.state;
  const [step, setStep] = useState<"household" | "not_us" | "held">("household");
  const isAsked = invitation.scope !== "household";
  // A household's own link asks no name: without its session the invitation's button is the way in.
  useSendTo(step !== "held" && !isAsked && session === null ? RSVP_ROUTES.welcome : null);
  const hold = () => setStep("held");
  if (step === "held") return <Held invitation={invitation} onAgain={() => setStep("household")} />;
  if (step === "not_us" && session !== null)
    return (
      <NotUsStep {...{ invitation, session }} onHeld={hold} onBack={() => setStep("household")} />
    );
  if (isAsked)
    return <WhoStep invitation={invitation} onHeld={hold} onNotUs={() => setStep("not_us")} />;
  if (session === null) return <RsvpLoading />;
  return <ItsUsStep {...{ invitation, session }} onNotUs={() => setStep("not_us")} />;
}

/** GR-02, whose invitation it is (Rsvp-2-Household). */
export function RsvpHouseholdPage() {
  return <RsvpGate>{(invitation) => <HouseholdSteps invitation={invitation} />}</RsvpGate>;
}
