/*
 * The words of the site's frame (header, phone menu, footer) and of the band every page ends with, in one
 * place until the public site's i18n arrives.
 */
export const SITE_COPY = {
  wordmark: "AMPM",
  home: "AMPM home",
  mainNav: "Main",
  footerNav: "Site",
  legalNav: "Small print",
  skipToContent: "Skip to content",
  clientSignIn: "Client sign-in",
  requestDemo: "Request a demo",
  demoShort: "Demo",
  openMenu: "Open the menu",
  menuTitle: "Site menu",
  closeMenu: "Close the menu",
  tagline: "Destination weddings in India, planned and run by one team.",
  explore: "Explore",
  contact: "Contact",
  smallPrint: "Clients and small print",
  sendEnquiry: "Send an enquiry",
  messageOnWhatsApp: "Message us on WhatsApp",
  closingTitle: "Tell us about your wedding",
  closingBody:
    "Rough dates and a destination are enough to start. We’ll call you, or you can open the demo yourself right now.",
  privacy: "Privacy notice",
  privacyTitle: "Privacy notice · AMPM",
  privacyDescription: "What personal details AMPM holds, why, and your choices.",
  terms: "Terms",
  termsHeading: "Terms of use",
  termsTitle: "Terms of use · AMPM",
  termsDescription: "The terms for using AMPM's website, demo and client accounts.",
  legalSample:
    "This is sample wording. AMPM’s final text will replace it here before launch, with its version and date.",
  legalQuestions: "Questions?",
  legalQuestionsBody: "Ask us about anything here, before you pay or after.",
  writeToUs: "Write to us",
  refunds: "Refunds",
  refundsTitle: "Refunds · AMPM",
  refundsDescription: "AMPM's hotel discovery subscription is not refundable.",
  copyright: "© 2026 AMPM",
  /** A drawing's spoken name: it is a place, never a hotel. */
  illustration: (place: string) => `Illustration of ${place}`,
} as const;
