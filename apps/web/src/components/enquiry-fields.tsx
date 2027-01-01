import type { ReactNode } from "react";

import { DIAL_CODES, HOME_COUNTRY, indiaDay, readTypedPhone } from "@ampm/core";
import { buttonLabelStyles, buttonStyles, calloutStyles, cn, textStyles } from "@ampm/ui/styles";
import {
  CheckboxField,
  ChoiceSegments,
  PhoneField,
  TextAreaField,
  TextField,
  type ChoiceOption,
} from "@ampm/web-forms";

import { channelHref } from "./contact/contact-channels";
import { BOT_CHECK_STATUS_ID } from "./contact/contact-ids";
import { fullRowStyles } from "./contact/contact.styles";
import { reachOf, type ReceivedRequest } from "./contact/contact-request";
import { DateRangeField } from "./contact/date-range-field";
import { DestinationField } from "./contact/destination-field";
import { ENQUIRY_COPY as COPY } from "./contact/enquiry-copy";
import { RequestReceived } from "./contact/request-received";

/*
 * PUB-06 form parts: the field groups the enquiry form composes, drawn with the site's fields from
 * @ampm/web-forms and the pieces in ./contact (Web-Contact, Web-Thanks). Kept apart from the form's state
 * so each piece stays small (code.md). Their words are ENQUIRY_COPY (./contact/enquiry-copy) pending the
 * public site's i18n; the validation messages are the shared schema's.
 */

export interface FormFields {
  name: string;
  email: string;
  /** The mobile as typed; `phoneCountry` is the country chosen beside it, whose code it goes with. */
  phone: string;
  phoneCountry: string;
  contactPreference: string;
  tentativeDateFrom: string;
  tentativeDateTo: string;
  destinationText: string;
  guestEstimate: string;
  requirements: string;
  requestedDemo: boolean;
  consentMarketing: boolean;
}

export const EMPTY: FormFields = {
  name: "",
  email: "",
  phone: "",
  phoneCountry: HOME_COUNTRY,
  contactPreference: "",
  tentativeDateFrom: "",
  tentativeDateTo: "",
  destinationText: "",
  guestEstimate: "",
  requirements: "",
  requestedDemo: false,
  consentMarketing: false,
};

/**
 * The form after a field was typed in. A mobile that comes with its country's code (the browser fills it in so, and people
 * paste it) moves the country with it.
 *
 * @example
 * withText(EMPTY, "phone", "+44 7911 123456"); // phoneCountry "GB", phone "7911 123456"
 */
export function withText(fields: FormFields, key: keyof FormFields, value: string): FormFields {
  if (key !== "phone") return { ...fields, [key]: value };
  const { country, number } = readTypedPhone(fields.phoneCountry, value);
  return { ...fields, phone: number, phoneCountry: country };
}

/**
 * The reply channels (`contactPreference`) in the board's order, then "Any": no preference, the value
 * "" that `toPayload` sends as none. It is chosen until the visitor picks a channel, and it lets a
 * mis-tap be taken back (a radio cannot be cleared).
 */
const REACH_OPTIONS: readonly ChoiceOption[] = [
  { value: "whatsapp", label: COPY.reachOptions.whatsapp, icon: "message-circle" },
  { value: "phone", label: COPY.reachOptions.phone, icon: "phone" },
  { value: "email", label: COPY.reachOptions.email, icon: "mail" },
  { value: "", label: COPY.reachOptions.any },
];

export interface FieldGroupProps {
  readonly fields: FormFields;
  readonly errors: Record<string, string>;
  readonly onText: (key: keyof FormFields) => (event: { target: { value: string } }) => void;
  readonly onCheck: (key: keyof FormFields) => (event: { target: { checked: boolean } }) => void;
}

type TextKey = {
  [Key in keyof FormFields]: FormFields[Key] extends string ? Key : never;
}[keyof FormFields];

/** A text field's id, value, change handler and error, all keyed by its form field. */
function bindText({ fields, errors, onText }: FieldGroupProps, key: TextKey) {
  return { id: key, value: fields[key], onChange: onText(key), error: errors[key] };
}

/** Who they are: their name, the email AMPM always needs, and a mobile number of any country, which may be left out. */
export function IdentityFields(props: FieldGroupProps) {
  return (
    <>
      <TextField
        {...bindText(props, "name")}
        label={COPY.name}
        required
        autoComplete="name"
        className={fullRowStyles}
      />
      <TextField
        {...bindText(props, "email")}
        label={COPY.email}
        required
        help={props.fields.requestedDemo ? COPY.demoEmailHelp : undefined}
        type="email"
        autoComplete="email"
        placeholder={COPY.emailPlaceholder}
      />
      <PhoneField
        {...bindText(props, "phone")}
        label={COPY.phone}
        country={props.fields.phoneCountry}
        countries={DIAL_CODES}
        onCountryChange={props.onText("phoneCountry")}
        countryLabel={COPY.phoneCountry}
      />
    </>
  );
}

export interface WeddingFieldsProps extends FieldGroupProps {
  /** The public destinations' names, for the pills; none while the API cannot say. */
  readonly destinations: readonly string[];
}

/** The celebration: the place, rough dates and how many people. */
export function WeddingFields({ destinations, ...props }: WeddingFieldsProps) {
  return (
    <>
      <DestinationField {...bindText(props, "destinationText")} names={destinations} />
      <DateRangeField
        legend={COPY.dates}
        optionalText={COPY.datesHint}
        from={{ ...bindText(props, "tentativeDateFrom"), label: COPY.dateFrom }}
        to={{ ...bindText(props, "tentativeDateTo"), label: COPY.dateTo }}
        min={indiaDay(new Date())}
      />
      <TextField
        {...bindText(props, "guestEstimate")}
        label={COPY.guests}
        help={COPY.guestsHint}
        type="number"
        min={0}
        inputMode="numeric"
      />
    </>
  );
}

/** How AMPM answers, the way they would rather be reached, and anything else to say. */
export function ReplyFields(props: FieldGroupProps) {
  return (
    <>
      <ChoiceSegments
        name="contactPreference"
        legend={COPY.contact}
        look="outline"
        options={REACH_OPTIONS}
        value={props.fields.contactPreference}
        onChange={props.onText("contactPreference")}
        error={props.errors["contactPreference"]}
        className={fullRowStyles}
      />
      <TextAreaField
        {...bindText(props, "requirements")}
        label={COPY.requirements}
        className={fullRowStyles}
      />
    </>
  );
}

/** The demo request and the marketing consent (AC-01.1/AC-01.2). */
export function ConsentFields({ fields, onCheck }: FieldGroupProps) {
  return (
    <div className="flex flex-col gap-2">
      <CheckboxField
        id="requestedDemo"
        label={COPY.demo}
        detail={COPY.demoDetail}
        checked={fields.requestedDemo}
        onChange={onCheck("requestedDemo")}
      />
      <CheckboxField
        id="consentMarketing"
        label={COPY.consent}
        checked={fields.consentMarketing}
        onChange={onCheck("consentMarketing")}
      />
    </div>
  );
}

/** Why the last send failed: too many sends, a bot-check token the API refused, or anything else. */
export type SendFailure = "rate_limited" | "bot_check" | "other";

const FAILURE_COPY: Record<SendFailure, string> = {
  rate_limited: COPY.rateLimited,
  bot_check: COPY.botCheckRefused,
  other: COPY.failed,
};

/** The words of a form's foot: Send, while sending, and each failure. */
export interface FormActionsCopy {
  readonly submit: string;
  readonly submitting: string;
  readonly failures: Readonly<Record<SendFailure, string>>;
}

const ENQUIRY_ACTIONS: FormActionsCopy = {
  submit: COPY.submit,
  submitting: COPY.submitting,
  failures: FAILURE_COPY,
};

/** The same with the demo ticked: what Send does then is send a code (D-442). */
export const DEMO_ACTIONS: FormActionsCopy = { ...ENQUIRY_ACTIONS, submit: COPY.submitDemo };

export interface FormActionsProps {
  readonly isPending: boolean;
  /** False until the bot check has a token for Send to carry; Send waits, dashed, until then. */
  readonly canSend: boolean;
  /** Why the last send failed, if it did. */
  readonly failure: SendFailure | undefined;
  /** The API's own words for it (a demo request's limits), said instead of the form's. */
  readonly refusal?: string | undefined;
  /** Another form's words (access help, D-230); the enquiry's by default. */
  readonly copy?: FormActionsCopy | undefined;
  /** As wide as the form at a desk too, where it stands in a narrow column. */
  readonly isWide?: boolean | undefined;
}

/**
 * The error notice and the gold "Send enquiry" at the foot of the form. Send is described
 * by the bot check's status line, which says why it waits.
 */
export function FormActions({
  isPending,
  canSend,
  failure,
  refusal,
  copy = ENQUIRY_ACTIONS,
  isWide = false,
}: FormActionsProps) {
  const isWaiting = !canSend && !isPending;
  const notice = refusal ?? (failure ? copy.failures[failure] : undefined);
  return (
    <>
      {notice ? (
        <p
          role="alert"
          className={cn(
            calloutStyles({ look: "needs" }),
            textStyles({ variant: "bodySmall", tone: "primary" }),
          )}
        >
          {notice}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={isPending || !canSend}
        aria-busy={isPending}
        aria-describedby={BOT_CHECK_STATUS_ID}
        className={cn(
          buttonStyles({ variant: "gold", size: "lg", fullWidth: true, disabled: isWaiting }),
          !isWide && "md:w-auto md:self-start",
        )}
      >
        <span className={buttonLabelStyles({ variant: "gold", size: "lg", disabled: isWaiting })}>
          {isPending ? copy.submitting : copy.submit}
        </span>
      </button>
    </>
  );
}

export interface ThankYouProps {
  readonly firstName: string;
  /** The request as sent, for the line naming how AMPM will reach them; never read from the URL. */
  readonly request: ReceivedRequest;
  readonly art: ReactNode;
}

/**
 * PUB-09 — the confirmation shown after an enquiry (AsThanks); a demo opens instead (`DemoOutcome`). "Message us now" opens
 * AMPM's WhatsApp, so it shows only once AMPM has given the number.
 */
export function ThankYou({ firstName, request, art }: ThankYouProps) {
  const whatsApp = channelHref("whatsapp");
  return (
    <RequestReceived
      title={COPY.thanksTitle(firstName)}
      lead={COPY.received}
      reach={reachOf(request)}
      reachVia={COPY.reachVia}
      purpose={COPY.purpose}
      steps={COPY.steps}
      stepsTitle={COPY.whileYouWait}
      action={{ label: COPY.destinations, href: "/destinations" }}
      chat={whatsApp ? { label: COPY.chat, href: whatsApp } : undefined}
      art={art}
    />
  );
}
