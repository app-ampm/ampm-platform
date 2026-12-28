import { ENQUIRY_COPY } from "@/components/contact/enquiry-copy";

/*
 * The words of the demo asked for on /contact (D-442), in one place until the public site's i18n arrives. The refusals of a
 * code are the API's own (DEMO_REQUEST_ERRORS in @ampm/core).
 */
export const DEMO_REQUEST_COPY = {
  botCheckRefused: ENQUIRY_COPY.botCheckRefused,
  title: "Enter your code",
  sent: "We sent a 6-digit code to",
  /** After the address, by how the code went to it. */
  ways: { whatsapp: "on WhatsApp", sms: "by text message", email: "by email" },
  and: "and",
  change: "Change my details",
  field: "6-digit code",
  lifetime: "It works for 5 minutes.",
  verify: "Open my demo",
  verifying: "Opening your demo…",
  resend: "Send a new code",
  resendIn: (time: string) => `Send a new code in ${time}`,
  resending: "Sending a new code…",
  notArrived: "Nothing yet? Look in your spam folder too.",
  resent: "We sent you a new code. The last one no longer works.",
  shownTitle: "Your code, shown here while AMPM is being tested",
  useShown: "Use this code",
  shownCaption: "On the live site the code only ever travels to your mobile and your email.",
  errors: {
    network: "We couldn’t reach AMPM. Check your connection, then try again.",
    unexpected: "Something went wrong on our side. Please try again.",
    tooMany: "That’s a lot of tries in a short time. Please wait a minute, then try again.",
    retryIn: (time: string) => `Try again in ${time}`,
  },
  open: {
    title: (first: string) => `Your demo is open, ${first}.`,
    lead: "We’re taking you there now. If nothing happens, open it below.",
    action: "Open my demo",
  },
  client: {
    title: (first: string) => `You already have an account, ${first}.`,
    lead: "There’s nothing to ask for: sign in and pick up where you left off.",
    action: "Sign in",
  },
  ended: {
    title: (first: string) => `Welcome back, ${first}.`,
    lead: "Your demo has ended, and we have your request.",
    purpose: "to open it again.",
    action: "Look at destinations",
  },
} as const;
