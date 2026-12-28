import type { Metadata } from "next";

import { cardStyles, cn, textStyles } from "@ampm/ui/styles";

import { ACCESS_HELP_COPY as COPY } from "@/components/access-help/access-help-copy";
import { AccessHelpForm } from "@/components/access-help/access-help-form";
import { ContactChannelList } from "@/components/contact/contact-channel-list";
import { reachableChannels } from "@/components/contact/contact-channels";
import { CONTACT_HEADING_ID } from "@/components/contact/contact-ids";
import {
  Artwork,
  CLIENT_SIGN_IN_URL,
  DEMO_HREF,
  SectionHeading,
  textLinkStyles,
} from "@/components/site";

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
    <>
      <SectionHeading as="h1" id={CONTACT_HEADING_ID} size="band" className="xl:text-5.5xl">
        {COPY.heading}
      </SectionHeading>
      <p className={cn(textStyles({ tone: "muted" }), "text-lg")}>{COPY.lead}</p>
    </>
  );
}

/** Under the form: who opens accounts, AMPM's channels once given, and the way back. */
function AccessHelpFooter() {
  return (
    <>
      <div className={cn(cardStyles({ padding: "none" }), "gap-2.5 rounded-xl px-5.5 py-4.5")}>
        <h2 className={cn(textStyles({ weight: "bold" }), "text-lg")}>{COPY.noteTitle}</h2>
        <p className={textStyles({ tone: "muted" })}>{COPY.note}</p>
        <a href={DEMO_HREF} className={textLinkStyles()}>
          {COPY.openDemo}
        </a>
        <ContactChannelList channels={reachableChannels()} />
      </div>
      <a href={CLIENT_SIGN_IN_URL} className={textLinkStyles()}>
        {COPY.backToSignIn}
      </a>
    </>
  );
}

/**
 * The other half of the page at a desk: the palace under its stars, as the sign-in screens have it. The
 * form beside it can be taller than the window, so the palace keeps to the window's foot until the page's
 * own end comes up; else it would open on an empty sky.
 */
function PalacePicture() {
  return (
    <div className="on-night relative hidden w-1/2 flex-col justify-end overflow-clip bg-surface-elevated lg:flex">
      {/* Absolute: the stars lie behind, from the top of the picture. */}
      <Artwork name="sky-wide" className="absolute inset-x-0 top-0 h-auto w-full" />
      <Artwork name="wide-front" className="sticky bottom-0 h-auto w-full" />
    </div>
  );
}

/**
 * AUTH-04 — access help (W6 slice 6a, D-230), linked from both sign-in screens of the app as "Need
 * access? Contact AMPM", drawn as the sign-in screens are (Staff-Help). AMPM's phone and email show once
 * AMPM has given them (contact-channels.ts).
 */
export default function AccessHelpPage() {
  return (
    <AccessHelpForm
      intro={<AccessHelpIntro />}
      footer={<AccessHelpFooter />}
      picture={<PalacePicture />}
      receivedArt={<Artwork name="peacock" lazy={false} className="h-auto w-full" />}
    />
  );
}
