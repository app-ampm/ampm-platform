/**
 * The website's frame and DOM building blocks (Dusk, docs/design/dusk.md; the boards are `As*` at a desk and `Aw*` on a
 * phone). Plain Next.js DOM styled with the kit's class recipes from
 * `@ampm/ui/styles`; never `@ampm/ui` itself, which is React Native. A page is a stack of bands:
 *
 *   import { Band, ClosingBand, SectionHeading } from "@/components/site";
 *
 *   <>
 *     <PhotoOpening photo="pavilion" headingId="about-heading" heading={…}>…</PhotoOpening>
 *     <Band ground="ivory" labelledBy="disciplines-heading" className="gap-10">…</Band>
 *     <ClosingBand headingId="closing-heading" photo="lake" />
 *   </>
 *
 * The (site) group's layout already draws the top bar and the footer (SiteFrame).
 */

// The frame (the (site) group's layout and the not-found page draw it).
export { MobileMenu } from "./mobile-menu";
export { GroundPlan } from "./ground-plan";
export type { GroundPlanProps, PlanRoom } from "./ground-plan";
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
export { ClosingBand } from "./closing-band";
export type { ClosingBandProps } from "./closing-band";
export { FULL_BLEED, FULL_HEIGHT, Photo } from "./photo";
export type { PhotoProps } from "./photo";
export { PhotoFade } from "./photo-fade";
export { placePhoto } from "./photo-files";
export { OpeningFrame } from "./opening-frame";
export type { OpeningFrameProps } from "./opening-frame";
export { OpeningPhoto, PhotoOpening } from "./photo-opening";
export type { PhotoOpeningProps } from "./photo-opening";
export { ProgressSteps } from "./progress-steps";
export { PhotoBand } from "./photo-band";
export type { PhotoBandProps } from "./photo-band";
export { RuledColumns } from "./ruled-columns";
export type { RuledColumn, RuledColumnsProps } from "./ruled-columns";
export { RuledRows } from "./ruled-rows";
export type { RuledRow, RuledRowsProps } from "./ruled-rows";
export { SectionHeading } from "./section-heading";
export type { SectionHeadingProps } from "./section-heading";
export { SplitBand } from "./split-band";
export type { SplitBandProps } from "./split-band";
export { TopicPills } from "./topic-pills";
export type { TopicPill, TopicPillsProps } from "./topic-pills";
export { VerseMark } from "./verse-mark";
export type { VerseMarkProps } from "./verse-mark";

// Recipes, links and words.
export {
  bandGroundStyles,
  capsLinkStyles,
  navLinkStyles,
  siteColumnStyles,
  siteGutterStyles,
  siteHalfStyles,
  textLinkStyles,
} from "./site.styles";
export type { BandGround } from "./site.styles";
export {
  ABOUT_HREF,
  ACCESS_HREF,
  CHAT_HREF,
  CLIENT_SIGN_IN_URL,
  DEMO_HREF,
  DESTINATIONS_HREF,
  ENQUIRY_HREF,
  EXPERTISE_HREF,
  HOTEL_CONSULTANCY_HREF,
  HOW_IT_WORKS_HREF,
  INSIGHTS_HREF,
  INSTAGRAM_URL,
  OUR_WORK_HREF,
  PRIVACY_HREF,
  REFUNDS_HREF,
  TERMS_HREF,
  VERSE_HREF,
  isCurrentPath,
  portalUrl,
} from "./site-links";
export type { SiteNavLink } from "./site-links";
export { SITE_COPY } from "./site-copy";
