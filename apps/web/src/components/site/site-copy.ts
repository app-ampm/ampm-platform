/*
 * The site chrome's words (header, phone menu, footer, chat pill), in one place until the public
 * site's i18n arrives. Copy from the approved mock, `Peacock Night 1 - Website.dc.html` (W1, W2, W8).
 */
export const SITE_COPY = {
  wordmark: "AMPM",
  home: "AMPM home",
  mainNav: "Main",
  footerNav: "Site",
  legalNav: "Legal and sign-in",
  skipToContent: "Skip to content",
  clientSignIn: "Client sign-in",
  requestDemo: "Request a demo",
  demoShort: "Demo",
  menu: "Menu",
  menuTitle: "Site menu",
  close: "Close",
  closeMenu: "Close menu",
  chat: "Message AMPM",
  tagline: "Destination weddings in India, planned and run by one team.",
  explore: "Explore",
  contact: "Contact",
  sendEnquiry: "Send an enquiry",
  privacy: "Privacy notice",
  privacyTitle: "Privacy notice · AMPM",
  privacyDescription: "What personal details AMPM holds, why, and your choices.",
  terms: "Terms",
  termsHeading: "Terms of use",
  termsTitle: "Terms of use · AMPM",
  termsDescription: "The terms for using AMPM's website, demo and client accounts.",
  legalSample:
    "This is sample wording. AMPM's final text will replace it here before launch, with its version and date.",
  refunds: "Refunds",
  refundsTitle: "Refunds · AMPM",
  refundsDescription: "AMPM's hotel discovery subscription is not refundable.",
  instagram: "Instagram",
  copyright: "© 2026 AMPM",
  /** A drawing's spoken name: it is a place, never a hotel. */
  illustration: (place: string) => `Illustration of ${place}`,
} as const;
