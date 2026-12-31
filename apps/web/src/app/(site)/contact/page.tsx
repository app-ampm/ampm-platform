import type { Metadata } from "next";

import { cn, textStyles } from "@ampm/ui/styles";

import { ContactForm } from "@/components/contact-form";
import { ContactAside } from "@/components/contact/contact-aside";
import { reachableChannels } from "@/components/contact/contact-channels";
import { CONTACT_HEADING_ID } from "@/components/contact/contact-ids";
import {
  dayFromQuery,
  destinationFromQuery,
  guestsFromQuery,
  isDemoRequest,
} from "@/components/contact/contact-request";
import { ENQUIRY_COPY } from "@/components/contact/enquiry-copy";
import { OpeningPhoto, PhotoOpening, SectionHeading } from "@/components/site";
import { fetchPublicDestinations } from "@/features/destinations/public-destinations";

export const metadata: Metadata = {
  title: "Contact · AMPM",
  description:
    "Start a conversation with AMPM about your wedding, or look around first in the free demo.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

function ContactOpening() {
  return (
    <PhotoOpening
      photo="pavilion"
      frame={{ left: 50, top: 60 }}
      headingId={CONTACT_HEADING_ID}
      heading={
        <SectionHeading as="h1" id={CONTACT_HEADING_ID} className="max-w-3xl">
          {ENQUIRY_COPY.title}
        </SectionHeading>
      }
    >
      <p className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>{ENQUIRY_COPY.lead}</p>
    </PhotoOpening>
  );
}

/**
 * PUB-06 — the public enquiry and demo-request form (Module B CRM, feature 8.1), AsContact; the confirmation (PUB-09,
 * AsThanks) replaces it in place. `?type=demo` opens it with the demo ticked; a destination page writes its place in
 * (D-241), and the home page its first questions.
 */
export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const [{ type, destination, guests, from, to }, places] = await Promise.all([
    searchParams,
    fetchPublicDestinations(),
  ]);
  const channels = reachableChannels();
  return (
    <ContactForm
      intro={<ContactOpening />}
      aside={<ContactAside channels={channels} />}
      receivedArt={<OpeningPhoto photo="pavilion2" frame={{ left: 30, top: 50 }} />}
      destinations={places?.map((place) => place.name) ?? []}
      initialRequestedDemo={isDemoRequest(type)}
      prefilled={{
        destinationText: destinationFromQuery(destination),
        guestEstimate: guestsFromQuery(guests),
        tentativeDateFrom: dayFromQuery(from),
        tentativeDateTo: dayFromQuery(to),
      }}
      isChatAnchor={channels.length === 0}
    />
  );
}
