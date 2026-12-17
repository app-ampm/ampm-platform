import type { Metadata } from "next";

import { ACCESS_HELP_COPY as COPY } from "@/components/access-help/access-help-copy";
import { AccessHelpForm } from "@/components/access-help/access-help-form";
import { ContactChannelList } from "@/components/contact/contact-channel-list";
import { reachableChannels } from "@/components/contact/contact-channels";
import { CONTACT_HEADING_ID } from "@/components/contact/contact-ids";
import { Eyebrow, GlowOrbs, SectionHeading, SiteContainer } from "@/components/site";
import { cn, textStyles } from "@ampm/ui/styles";

export const metadata: Metadata = {
  title: "Access help · AMPM",
  description: "Cannot sign in to AMPM? Tell us and we will help.",
  robots: { index: false },
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The left column: the heading, what happens, AMPM's channels once given, and that no account is made. */
function AccessHelpIntro() {
  return (
    <div className="flex flex-col gap-5 md:gap-6.5">
      <Eyebrow size="md">{COPY.eyebrow}</Eyebrow>
      <SectionHeading
        as="h1"
        id={CONTACT_HEADING_ID}
        emphasis={COPY.emphasis}
        className="text-5xl tracking-tight md:text-6xl xl:text-7xl"
      >
        {COPY.heading}
      </SectionHeading>
      <p
        className={cn(textStyles({ variant: "body", tone: "body" }), "max-w-md text-lg md:text-xl")}
      >
        {COPY.lead}
      </p>
      <ContactChannelList channels={reachableChannels()} />
      <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{COPY.note}</p>
    </div>
  );
}

/**
 * AUTH-04 — access help (W6 slice 6a, D-230), linked from both sign-in screens of the app as "Need
 * access? Contact AMPM". AMPM's phone and email show once AMPM has given them (contact-channels.ts).
 */
export default function AccessHelpPage() {
  return (
    <>
      <GlowOrbs />
      <SiteContainer className="pb-14 pt-14 md:pb-24 md:pt-24">
        <AccessHelpForm intro={<AccessHelpIntro />} />
      </SiteContainer>
    </>
  );
}
