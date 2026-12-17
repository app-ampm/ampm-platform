import type { FormActionsCopy } from "../enquiry-fields";

/** AUTH-04's words (D-230), pending the public site's i18n. */
export const ACCESS_HELP_COPY = {
  eyebrow: "Access help",
  heading: "Can't sign in?",
  emphasis: "We'll help.",
  lead: "Tell us who you are and what happens when you try. Someone from AMPM will reply by email.",
  note: "AMPM creates every account after we've spoken; this form does not create one.",
  name: "Your name",
  email: "Email to reply to",
  emailPlaceholder: "you@example.com",
  message: "What happens when you sign in?",
  messageHelp: "Which app (team or client), and any message you see.",
  privacy: "We use these details only to help you sign in.",
  privacyLink: "Privacy notice",
  newTab: "(opens in a new tab)",
  thanksTitle: (first: string) => `Thank you, ${first}.`,
  received: "We have your message.",
  reachVia: {
    call: "Someone from AMPM will call you on",
    whatsapp: "Someone from AMPM will message you on WhatsApp at",
    email: "Someone from AMPM will email you at",
  },
  purpose: "to help you sign in.",
  steps: [
    "We read your message and check your access",
    "We reply by email, with a fresh invitation if you need one",
  ],
  backHome: "Back to home",
} as const;

/** The form's foot: Send and its failures in this form's words. */
export const ACCESS_HELP_ACTIONS: FormActionsCopy = {
  submit: "Send to AMPM",
  submitting: "Sending…",
  failures: {
    rate_limited: "You have sent several messages. Please wait a few minutes and try again.",
    bot_check:
      "We could not confirm the security check. Please wait for it to finish, then send again.",
    other: "Sorry, we could not send your message. Please try again.",
  },
};
