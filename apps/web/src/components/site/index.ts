/**
 * The website's frame and DOM building blocks (Dusk, docs/design/dusk.md; the
 * boards are `Web-*` and `WebM-*`). Plain Next.js DOM styled with the kit's class recipes from
 * `@ampm/ui/styles`; never `@ampm/ui` itself, which is React Native. A page is a stack of bands:
 *
 *   import { Band, ClosingBand, SectionHeading } from "@/components/site";
 *
 *   <>
 *     <Band labelledBy="services-heading">
 *       <SectionHeading as="h1" id="services-heading">What we take off your hands</SectionHeading>
 *     </Band>
 *     <Band ground="paper" className="gap-8">…</Band>
 *     <ClosingBand headingId="closing-heading" />
 *   </>
 *
 * The (site) group's layout already draws the top bar and the footer (SiteFrame).
 */

// The frame (the (site) group's layout and the not-found page draw it).
export { MobileMenu } from "./mobile-menu";
export { NavLinks } from "./nav-links";
export { SiteFooter } from "./site-footer";
export { SiteFrame } from "./site-frame";
export { SiteHeader } from "./site-header";
export { MAIN_ID, SkipLink } from "./skip-link";
export { Wordmark } from "./wordmark";

// Building blocks for every page.
export { Band } from "./band";
export type { BandProps } from "./band";
export { ButtonLink } from "./button-link";
export type { ButtonLinkProps, ButtonLinkSize, ButtonLinkVariant } from "./button-link";
export { Chip } from "./chip";
export type { ChipProps } from "./chip";
export { ClosingBand } from "./closing-band";
export type { ClosingBandProps } from "./closing-band";
export { FULL_HEIGHT, Photo } from "./photo";
export type { PhotoProps } from "./photo";
export { PhotoFade } from "./photo-fade";
export { placePhoto } from "./photo-files";
export { PhotoOpening } from "./photo-opening";
export type { PhotoOpeningProps } from "./photo-opening";
export { ProgressSteps } from "./progress-steps";
export { SectionHeading } from "./section-heading";
export type { SectionHeadingProps } from "./section-heading";
export { SectionIntro } from "./section-intro";
export type { SectionIntroProps } from "./section-intro";

// Recipes, links and words.
export {
  bandGroundStyles,
  navLinkStyles,
  siteColumnStyles,
  siteGutterStyles,
  textLinkStyles,
} from "./site.styles";
export type { BandGround } from "./site.styles";
export {
  CHAT_HREF,
  CLIENT_SIGN_IN_URL,
  DEMO_HREF,
  ENQUIRY_HREF,
  INSTAGRAM_URL,
  PRIVACY_HREF,
  REFUNDS_HREF,
  SITE_NAV_LINKS,
  TERMS_HREF,
  isCurrentPath,
  portalUrl,
} from "./site-links";
export type { SiteNavLink } from "./site-links";
export { SITE_COPY } from "./site-copy";
