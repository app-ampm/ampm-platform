"use client";

import { useState } from "react";
import type { RsvpCodeSent } from "@ampm/core";

import { FormButton } from "@/components/form/form-button";
import { browserLinkHost } from "@/lib/tab-link";

import { CodeStep } from "./code-step";
import { ContactCard } from "./contact-card";
import type { OpenInvitation } from "./flow";
import { ItsUsStep } from "./its-us-step";
import { NotUsStep } from "./not-us-step";
import { PictureSheet } from "./picture-sheet";
import { useRsvpCopy } from "./rsvp-copy";
import { RsvpGate, RsvpLoading } from "./rsvp-gate";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { codeOf, keepCode, readCode, type KeptCode, type KeptSession } from "./rsvp-session";
import { useSendTo } from "./use-send-to";
import { WhoStep } from "./who-step";

interface HeldProps {
  readonly invitation: OpenInvitation;
  /** Back to the name and the number; a household's own link has none to try again. */
  readonly onAgain: () => void;
}

/**
 * Not found, or not theirs: the RSVP team looks into it. One and the same page whatever the reason, so nobody learns
 * from it who is invited (AC-10.12, ARsvpHeld).
 */
function Held({ invitation, onAgain }: HeldProps) {
  const { held } = useRsvpCopy();
  return (
    <PictureSheet picture="pavilion" headingId="rsvp-held" title={held.title} lead={held.body}>
      <ContactCard contact={invitation.contact} />
      {invitation.scope === "household" ? null : (
        <div className="flex w-full flex-col md:w-auto">
          <FormButton variant="secondary" isWide onClick={onAgain}>
            {held.again}
          </FormButton>
        </div>
      )}
    </PictureSheet>
  );
}

/** The code this tab waits for, over a reload of the page too; its digits only where the API hands them over. */
function useCodeOnItsWay() {
  const [code, setCode] = useState<KeptCode | null>(() =>
    readCode(browserLinkHost().storage, Date.now()),
  );
  const [screenCode, setScreenCode] = useState<string>();
  const put = (next: KeptCode | null, shown?: string) => {
    keepCode(browserLinkHost().storage, next);
    setCode(next);
    setScreenCode(shown);
  };
  const onSent = (sent: RsvpCodeSent, phone: string) =>
    put(codeOf(sent, phone, Date.now()), sent.screenCode);
  return { code, screenCode, onSent, drop: () => put(null) };
}

interface AskedStepsProps {
  readonly invitation: OpenInvitation;
  readonly onHeld: () => void;
  readonly onNotUs: () => void;
}

/** A link that many hold: who they are, the code they were sent, and the household it opens. */
function AskedSteps({ invitation, onHeld, onNotUs }: AskedStepsProps) {
  const { flow } = useRsvpSite();
  const { code, screenCode, onSent, drop } = useCodeOnItsWay();
  const [isNew, setNew] = useState(false);
  if (code === null || flow.state.session !== null)
    return <WhoStep {...{ invitation, onSent, onNotUs, isNew }} />;
  const found = (session: KeptSession) => {
    drop();
    setNew(true);
    flow.setSession(session);
  };
  const held = () => {
    drop();
    onHeld();
  };
  return (
    <CodeStep
      key={code.ticket}
      {...{ invitation, code, screenCode }}
      onFound={found}
      onHeld={held}
      onAgain={drop}
    />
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
    return <AskedSteps invitation={invitation} onHeld={hold} onNotUs={() => setStep("not_us")} />;
  if (session === null) return <RsvpLoading />;
  return <ItsUsStep {...{ invitation, session }} onNotUs={() => setStep("not_us")} />;
}

/** GR-02, whose invitation it is (ARsvpConfirm, ARsvpWho). */
export function RsvpHouseholdPage() {
  return <RsvpGate>{(invitation) => <HouseholdSteps invitation={invitation} />}</RsvpGate>;
}
