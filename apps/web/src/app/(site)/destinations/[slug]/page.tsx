import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DestinationPage } from "@/features/destinations/destination-page";
import { DESTINATION_COPY } from "@/features/destinations/destinations-content";
import {
  fetchPublicDestination,
  fetchPublicDestinations,
} from "@/features/destinations/public-destinations";
import { NOT_FOUND_CONTENT } from "@/features/errors/errors-content";

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/destinations/[slug]">): Promise<Metadata> {
  const destination = await fetchPublicDestination((await params).slug);
  if (!destination) {
    return { title: NOT_FOUND_CONTENT.metaTitle, description: NOT_FOUND_CONTENT.body };
  }
  return {
    title: DESTINATION_COPY.title(destination.name),
    description: destination.description ?? DESTINATION_COPY.description(destination.name),
  };
}

/**
 * One destination's page (PUB-04, D-241): a destination the team marks public, with the hotels AMPM shows
 * there and every other public destination. One that is not public, or does not exist, is the site's not-found page. Next reuses the API's
 * answer between the metadata and the page.
 */
export default async function Page({ params }: PageProps<"/destinations/[slug]">) {
  const [destination, all] = await Promise.all([
    fetchPublicDestination((await params).slug),
    fetchPublicDestinations(),
  ]);
  if (!destination) notFound();
  return <DestinationPage destination={destination} all={all} />;
}
