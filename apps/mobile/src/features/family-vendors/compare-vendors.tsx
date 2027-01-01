import { listInWords } from "@ampm/core";
import { Button, Stack } from "@ampm/ui";

import { useKeptFlag } from "@/lib/kept-state";

import { comparedOffers, type FamilyWork } from "./family-works";
import { NoneOfThese } from "./none-of-these";
import { VendorCard } from "./vendor-card";
import { VendorCards } from "./vendor-cards";
import { WhoChooses } from "./who-chooses";

export interface CompareVendorsProps {
  readonly projectId: string;
  readonly work: FamilyWork;
}

/**
 * Those sent for one kind of work, side by side with what is in each price (AVendors2): the shortlist once it has two,
 * with the way back to the others, and the way to say that none of them suits.
 *
 *   <CompareVendors projectId={wedding.id} work={work} />
 */
export function CompareVendors({ projectId, work }: CompareVendorsProps) {
  const { open, key } = work;
  const [showsAll, setShowsAll] = useKeptFlag(`compare-all-${key}`);
  const compared = showsAll ? open : comparedOffers(work);
  const others = open.filter((offer) => !compared.includes(offer));
  return (
    <Stack gap={6}>
      <WhoChooses projectId={projectId} work={work} />
      <VendorCards count={compared.length} testID="compare-vendors">
        {compared.map((offer) => (
          <VendorCard
            key={offer.option.id}
            projectId={projectId}
            offer={offer}
            isAlone={compared.length === 1}
            isComparing
          />
        ))}
      </VendorCards>
      {others.length > 0 ? (
        <Button
          variant="link"
          onPress={() => setShowsAll(true)}
          className="self-start"
          testID="compare-others"
        >
          {`Look at ${listInWords(others.map(({ option }) => option.vendor.name))} again`}
        </Button>
      ) : null}
      {open.some(({ option }) => option.canDecide) ? (
        <NoneOfThese projectId={projectId} work={work} />
      ) : null}
    </Stack>
  );
}
