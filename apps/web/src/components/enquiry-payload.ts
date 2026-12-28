import {
  isAppError,
  leadEnquiryRequest,
  phoneOf,
  passedWeddingDate,
  type LeadEnquiryRequest,
} from "@ampm/core";
import type { ZodError } from "zod";

import { ENQUIRY_COPY } from "./contact/enquiry-copy";

import type { FormFields, SendFailure } from "./enquiry-fields";

/**
 * Turn the PUB-06 form's string fields into the enquiry request shape; empty strings become undefined.
 * `botToken` is the bot check's Cloudflare Turnstile token, which the API verifies with Cloudflare.
 */
export function toPayload(fields: FormFields, botToken: string | null): Record<string, unknown> {
  const text = (value: string) => (value.trim() === "" ? undefined : value.trim());
  return {
    name: fields.name,
    email: text(fields.email),
    phone: text(phoneOf(fields.phoneCountry, fields.phone)),
    contactPreference: text(fields.contactPreference),
    tentativeDateFrom: text(fields.tentativeDateFrom),
    tentativeDateTo: text(fields.tentativeDateTo),
    destinationText: text(fields.destinationText),
    guestEstimate: fields.guestEstimate.trim() === "" ? undefined : Number(fields.guestEstimate),
    requirements: text(fields.requirements),
    requestedDemo: fields.requestedDemo,
    consentMarketing: fields.consentMarketing,
    botToken: botToken ?? undefined,
  };
}

/** Map a Zod validation failure to one message per field for the form. */
export function fieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** What pressing Send does with the form as it stands. */
export type SubmitStep =
  | { readonly kind: "invalid"; readonly errors: Record<string, string> }
  | { readonly kind: "wait" }
  | { readonly kind: "send"; readonly request: LeadEnquiryRequest };

/**
 * What is wrong with the fields: the shared schema's messages, and a wedding day that has passed, which
 * depends on today and so is no part of the schema (D-268).
 */
function mistakesIn(fields: FormFields, error: ZodError | undefined): Record<string, string> {
  const passed = passedWeddingDate(fields, new Date());
  return {
    ...(passed === null ? {} : { [passed]: ENQUIRY_COPY.dayPassed }),
    ...(error ? fieldErrors(error) : {}),
  };
}

/**
 * Pressing Send: the fields are checked with the shared schema first, so their errors show whatever
 * the bot check is doing; without a token the form waits (a guard: Send is disabled then, and a
 * browser does not submit by Enter while the only submit button is disabled), and otherwise the
 * request carries the token.
 */
export function submitStep(fields: FormFields, botToken: string | null): SubmitStep {
  const parsed = leadEnquiryRequest.safeParse(toPayload(fields, botToken));
  const errors = mistakesIn(fields, parsed.error);
  if (!parsed.success || Object.keys(errors).length > 0) return { kind: "invalid", errors };
  return botToken === null ? { kind: "wait" } : { kind: "send", request: parsed.data };
}

/**
 * Why a send failed, for the notice above Send; undefined when it did not. The API names `botToken`
 * when Cloudflare refused the token (spent, expired or forged).
 */
export function sendFailureOf(error: unknown): SendFailure | undefined {
  if (!error) return undefined;
  if (!isAppError(error)) return "other";
  if (error.code === "rate_limited") return "rate_limited";
  const isBotCheck =
    error.code === "validation_failed" &&
    (error.details ?? []).some((detail) => detail.path === "botToken");
  return isBotCheck ? "bot_check" : "other";
}
