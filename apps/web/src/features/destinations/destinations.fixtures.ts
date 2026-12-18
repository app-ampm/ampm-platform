import type { PublicDestinationCard, PublicDestinationView } from "@ampm/core";

/** Seven public destinations as `GET /hotels/public/destinations` answers them (name order). */
export const PUBLIC_DESTINATIONS: readonly PublicDestinationCard[] = [
  {
    slug: "coorg",
    name: "Coorg",
    region: "South",
    state: "Karnataka",
    description: "Coffee estates in the hills",
  },
  {
    slug: "goa",
    name: "Goa",
    region: "West coast",
    state: "Goa",
    description: "Beaches and Portuguese villas",
  },
  {
    slug: "jaipur",
    name: "Jaipur",
    region: "Rajasthan",
    state: "Rajasthan",
    description: "Forts and painted courtyards",
  },
  { slug: "kerala", name: "Kerala", region: "South", state: "Kerala", description: null },
  {
    slug: "mussoorie",
    name: "Mussoorie",
    region: null,
    state: "Uttarakhand",
    description: "Cedar forests",
  },
  {
    slug: "rishikesh",
    name: "Rishikesh",
    region: "Himalayas",
    state: "Uttarakhand",
    description: "The Ganga",
  },
  {
    slug: "udaipur",
    name: "Udaipur",
    region: "Rajasthan",
    state: "Rajasthan",
    description: "Lakes and palaces",
  },
];

/** Udaipur's page as `GET /hotels/public/destinations/udaipur` answers it, the cover made absolute. */
export const UDAIPUR_PAGE: PublicDestinationView = {
  slug: "udaipur",
  name: "Udaipur",
  region: "Rajasthan",
  state: "Rajasthan",
  description: "Lake palaces, ghats and courtyards that hold three hundred guests.",
  bestSeason: "October to March, warm days and cool evenings.",
  gettingThere: "Fly to Udaipur; the city is twenty minutes from the airport.",
  hotels: [
    { name: "Aravalli Lake Resort", coverUrl: "http://localhost:3900/media/blob?key=a&sig=1" },
    { name: "Raj Niwas Palace", coverUrl: null },
  ],
};
