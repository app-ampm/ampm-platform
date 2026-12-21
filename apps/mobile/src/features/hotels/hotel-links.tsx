import type { HotelDetailView } from "@ampm/core";
import { Link, Row } from "@ampm/ui";

import { externalHttpUrl, hotelMapUrl, hotelStreetViewUrl } from "./hotels.format";

interface OutLink {
  readonly text: string;
  readonly url: string | null;
  /** The spoken name, which says which hotel. */
  readonly label: string;
}

/**
 * The hotel's off-site links a client can open (CP-05): its own website, its location on a map and its
 * Street View. All leave the app (the shared Link's `external` opens the browser or Maps app), and all
 * stay non-gold — the screen's one gold action is the footer's or the title's — so the page keeps a
 * single primary. They are links out, not pictures or embeds (D-248): free, with no maps provider, and
 * Google learns nothing until the client taps. Rendered only when the hotel has one of them.
 */
export function HotelLinks({ hotel }: { readonly hotel: HotelDetailView }) {
  const links: readonly OutLink[] = [
    {
      text: "Visit website",
      url: externalHttpUrl(hotel.website),
      label: `Visit website for ${hotel.name}`,
    },
    { text: "Open in maps", url: hotelMapUrl(hotel), label: `Open in maps for ${hotel.name}` },
    {
      text: "Street View",
      url: hotelStreetViewUrl(hotel),
      label: `Open Street View for ${hotel.name}`,
    },
  ];
  if (links.every((link) => link.url === null)) return null;
  return (
    <Row gap={4} wrap>
      {links.map(({ text, url, label }) =>
        url ? (
          <Link
            key={text}
            href={url}
            external
            variant="standalone"
            tone="body"
            accessibilityLabel={label}
          >
            {text}
          </Link>
        ) : null,
      )}
    </Row>
  );
}
