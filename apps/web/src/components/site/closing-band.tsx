import type { ReactNode } from "react";

import { cn, textStyles, type PhotoFrame, type PhotoName } from "@ampm/ui/styles";

import { channelHref } from "@/components/contact/contact-channels";

import { ButtonLink } from "./button-link";
import { FULL_BLEED, Photo } from "./photo";
import { PhotoFade } from "./photo-fade";
import { SectionHeading } from "./section-heading";
import { SITE_COPY } from "./site-copy";
import { DEMO_HREF, ENQUIRY_HREF } from "./site-links";
import { siteColumnStyles, siteGutterStyles } from "./site.styles";

export interface ClosingBandProps {
  readonly headingId: string;
  /** "Tell us about your wedding" unless the page asks for something else. */
  readonly title?: string | undefined;
  readonly body?: ReactNode;
  /** The photograph it stands on. */
  readonly photo: PhotoName;
  readonly frame?: PhotoFrame | undefined;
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
 * How every page of the site ends: what to do next in the biggest type and the demo request, at the foot of a photograph.
 *
 *   <ClosingBand headingId="final-cta-heading" photo="mandap" />
 *   <ClosingBand headingId="demo-heading" photo="hero" title="Try it before you buy" body="The demo has…" />
 */
export function ClosingBand({
  headingId,
  title = SITE_COPY.closingTitle,
  body = SITE_COPY.closingBody,
  photo,
  frame,
}: ClosingBandProps) {
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        siteGutterStyles,
        "on-night relative flex min-h-160 flex-col justify-end overflow-hidden bg-surface text-primary md:min-h-112",
      )}
    >
      {/* Absolute: the photograph lies behind the words, which stand on its dark foot. */}
      <Photo name={photo} frame={frame} sizes={FULL_BLEED} className="absolute inset-0" />
      <PhotoFade name="phone" className="md:hidden" />
      <PhotoFade name="band" className="hidden md:block" />
      <div
        className={cn(
          siteColumnStyles,
          "relative gap-6 py-13 md:pb-14 md:pt-40 lg:flex-row lg:items-end lg:justify-between lg:gap-14",
        )}
      >
        <SectionHeading id={headingId} size="page" className="lg:max-w-2xl xl:text-6.5xl">
          {title}
        </SectionHeading>
        <div className="flex flex-col gap-4.5 lg:max-w-md">
          <p className={cn(textStyles({ tone: "body" }), "text-lg")}>{body}</p>
          <Actions />
        </div>
      </div>
    </section>
  );
}
