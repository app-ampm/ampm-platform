import { Linking } from "react-native";

import type { HotelDetailView } from "@ampm/core";
import { Button, Row } from "@ampm/ui";

import { externalHttpUrl, hotelMapUrl, hotelStreetViewUrl } from "./hotels.format";

interface OutLink {
  readonly text: string;
  readonly url: string | null;
  /** The spoken name, which says which hotel. */
  readonly label: string;
}

/**
 * The hotel's off-site links a client can open (CP-05): its location on a map, its Street View and its own website. All
 * leave the app for the browser or the Maps app, and all are outlines, so the page keeps a single gold action. They are
 * links out, not pictures or embeds (D-248): free, with no maps provider, and Google learns nothing until the client
 * presses. Rendered only when the hotel has one of them.
 */
export function HotelLinks({ hotel }: { readonly hotel: HotelDetailView }) {
  const links: readonly OutLink[] = [
    { text: "Open map", url: hotelMapUrl(hotel), label: `Open map for ${hotel.name}` },
    {
      text: "Street View",
      url: hotelStreetViewUrl(hotel),
      label: `Open Street View for ${hotel.name}`,
    },
    {
      text: "Website",
      url: externalHttpUrl(hotel.website),
      label: `Visit website for ${hotel.name}`,
    },
  ];
  if (links.every((link) => link.url === null)) return null;
  return (
    <Row gap={2.5} wrap className="pt-3">
      {links.map(({ text, url, label }) =>
        url ? (
          <Button
            key={text}
            variant="secondary"
            href={url}
            onPress={() => void Linking.openURL(url)}
            accessibilityLabel={label}
          >
            {text}
          </Button>
        ) : null,
      )}
    </Row>
  );
}
