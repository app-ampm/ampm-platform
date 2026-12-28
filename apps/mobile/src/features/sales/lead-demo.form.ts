import {
  emailAddress,
  HOME_COUNTRY,
  indianPhone,
  phoneOf,
  readTypedPhone,
  type LeadDemoGrantRequest,
  type LeadDemoView,
  type LeadView,
  type TypedPhone,
} from "@ampm/core";

/** What Sales types to open a demo: the mobile, the email, or both the prospect will sign in with. */
export interface DemoGrantDraft {
  readonly phone: TypedPhone;
  readonly email: string;
}

export interface DemoGrantErrors {
  readonly phone?: string | undefined;
  readonly email?: string | undefined;
}

/** Starts from the closed demo's addresses, else the lead's own. */
export function demoGrantDraft(lead: LeadView, demo: LeadDemoView | null): DemoGrantDraft {
  return {
    phone: readTypedPhone(HOME_COUNTRY, demo?.phone ?? lead.phone ?? ""),
    email: demo?.email ?? lead.email ?? "",
  };
}

type Built =
  | { readonly request: LeadDemoGrantRequest; readonly errors?: undefined }
  | { readonly request?: undefined; readonly errors: DemoGrantErrors };

/**
 * The request for what was typed, or what to correct. An empty field is sent as "without it", so the demo opens on what
 * is on the screen and nothing else; one of the two is enough (D-442).
 *
 * @example
 * buildDemoGrant({ phone: { country: "IN", number: "" }, email: "rohit@example.com" });
 * // { request: { phone: null, email: "rohit@example.com" } }
 */
export function buildDemoGrant({ phone, email }: DemoGrantDraft): Built {
  const hasPhone = phone.number.trim() !== "";
  const hasEmail = email.trim() !== "";
  if (!hasPhone && !hasEmail) return { errors: { phone: "Enter their mobile or their email" } };
  const mobile = hasPhone ? indianPhone.safeParse(phoneOf(phone.country, phone.number)) : null;
  const address = hasEmail ? emailAddress.safeParse(email) : null;
  if (mobile?.success === false || address?.success === false) {
    return {
      errors: {
        phone: mobile?.success === false ? "Enter their whole mobile number" : undefined,
        email: address?.success === false ? "Enter their email, like name@example.com" : undefined,
      },
    };
  }
  return { request: { phone: mobile?.data ?? null, email: address?.data ?? null } };
}
