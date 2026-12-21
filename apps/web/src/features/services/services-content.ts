import type { SceneName } from "@ampm/ui/styles";

import type { BandGround } from "@/components/site";

/*
 * The Services page's words (PUB-03, the boards Web-Services and WebM-Services), in one place until the
 * public site's i18n arrives. Every picture is a drawing until the media library supplies AMPM's own.
 */

export interface Service {
  readonly title: string;
  readonly description: string;
  /** What the service covers, as outlined tags. */
  readonly tags: readonly string[];
  /** The drawing that stands for it, until AMPM has cleared a photograph. */
  readonly scene: SceneName;
  /** The band's colour: as on the boards, each drawing stands on the ground it was drawn for. */
  readonly ground: BandGround;
}

export const SERVICES: readonly Service[] = [
  {
    title: "Hotel assistance",
    description:
      "You pick the hotels you like; we talk to them. We confirm dates, negotiate, take you round on a site visit and track the booking until it’s paid.",
    tags: [
      "Availability checks",
      "Negotiation",
      "Site visits",
      "Contract review",
      "Booking milestones",
    ],
    scene: "haveli",
    ground: "peacock",
  },
  {
    title: "Design and décor",
    description:
      "Concepts for every function, shared as versions. Pin a comment to the exact spot you want changed, then approve the version you love.",
    tags: ["Concept and mood", "Décor versions", "Invitations", "Pinned comments"],
    scene: "sangeet",
    ground: "sangeet",
  },
  {
    title: "Vendor coordination",
    description:
      "Five to ten options for each category, chosen by us. You shortlist and select; we handle the quotes, contracts and deliverables.",
    tags: ["Curated options", "Shortlist and select", "Contracts", "Deliverables"],
    scene: "photo",
    ground: "haldi",
  },
  {
    title: "Complete management",
    description:
      "Everything above, plus the guest list, RSVPs, room blocks, transfers and a team on the ground who can work without signal.",
    tags: ["Guests and RSVP", "Rooms and transport", "Run of show", "Closure and archive"],
    scene: "wedding",
    ground: "wedding",
  },
];
