"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ApiProvider, useRequestAccessHelp } from "@ampm/api-client";
import { accessHelpRequest, type AccessHelpRequest } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";
import { TextAreaField, TextField, useFocusFirstError } from "@ampm/web-forms";

import { ButtonLink } from "@/components/site/button-link";
import { SectionHeading } from "@/components/site/section-heading";
import { env } from "@/env";

import { BotCheckField } from "../bot-check/bot-check-field";
import { useBotCheck } from "../bot-check/use-bot-check";
import { BOT_CHECK_ID, CONTACT_HEADING_ID, RECEIVED_HEADING_ID } from "../contact/contact-ids";
import { ENQUIRY_COPY } from "../contact/enquiry-copy";
import { PrivacyLine } from "../contact/privacy-line";
import { FormActions } from "../enquiry-fields";
import { sendFailureOf } from "../enquiry-payload";
import { ACCESS_HELP_ACTIONS, ACCESS_HELP_COPY as COPY } from "./access-help-copy";

type Fields = Pick<AccessHelpRequest, "name" | "email" | "message">;
const EMPTY: Fields = { name: "", email: "", message: "" };

/**
 * The form checked by the shared schema (contract-first): the request to send, or each field's first
 * message by its name.
 *
 * @example
 * accessHelpStep({ name: "", email: "x", message: "" }, null).kind; // "invalid"
 */
export function accessHelpStep(
  fields: Fields,
  botToken: string | null,
):
  | { readonly kind: "send"; readonly request: AccessHelpRequest }
  | { readonly kind: "invalid"; readonly errors: Record<string, string> } {
  const parsed = accessHelpRequest.safeParse({ ...fields, botToken: botToken ?? undefined });
  if (parsed.success) return { kind: "send", request: parsed.data };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? "");
    errors[key] ??= issue.message;
  }
  return { kind: "invalid", errors };
}

/** The form's state and handlers: typed fields, the shared check, then the send with a fresh token. */
function useAccessHelpForm() {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<AccessHelpRequest | null>(null);
  const formRef = useFocusFirstError(errors);
  const send = useRequestAccessHelp();
  const botCheck = useBotCheck(env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
  const onText = (key: keyof Fields) => (event: { target: { value: string } }) =>
    setFields((prev) => ({ ...prev, [key]: event.target.value }));
  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const step = accessHelpStep(fields, botCheck.token);
    setErrors(step.kind === "invalid" ? step.errors : {});
    if (step.kind !== "send") return;
    // A token is good for one request: spend it now, so a failed send waits for a new one.
    botCheck.reset();
    send.mutate(step.request, { onSuccess: () => setSent(step.request) });
  }
  return { formRef, fields, errors, onText, onSubmit, send, botCheck, sent };
}

/** Who is asking, where to answer them, and what goes wrong. */
function AccessHelpFields({
  fields,
  errors,
  onText,
}: Pick<ReturnType<typeof useAccessHelpForm>, "fields" | "errors" | "onText">) {
  return (
    <>
      <TextField
        id="name"
        label={COPY.name}
        value={fields.name}
        onChange={onText("name")}
        error={errors["name"]}
        required
        autoComplete="name"
      />
      <TextField
        id="email"
        label={COPY.email}
        value={fields.email}
        onChange={onText("email")}
        error={errors["email"]}
        required
        type="email"
        autoComplete="email"
        placeholder={COPY.emailPlaceholder}
      />
      <TextAreaField
        id="message"
        label={COPY.message}
        help={COPY.messageHelp}
        value={fields.message}
        onChange={onText("message")}
        error={errors["message"]}
      />
    </>
  );
}

/** The form: name, email and message, the bot check above Send. */
function AccessHelpEntry({ form }: { readonly form: ReturnType<typeof useAccessHelpForm> }) {
  const { formRef, fields, errors, onText, onSubmit, send, botCheck } = form;
  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={onSubmit}
      aria-labelledby={CONTACT_HEADING_ID}
      className="flex flex-col gap-4.5"
    >
      <AccessHelpFields fields={fields} errors={errors} onText={onText} />
      <BotCheckField
        id={BOT_CHECK_ID}
        copy={ENQUIRY_COPY.botCheck}
        check={botCheck.check}
        containerRef={botCheck.ref}
        onRetry={botCheck.reset}
      />
      <FormActions
        isWide
        isPending={send.isPending}
        canSend={botCheck.token !== null}
        failure={sendFailureOf(send.error)}
        copy={ACCESS_HELP_ACTIONS}
      />
      <PrivacyLine text={COPY.privacy} linkLabel={COPY.privacyLink} newTab={COPY.newTab} />
    </form>
  );
}

/** The thanks in the form's place: how AMPM will answer, and the way on. It takes focus, so that it is read out. */
function AccessHelpSent({ request }: { readonly request: AccessHelpRequest }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  const first = request.name.trim().split(/\s+/)[0] ?? request.name;
  return (
    <div role="status" className="flex flex-col items-start gap-5">
      <SectionHeading as="h1" size="band" id={RECEIVED_HEADING_ID} headingRef={headingRef}>
        {COPY.thanksTitle(first)}
      </SectionHeading>
      <p className={cn(textStyles({ tone: "body" }), "break-words")}>
        {`${COPY.received} ${COPY.reach} `}
        <strong className={textStyles({ weight: "bold" })}>{request.email}</strong>
        {` ${COPY.purpose}`}
      </p>
      <ButtonLink href="/" size="lg" className="mt-2">
        {COPY.backHome}
      </ButtonLink>
    </div>
  );
}

export interface AccessHelpFormProps {
  /** The heading and what happens, over the form; rendered on the server like the rest. */
  readonly intro: ReactNode;
  /** The help under the form. */
  readonly footer: ReactNode;
}

/** The form between its words, or the same receipt for everyone once it is sent. */
function AccessHelpBody({ intro, footer }: AccessHelpFormProps) {
  const form = useAccessHelpForm();
  if (form.sent) return <AccessHelpSent request={form.sent} />;
  return (
    <>
      {intro}
      <AccessHelpEntry form={form} />
      {footer}
    </>
  );
}

/**
 * AUTH-04 access help (W6 slice 6a, D-230; AHelp): "Need access? Contact AMPM" from either sign-in
 * screen lands here. Name, email and message go to Sales as a lead under Access help; no account is
 * created, and the receipt is the same whoever asks. Bot-checked by Turnstile, as the enquiry form is.
 */
export function AccessHelpForm(props: AccessHelpFormProps) {
  return (
    <ApiProvider baseUrl={env.NEXT_PUBLIC_API_URL}>
      <AccessHelpBody {...props} />
    </ApiProvider>
  );
}
