import { formatNearDay, type HotelProposalClientView } from "@ampm/core";

import type { ChangeChoice } from "@/features/approvals/ask-for-changes";

/** The usual things a family asks to change in a hotel's proposal (AChanges), to tick. */
export function changeChoices(
  { validUntil }: Pick<HotelProposalClientView, "validUntil">,
  now: Date,
): readonly ChangeChoice[] {
  const held = validUntil ? formatNearDay(validUntil, now, { day: "written" }) : null;
  return [
    { key: "rooms", label: "Fewer rooms" },
    { key: "price", label: "A lower price", detail: "Tell us what you had in mind" },
    { key: "venue", label: "Another venue or function" },
    {
      key: "time",
      label: "More time to decide",
      detail: held ? `The price is held until ${held}` : undefined,
    },
  ];
}

/** What asking for changes sets going, in order. */
export const afterChanges = ({
  versionNumber,
}: Pick<HotelProposalClientView, "versionNumber">): readonly string[] => [
  "We take it up with the hotel.",
  `You get version ${versionNumber + 1}, with what changed at the top.`,
  `Version ${versionNumber} stays here to read, but closes for answers.`,
];
