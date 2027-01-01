"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ApiProvider, useSubmitEnquiry } from "@ampm/api-client";
import { cn, textStyles } from "@ampm/ui/styles";
import { LineFields, useFocusFirstError } from "@ampm/web-forms";

import { env } from "@/env";
import { ANALYTICS_EVENTS, trackEvent } from "@/features/analytics/track-event";
import { DemoCodeStep } from "@/features/demo-request/demo-code-step";
import { DemoOutcome } from "@/features/demo-request/demo-outcome";
import { useDemoRequest } from "@/features/demo-request/use-demo-request";

import { BotCheckField } from "./bot-check/bot-check-field";
import { useBotCheck } from "./bot-check/use-bot-check";
import { BOT_CHECK_ID, CHAT_ANCHOR_ID, ENQUIRY_HEADING_ID } from "./contact/contact-ids";
import type { ReceivedRequest } from "./contact/contact-request";
import {
  formAsideColumnStyles,
  formAsideStyles,
  formColumnStyles,
  formGridStyles,
  formGroundStyles,
  formLayoutStyles,
} from "./contact/contact.styles";
import { ENQUIRY_COPY } from "./contact/enquiry-copy";
import { PrivacyLine } from "./contact/privacy-line";
import {
  ConsentFields,
  DEMO_ACTIONS,
  EMPTY,
  FormActions,
  IdentityFields,
  ReplyFields,
  ThankYou,
  WeddingFields,
  withText,
  type FieldGroupProps,
  type FormFields,
} from "./enquiry-fields";
import { sendFailureOf, submitStep } from "./enquiry-payload";
import { SectionHeading } from "./site/section-heading";

/*
 * PUB-06 — the public enquiry and demo-request form (Module B CRM, feature 8.1). An enquiry goes to
 * /crm/enquiries, which checks the Cloudflare Turnstile token, captures consent, flags a duplicate for Sales
 * and notifies them. With the demo ticked it goes to /crm/demo-requests instead, which sends a code to the
 * mobile and the email; the code opens the demo at once, with nobody at AMPM in between (D-442). A client's
 * own account is still AMPM's to open. Validation reuses the one Zod schema from @ampm/core (contract-first).
 */

export interface ContactFormProps {
  /** How the page opens (its photograph and heading), rendered on the server; the thanks takes its place. */
  readonly intro: ReactNode;
  /** What stands beside the form: AMPM's channels and what happens next. */
  readonly aside: ReactNode;
  /** The photograph behind the thanks, rendered on the server too. */
  readonly receivedArt: ReactNode;
  /** The names of the destinations the team marks public, for the place's pills (D-241). */
  readonly destinations: readonly string[];
  /** Opens on the demo request: the page was reached through `/contact?type=demo`. */
  readonly initialRequestedDemo: boolean;
  /** What a link wrote in: a destination page's place, or the home page's first questions. */
  readonly prefilled?: PrefilledEnquiry | undefined;
  /** The form is where "Chat with AMPM" lands while AMPM's channels have no addresses. */
  readonly isChatAnchor: boolean;
}

/** The answers a link to the page may carry: the wedding, never the person. */
export type PrefilledEnquiry = Partial<
  Pick<FormFields, "destinationText" | "guestEstimate" | "tentativeDateFrom" | "tentativeDateTo">
>;

/** The contact page's enquiry form and its confirmation, wired to the API through a scoped provider. */
export function ContactForm(props: ContactFormProps) {
  return (
    <ApiProvider baseUrl={env.NEXT_PUBLIC_API_URL}>
      <EnquiryForm {...props} />
    </ApiProvider>
  );
}

/** The request AMPM accepted: the first name it sent back and what the form sent. */
interface Received {
  readonly firstName: string;
  readonly request: ReceivedRequest;
}

/**
 * The form's state. A demo link followed while the page is open (the bar's "Free demo" on
 * /contact) ticks the demo request and brings the form back, keeping what was typed:
 * React's pattern for state that follows a prop. A code already sent keeps its place: the bar's button must
 * not take away the field it is to be typed in.
 */
function useEnquiryState(initialRequestedDemo: boolean, prefilled: PrefilledEnquiry | undefined) {
  const [fields, setFields] = useState<FormFields>({
    ...EMPTY,
    ...prefilled,
    requestedDemo: initialRequestedDemo,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [received, setReceived] = useState<Received | null>(null);
  const [linkedDemo, setLinkedDemo] = useState(initialRequestedDemo);
  if (linkedDemo !== initialRequestedDemo) {
    setLinkedDemo(initialRequestedDemo);
    setFields((prev) => ({ ...prev, requestedDemo: initialRequestedDemo }));
    setReceived(null);
  }
  return { fields, setFields, errors, setErrors, received, setReceived };
}

/**
 * The handlers: fields change as typed; submit validates with the shared schema, then posts with the
 * bot check's token.
 */
function useEnquiryForm(initialRequestedDemo: boolean, prefilled: PrefilledEnquiry | undefined) {
  const { fields, setFields, errors, setErrors, received, setReceived } = useEnquiryState(
    initialRequestedDemo,
    prefilled,
  );
  const formRef = useFocusFirstError(errors);
  const submit = useSubmitEnquiry();
  const demo = useDemoRequest();
  const botCheck = useBotCheck(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, { theme: "light" });

  const onText: FieldGroupProps["onText"] = (key) => (event) =>
    setFields((prev) => withText(prev, key, event.target.value));
  const onCheck: FieldGroupProps["onCheck"] = (key) => (event) =>
    setFields((prev) => ({ ...prev, [key]: event.target.checked }));

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const step = submitStep(fields, botCheck.token);
    setErrors(step.kind === "invalid" ? step.errors : {});
    if (step.kind !== "send") return;
    const { request } = step;
    // A token is good for one request: spend it now, so the widget is already checking again (and
    // Send waits for the new token) if this send fails.
    botCheck.reset();
    if (request.requestedDemo) {
      demo.ask(request, (field, message) => setErrors({ [field]: message }));
      return;
    }
    submit.mutate(request, {
      onSuccess: (result) => {
        setReceived({ firstName: result.firstName, request });
        trackEvent(ANALYTICS_EVENTS.enquirySent);
      },
    });
  }

  const groupProps: FieldGroupProps = { fields, errors, onText, onCheck };
  return { formRef, groupProps, onSubmit, submit, demo, received, botCheck };
}

type EnquiryFormState = ReturnType<typeof useEnquiryForm>;

/** What takes the form's place: the code a demo waits for, what it led to, or the enquiry's thanks. */
function AfterSend({
  form: { demo, received },
  art,
}: {
  readonly form: EnquiryFormState;
  readonly art: ReactNode;
}) {
  if (demo.state.step === "code") return <DemoCodeStep state={demo.state} demo={demo} />;
  if (demo.state.step === "done") return <DemoOutcome state={demo.state} art={art} />;
  if (!received) return null;
  return <ThankYou firstName={received.firstName} request={received.request} art={art} />;
}

/**
 * The page body (AsContact): how it opens, then the ivory form with what happens next beside it; once it was sent, the
 * demo's code or the confirmation (AsThanks) takes the page's place.
 */
function EnquiryForm({
  intro,
  aside,
  receivedArt,
  destinations,
  initialRequestedDemo,
  prefilled,
  isChatAnchor,
}: ContactFormProps) {
  const form = useEnquiryForm(initialRequestedDemo, prefilled);
  const chatId = isChatAnchor ? CHAT_ANCHOR_ID : undefined;
  if (form.received || form.demo.state.step !== "form")
    return (
      <div id={chatId} className="flex grow flex-col">
        <AfterSend form={form} art={receivedArt} />
      </div>
    );
  return (
    <>
      {intro}
      <div className={formLayoutStyles}>
        <EnquiryCard form={form} destinations={destinations} chatId={chatId} />
        <div className={formAsideStyles}>
          <div className={formAsideColumnStyles}>{aside}</div>
        </div>
      </div>
    </>
  );
}

interface EnquiryCardProps extends Pick<ContactFormProps, "destinations"> {
  readonly form: EnquiryFormState;
  readonly chatId: string | undefined;
}

/** Send, in the words of what it does: an enquiry goes to AMPM, a demo waits for a code. */
function SendActions({ form }: { readonly form: EnquiryFormState }) {
  const { submit, demo, botCheck } = form;
  const isDemo = form.groupProps.fields.requestedDemo;
  return (
    <FormActions
      isPending={submit.isPending || demo.isAsking}
      canSend={botCheck.token !== null}
      failure={isDemo ? undefined : sendFailureOf(submit.error)}
      refusal={isDemo ? demo.formRefusal : undefined}
      copy={isDemo ? DEMO_ACTIONS : undefined}
    />
  );
}

/** Under the button: what has to be filled in, and what AMPM does with it. */
function UnderSend() {
  return (
    <div className="flex flex-col gap-1">
      <p className={cn(textStyles({ variant: "bodySmall", tone: "muted" }))}>
        {ENQUIRY_COPY.needed}
      </p>
      <PrivacyLine
        text={ENQUIRY_COPY.privacy}
        linkLabel={ENQUIRY_COPY.privacyLink}
        newTab={ENQUIRY_COPY.newTab}
      />
    </div>
  );
}

/** The enquiry on ivory: the wedding first, then who asks, the demo and the news, and the bot check above Send. */
function EnquiryCard({ form, destinations, chatId }: EnquiryCardProps) {
  const { formRef, groupProps, onSubmit, botCheck } = form;
  return (
    <form
      ref={formRef}
      id={chatId}
      noValidate
      onSubmit={onSubmit}
      aria-labelledby={ENQUIRY_HEADING_ID}
      className={formGroundStyles}
    >
      <div className={formColumnStyles}>
        <SectionHeading id={ENQUIRY_HEADING_ID}>{ENQUIRY_COPY.form}</SectionHeading>
        <LineFields>
          <div className={formGridStyles}>
            <WeddingFields {...groupProps} destinations={destinations} />
            <IdentityFields {...groupProps} />
            <ReplyFields {...groupProps} />
          </div>
        </LineFields>
        <ConsentFields {...groupProps} />
        <BotCheckField
          id={BOT_CHECK_ID}
          copy={ENQUIRY_COPY.botCheck}
          check={botCheck.check}
          containerRef={botCheck.ref}
          onRetry={botCheck.reset}
        />
        <SendActions form={form} />
        <UnderSend />
      </div>
    </form>
  );
}
