"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { ApiProvider, useRequestAccessHelp } from "@ampm/api-client";
import { accessHelpRequest, type AccessHelpRequest } from "@ampm/core";
import { TextAreaField, TextField, useFocusFirstError } from "@ampm/web-forms";

import { Band } from "@/components/site/band";
import { env } from "@/env";

import { BotCheckField } from "../bot-check/bot-check-field";
import { useBotCheck } from "../bot-check/use-bot-check";
import { BOT_CHECK_ID, CONTACT_HEADING_ID } from "../contact/contact-ids";
import { ENQUIRY_COPY } from "../contact/enquiry-copy";
import { PrivacyLine } from "../contact/privacy-line";
import { RequestReceived } from "../contact/request-received";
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
        isPending={send.isPending}
        canSend={botCheck.token !== null}
        failure={sendFailureOf(send.error)}
        copy={ACCESS_HELP_ACTIONS}
      />
      <PrivacyLine text={COPY.privacy} linkLabel={COPY.privacyLink} newTab={COPY.newTab} />
    </form>
  );
}

export interface AccessHelpFormProps {
  /** The heading and what happens, over the form; rendered on the server like the rest. */
  readonly intro: ReactNode;
  /** The help under the form. */
  readonly footer: ReactNode;
  /** The photograph that fills the page's other half at a desk. */
  readonly picture: ReactNode;
  /** The photograph beside the thanks. */
  readonly receivedArt: ReactNode;
}

/** The page body: the picture beside the form at a desk; the same receipt for everyone once sent. */
function AccessHelpBody({ intro, footer, picture, receivedArt }: AccessHelpFormProps) {
  const form = useAccessHelpForm();
  if (form.sent) {
    const first = form.sent.name.trim().split(/\s+/)[0] ?? form.sent.name;
    return (
      <Band className="pt-2 md:pt-10 xl:pt-10">
        <RequestReceived
          title={COPY.thanksTitle(first)}
          lead={COPY.received}
          reach={{ channel: "email", address: form.sent.email }}
          reachVia={COPY.reachVia}
          purpose={COPY.purpose}
          steps={COPY.steps}
          action={{ label: COPY.backHome, href: "/" }}
          art={receivedArt}
        />
      </Band>
    );
  }
  return (
    <div className="flex flex-1">
      {picture}
      <div className="flex flex-1 flex-col items-center px-5 pb-13 pt-2 md:px-10 md:py-10">
        <div className="flex w-full max-w-md flex-col gap-4.5">
          {intro}
          <AccessHelpEntry form={form} />
          {footer}
        </div>
      </div>
    </div>
  );
}

/**
 * AUTH-04 access help (W6 slice 6a, D-230; Staff-Help): "Need access? Contact AMPM" from either sign-in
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
