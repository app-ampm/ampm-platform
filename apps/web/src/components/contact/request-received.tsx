"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";
import { SectionHeading } from "@/components/site/section-heading";

import type { Reach, ReachChannel } from "./contact-request";
import { RECEIVED_HEADING_ID } from "./contact-ids";

/** Something that happens next: what, and a quieter line about it. */
export interface NextStep {
  readonly title: string;
  readonly detail?: string | undefined;
}

interface Action {
  readonly label: string;
  readonly href: string;
}

export interface RequestReceivedProps {
  /** "We’ve got it, Ananya. Thank you." */
  readonly title: string;
  /** "We have your enquiry." */
  readonly lead: string;
  /** The way AMPM will reach them and the address on it, from what they typed. */
  readonly reach: Reach | null;
  /** The words before the address on each channel ("Someone from AMPM will call you on"). */
  readonly reachVia: Readonly<Record<ReachChannel, string>>;
  /** The end of the line ("to fill in the rest."). */
  readonly purpose: string;
  /** What happens next; none where the button is all there is to do. */
  readonly steps: readonly NextStep[];
  /** The gold way on ("Look at destinations"). */
  readonly action: Action;
  /** "Message us now" and where it opens; absent while AMPM has no channel to open. */
  readonly chat?: Action | undefined;
  /** The peacock, drawn by the server so the form's bundle carries no drawings. */
  readonly art: ReactNode;
}

type ReachLineProps = Pick<RequestReceivedProps, "lead" | "reach" | "reachVia" | "purpose">;

/** The line naming how AMPM will reach them, with the address kept whole and in tabular figures. */
function ReachLine({ lead, reach, reachVia, purpose }: ReachLineProps) {
  return (
    <p className={cn(textStyles(), "text-lg md:max-w-xl md:text-xl")}>
      {lead}
      {reach ? (
        <>
          {` ${reachVia[reach.channel]} `}
          <span className="font-sans-bold tabular-nums web:font-bold">{reach.address}</span>
          {` ${purpose}`}
        </>
      ) : null}
    </p>
  );
}

/** What happens next: a gold number, what it is, and a line about it. */
function NextSteps({ steps }: { readonly steps: readonly NextStep[] }) {
  return (
    <ol className="flex flex-col gap-4.5">
      {steps.map((step, index) => (
        <li key={step.title} className="flex items-center gap-4">
          <span
            aria-hidden
            className={cn(
              textStyles({ variant: "stat", tone: "onBrand" }),
              "flex size-11 shrink-0 items-center justify-center rounded-full bg-brand text-2xl md:text-2xl",
            )}
          >
            {index + 1}
          </span>
          <span className="flex flex-col">
            <span className={cn(textStyles({ weight: "extrabold" }), "text-lg md:text-xl")}>
              {step.title}
            </span>
            {step.detail ? (
              <span className={cn(textStyles({ tone: "muted" }), "md:text-lg")}>{step.detail}</span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * PUB-09, the request received (Web-Thanks): the thanks in the page's largest type, the line naming how
 * AMPM will reach them, the next steps and the way on, beside the peacock, which on a phone comes first.
 * It replaces the form in place, so it takes focus: screen readers read it, and it scrolls into view.
 */
export function RequestReceived({
  title,
  steps,
  action,
  chat,
  art,
  ...line
}: RequestReceivedProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  return (
    <section
      role="status"
      aria-labelledby={RECEIVED_HEADING_ID}
      className="flex flex-col gap-6.5 md:gap-10 lg:flex-row-reverse lg:items-center lg:gap-16"
    >
      <div className="lg:w-2/5">{art}</div>
      <div className="flex flex-col gap-5 md:gap-6.5 lg:flex-1">
        <SectionHeading as="h1" id={RECEIVED_HEADING_ID} headingRef={headingRef}>
          {title}
        </SectionHeading>
        <ReachLine {...line} />
        {steps.length > 0 ? <NextSteps steps={steps} /> : null}
        <div className="flex flex-col gap-3 pt-1 md:flex-row">
          <ButtonLink href={action.href} size="xl">
            {action.label}
          </ButtonLink>
          {chat ? (
            <ButtonLink href={chat.href} variant="secondary" size="xl" icon="message-circle">
              {chat.label}
            </ButtonLink>
          ) : null}
        </div>
      </div>
    </section>
  );
}
