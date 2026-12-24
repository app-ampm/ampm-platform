import { Stack } from "@ampm/ui";

import { useKeptText } from "@/lib/kept-state";

import { DeckCard } from "./deck-card";
import { cardAfter, cardOf, type FamilyWork, type Offer } from "./family-works";
import { ShortlistBar } from "./shortlist-bar";
import { WhoChooses } from "./who-chooses";

export interface VendorDeckProps {
  readonly projectId: string;
  readonly work: FamilyWork;
}

/**
 * Those to choose from on a phone, a card at a time (App-Vendors): an answer brings the next, the arrows look back and
 * on, and the shortlist stands under them.
 *
 *   <VendorDeck projectId={wedding.id} work={work} />
 */
export function VendorDeck({ projectId, work }: VendorDeckProps) {
  const { open } = work;
  const [optionId, setOptionId] = useKeptText(`vendor-card-${work.key}`);
  const card = cardOf(work, optionId);
  if (!card) return null;
  const at = open.indexOf(card);
  const turn = (by: number): void => {
    const next = open[(at + by + open.length) % open.length];
    if (next) setOptionId(next.option.id);
  };
  const onAnswered = (offer: Offer): void =>
    setOptionId(cardAfter(work, offer)?.option.id ?? offer.option.id);
  return (
    <Stack gap={4}>
      <DeckCard
        key={card.option.id}
        projectId={projectId}
        offer={card}
        place={{ at, of: open.length }}
        onTurn={turn}
        onAnswered={() => onAnswered(card)}
      />
      <WhoChooses projectId={projectId} work={work} />
      <ShortlistBar projectId={projectId} work={work} card={card} />
    </Stack>
  );
}
