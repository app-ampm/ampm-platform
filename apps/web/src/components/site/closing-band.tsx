import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { channelHref } from "@/components/contact/contact-channels";

import { ArchImage } from "./arch-image";
import { ButtonLink } from "./button-link";
import { SectionHeading } from "./section-heading";
import { SITE_COPY } from "./site-copy";
import { DEMO_HREF, ENQUIRY_HREF } from "./site-links";
import { bandGroundStyles, siteColumnStyles, siteGutterStyles } from "./site.styles";

export interface ClosingBandProps {
  readonly headingId: string;
  /** "Tell us about your wedding" unless the page asks for something else. */
  readonly title?: string | undefined;
  readonly body?: ReactNode;
  /** Haldi, or paper under a page that already ends in a warm colour. */
  readonly ground?: "haldi" | "paper" | undefined;
}

/**
 * The second way in: WhatsApp once AMPM has given its number (contact-channels.ts), so the site never
 * promises a chat it cannot open; the enquiry form until then.
 */
function SecondAction() {
  const whatsApp = channelHref("whatsapp");
  if (whatsApp)
    return (
      <ButtonLink href={whatsApp} variant="secondary" size="xl" icon="message-circle" fullWidth>
        {SITE_COPY.messageOnWhatsApp}
      </ButtonLink>
    );
  return (
    <ButtonLink href={ENQUIRY_HREF} variant="secondary" size="xl" fullWidth>
      {SITE_COPY.sendEnquiry}
    </ButtonLink>
  );
}

/** The demo request, then the second way in: stacked across a phone, side by side from a tablet. */
function Actions() {
  return (
    <div className="flex flex-col gap-3 pt-1 md:flex-row md:flex-wrap">
      <ButtonLink href={DEMO_HREF} size="xl" fullWidth>
        {SITE_COPY.requestDemo}
      </ButtonLink>
      <SecondAction />
    </div>
  );
}

/**
 * How every page of the site ends: what to do next in the biggest type, the demo request, and the haldi
 * arch, which on a phone stands on the footer's garland.
 *
 *   <ClosingBand headingId="final-cta-heading" />
 *   <ClosingBand headingId="demo-heading" title="Try it before you buy" body="The demo has…" />
 */
export function ClosingBand({
  headingId,
  title = SITE_COPY.closingTitle,
  body = SITE_COPY.closingBody,
  ground = "haldi",
}: ClosingBandProps) {
  return (
    <section
      aria-labelledby={headingId}
      className={cn(bandGroundStyles({ ground }), siteGutterStyles)}
    >
      <div
        className={cn(
          siteColumnStyles,
          "gap-6 pt-13 md:flex-row md:items-center md:justify-between md:gap-10 md:py-20 xl:py-24",
        )}
      >
        <div className="flex flex-col gap-4.5 md:max-w-2xl md:gap-6">
          <SectionHeading id={headingId} size="page">
            {title}
          </SectionHeading>
          <p className={cn(textStyles({ weight: "semibold" }), "text-lg md:max-w-xl md:text-xl")}>
            {body}
          </p>
          <Actions />
        </div>
        <ArchImage
          name="haldi"
          width={360}
          height={400}
          edge="pearl"
          className="h-auto w-80 max-w-full self-center md:w-72 lg:w-80 xl:w-auto"
        />
      </div>
    </section>
  );
}
