import type { Metadata } from "next";

import { ContactForm } from "@/components/contact-form";
import { reachableChannels } from "@/components/contact/contact-channels";
import { ContactIntro } from "@/components/contact/contact-intro";
import { destinationFromQuery, isDemoRequest } from "@/components/contact/contact-request";
import { ENQUIRY_COPY } from "@/components/contact/enquiry-copy";
import { Band, Photo } from "@/components/site";
import { fetchPublicDestinations } from "@/features/destinations/public-destinations";

export const metadata: Metadata = {
  title: "Contact · AMPM",
  description: "Enquire about AMPM wedding planning, or request a demo of hotel discovery.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/**
 * PUB-06 — the public enquiry and demo-request form (Module B CRM, feature 8.1), Web-Contact; the
 * confirmation (PUB-09, Web-Thanks) replaces it in place. `?type=demo` opens it with the demo ticked;
 * `?destination=` chooses the place (a destination page's "Plan … with AMPM", D-241).
 */
export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const [{ type, destination }, places] = await Promise.all([
    searchParams,
    fetchPublicDestinations(),
  ]);
  const channels = reachableChannels();
  return (
    <Band className="pt-2 md:pt-10 xl:pt-10">
      <ContactForm
        intro={
          <ContactIntro
            title={ENQUIRY_COPY.title}
            lead={ENQUIRY_COPY.lead}
            note={ENQUIRY_COPY.note}
            channels={channels}
          />
        }
        receivedArt={
          <Photo name="pavilion2" lazy={false} className="h-64 w-full rounded md:h-96 lg:h-112" />
        }
        destinations={places?.map((place) => place.name) ?? []}
        initialRequestedDemo={isDemoRequest(type)}
        initialDestination={destinationFromQuery(destination)}
        isChatAnchor={channels.length === 0}
      />
    </Band>
  );
}
