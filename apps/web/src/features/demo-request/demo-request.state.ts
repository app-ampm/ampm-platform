import type { CodeChannel, DemoCodeSent, DemoOpened, LeadEnquiryRequest } from "@ampm/core";

/*
 * Asking for the demo, step by step (D-442): the enquiry form, the code, and what the code led to. Pure, so every turn it
 * can take is tested without a page.
 */

/** A request whose code is on its way. */
export interface AskedDemo {
  readonly request: LeadEnquiryRequest;
  readonly sent: DemoCodeSent;
  /** When another code may be asked for, on this device's clock. */
  readonly resendAt: number;
}

/** A refusal over the code, and which button it holds back until `retryAt` (this device's clock). */
export interface DemoNotice {
  readonly message: string;
  readonly holds?: "verify" | "resend" | undefined;
  readonly retryAt?: number | undefined;
}

export type DemoState =
  /** The enquiry form. `replaces` is their own request of a moment ago, which a corrected form stands in for. */
  | {
      readonly step: "form";
      readonly replaces?: string | undefined;
      readonly refusal?: string | undefined;
    }
  | {
      readonly step: "code";
      readonly asked: AskedDemo;
      readonly code: string;
      readonly codeError?: string | undefined;
      readonly notice?: DemoNotice | undefined;
      /** A second or third code was sent: said once, politely. */
      readonly isResent: boolean;
    }
  | { readonly step: "done"; readonly asked: AskedDemo; readonly opened: DemoOpened };

export type DemoEvent =
  | { readonly type: "sent"; readonly asked: AskedDemo }
  | { readonly type: "resent"; readonly sent: DemoCodeSent; readonly resendAt: number }
  | { readonly type: "typed"; readonly code: string }
  | { readonly type: "codeRefused"; readonly message: string }
  | { readonly type: "noticed"; readonly notice: DemoNotice }
  /** Back to the form, to correct it or because the request can't be used any more. */
  | { readonly type: "backToForm"; readonly refusal?: string | undefined }
  | { readonly type: "opened"; readonly opened: DemoOpened };

export const DEMO_FORM: DemoState = { step: "form" };

/** A new code is a new field: nothing said about the last one stays. */
function codeStep(asked: AskedDemo, isResent: boolean): DemoState {
  return { step: "code", asked, code: "", isResent };
}

/**
 * The next state. An answer that arrives after the visitor went back to the form changes nothing.
 *
 * @example
 * demoReducer(DEMO_FORM, { type: "sent", asked }); // { step: "code", asked, code: "", isResent: false }
 */
export function demoReducer(state: DemoState, event: DemoEvent): DemoState {
  if (event.type === "sent") return codeStep(event.asked, false);
  if (event.type === "backToForm") {
    const replaces = state.step === "code" ? state.asked.sent.requestId : undefined;
    return { step: "form", replaces, refusal: event.refusal };
  }
  if (state.step !== "code") return state;
  const { asked } = state;
  switch (event.type) {
    case "resent":
      return codeStep({ ...asked, sent: event.sent, resendAt: event.resendAt }, true);
    case "typed":
      return { ...state, code: event.code, codeError: undefined };
    case "codeRefused":
      return { ...state, codeError: event.message, notice: undefined };
    case "noticed":
      return { ...state, notice: event.notice };
    case "opened":
      return { step: "done", asked, opened: event.opened };
  }
}

/** An address the code went to, and how it travelled. */
export interface CodeDestination {
  readonly way: CodeChannel;
  readonly address: string;
}

/**
 * Where the code went, from what the API says carried it and what they typed.
 *
 * @example
 * destinationsOf({ by: ["whatsapp", "email"] }, { phone: "+919876543210", email: "a@example.com" });
 * // [{ way: "whatsapp", address: "+919876543210" }, { way: "email", address: "a@example.com" }]
 */
export function destinationsOf(
  { by }: Pick<DemoCodeSent, "by">,
  { phone, email }: Pick<LeadEnquiryRequest, "phone" | "email">,
): readonly CodeDestination[] {
  return by.flatMap((way) => {
    const address = way === "email" ? email : phone;
    return address ? [{ way, address }] : [];
  });
}

/**
 * The name a page greets somebody by.
 *
 * @example
 * greetingName("Ananya Rao"); // "Ananya"
 */
export function greetingName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}
