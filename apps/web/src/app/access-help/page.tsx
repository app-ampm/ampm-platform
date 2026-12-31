import type { Metadata } from "next";

import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { ACCESS_HELP_COPY as COPY } from "@/components/access-help/access-help-copy";
import { AccessHelpForm } from "@/components/access-help/access-help-form";
import { ContactChannelList } from "@/components/contact/contact-channel-list";
import { reachableChannels } from "@/components/contact/contact-channels";
import { CONTACT_HEADING_ID } from "@/components/contact/contact-ids";
import {
  CLIENT_SIGN_IN_URL,
  DEMO_HREF,
  FULL_HEIGHT,
  Photo,
  PhotoFade,
  SectionHeading,
  VerseMark,
  textLinkStyles,
} from "@/components/site";
import { analytics } from "@/features/analytics/analytics";
import { AnalyticsScript } from "@/features/analytics/analytics-script";

export const metadata: Metadata = {
  title: "Access help · AMPM",
  description: "Cannot sign in to AMPM? Tell us and we will help.",
  robots: { index: false },
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The heading and what happens next. */
function AccessHelpIntro() {
  return (
    <div className="flex flex-col gap-3">
      <SectionHeading as="h1" id={CONTACT_HEADING_ID} size="band">
        {COPY.heading}
      </SectionHeading>
      <p className={textStyles({ tone: "body" })}>{COPY.lead}</p>
    </div>
  );
}

/** Under the form: who opens accounts, and AMPM's channels once given. */
function AccessHelpFooter() {
  return (
    <section className="flex flex-col gap-2.5 border-t border-subtle pt-5">
      <h2 className={textStyles({ weight: "bold" })}>{COPY.noteTitle}</h2>
      <p className={textStyles({ tone: "body" })}>{COPY.note}</p>
      <a href={DEMO_HREF} className={cn(textLinkStyles(), "self-start")}>
        {COPY.openDemo}
      </a>
      <ContactChannelList channels={reachableChannels()} />
    </section>
  );
}

/** The other half of the page: a photograph with the product's name on it, as the sign-in screens have it. */
function Picture() {
  return (
    <div className="relative h-56 overflow-clip md:h-80 lg:h-auto lg:w-1/2 xl:w-7/12">
      {/* Absolute: the photograph fills the half, however long the form beside it is. */}
      <Photo
        name="book"
        frame={{ left: 50, top: 50 }}
        sizes={FULL_HEIGHT}
        lazy={false}
        className="absolute inset-0"
      />
      <PhotoFade name="strip" className="lg:hidden" />
      <PhotoFade name="brand" className="hidden lg:block" />
      <p className="relative px-5 py-6 md:px-10 lg:px-12 lg:py-10">
        <VerseMark className="xl:text-4xl" />
      </p>
    </div>
  );
}

/**
 * AUTH-04 — access help (W6 slice 6a, D-230), linked from both sign-in screens of the app as "Need
 * access? Contact AMPM". It is drawn as they are (AHelp), so it has neither the site's top bar nor its footer. AMPM's
 * phone and email show once AMPM has given them (contact-channels.ts).
 */
export default function AccessHelpPage() {
  return (
    <main className="flex min-h-screen flex-col bg-surface text-primary lg:flex-row">
      {analytics === null ? null : <AnalyticsScript setup={analytics} />}
      <Picture />
      <div className="flex flex-1 flex-col px-5 pb-13 pt-6 md:items-center md:px-10 md:py-12 lg:justify-center">
        <div className="flex w-full max-w-form flex-col gap-6">
          <a
            href={CLIENT_SIGN_IN_URL}
            className={cn(
              textStyles({ variant: "bodySmall", weight: "semibold" }),
              "flex min-h-touch items-center gap-2.5 self-start rounded-sm web:hover:text-accent",
              focusRingStyles,
            )}
          >
            <SiteIcon name="arrow-left" className="size-4.5" />
            {COPY.backToSignIn}
          </a>
          <AccessHelpForm intro={<AccessHelpIntro />} footer={<AccessHelpFooter />} />
        </div>
      </div>
    </main>
  );
}
