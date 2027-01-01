"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { Band } from "../site/band";
import { ButtonLink } from "../site/button-link";
import { OpeningFrame } from "../site/opening-frame";
import { RuledRows } from "../site/ruled-rows";
import { SectionHeading } from "../site/section-heading";
import { RECEIVED_HEADING_ID } from "./contact-ids";
import type { Reach, ReachChannel } from "./contact-request";

/** Something worth knowing while the visitor waits: what, and a line about it. */
export interface NextStep {
  readonly title: string;
  readonly detail: string;
}

interface Action {
  readonly label: string;
  readonly href: string;
}

export interface RequestReceivedProps {
  /** "Thank you, Ananya." */
  readonly title: string;
  /** "We have your enquiry." */
  readonly lead: string;
  /** The way AMPM will reach them and the address on it, from what they typed. */
  readonly reach: Reach | null;
  /** The words before the address on each channel ("Someone from AMPM will call you on"). */
  readonly reachVia: Readonly<Record<ReachChannel, string>>;
  /** The end of the line ("to fill in the rest."). */
  readonly purpose: string;
  /** What to know meanwhile, on ivory under its own heading; none where the button is all there is to do. */
  readonly steps: readonly NextStep[];
  readonly stepsTitle?: string | undefined;
  /** The way on ("Look at destinations"). */
  readonly action: Action;
  /** "Message us now" and where it opens; absent while AMPM has no channel to open. */
  readonly chat?: Action | undefined;
  /** The photograph behind the thanks, rendered by the server (`OpeningPhoto`). */
  readonly art: ReactNode;
}

type ReachLineProps = Pick<RequestReceivedProps, "lead" | "reach" | "reachVia" | "purpose">;

/** The line naming how AMPM will reach them, with the address kept whole and in tabular figures. */
function ReachLine({ lead, reach, reachVia, purpose }: ReachLineProps) {
  return (
    <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>
      {lead}
      {reach ? (
        <>
          {` ${reachVia[reach.channel]} `}
          <span className="font-sans-bold tabular-nums text-primary web:font-bold">
            {reach.address}
          </span>
          {` ${purpose}`}
        </>
      ) : null}
    </p>
  );
}

type WaysOnProps = Pick<RequestReceivedProps, "action" | "chat"> & { readonly isGold: boolean };

/** The way on, and AMPM's WhatsApp beside it. Gold where nothing else on the page is to be pressed. */
function WaysOn({ action, chat, isGold }: WaysOnProps) {
  return (
    <div className="flex flex-col items-start gap-3 md:flex-row">
      <ButtonLink href={action.href} variant={isGold ? "gold" : "secondary"} size="lg">
        {action.label}
      </ButtonLink>
      {chat ? (
        <ButtonLink href={chat.href} variant="secondary" size="lg" icon="message-circle">
          {chat.label}
        </ButtonLink>
      ) : null}
    </div>
  );
}

/** What to know meanwhile, and the way on. */
function Meanwhile({ steps, stepsTitle, action, chat }: RequestReceivedProps) {
  return (
    <Band ground="ivory" className="gap-8 md:gap-10 xl:py-20">
      {stepsTitle ? <SectionHeading>{stepsTitle}</SectionHeading> : null}
      <RuledRows rows={steps.map(({ title, detail }) => ({ title, children: detail }))} />
      <WaysOn action={action} chat={chat} isGold={false} />
    </Band>
  );
}

/**
 * PUB-09, the request received (AsThanks): the thanks on a photograph, with the line naming how AMPM will reach them, and
 * under it what to know meanwhile. It replaces the form in place, so it takes focus: screen readers read it, and it
 * scrolls into view.
 */
export function RequestReceived(props: RequestReceivedProps) {
  const { title, steps, action, chat, art, ...line } = props;
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <div role="status" className="flex grow flex-col">
      <OpeningFrame
        art={art}
        headingId={RECEIVED_HEADING_ID}
        heading={
          <SectionHeading as="h1" id={RECEIVED_HEADING_ID} headingRef={headingRef}>
            {title}
          </SectionHeading>
        }
      >
        <ReachLine {...line} />
        {steps.length === 0 ? <WaysOn action={action} chat={chat} isGold /> : null}
      </OpeningFrame>
      {steps.length > 0 ? <Meanwhile {...props} /> : null}
    </div>
  );
}
