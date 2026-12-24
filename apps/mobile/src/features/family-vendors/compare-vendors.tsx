import { listInWords } from "@ampm/core";
import { Button, Grid, Row, Stack, useLargeText } from "@ampm/ui";

import { useKeptFlag } from "@/lib/kept-state";

import { CompareCard } from "./compare-card";
import { comparedOffers, isShortlisted, type FamilyWork, type Offer } from "./family-works";
import { NoneOfThese } from "./none-of-these";
import { WhoChooses } from "./who-chooses";

const ACROSS = 3;

export interface CompareVendorsProps {
  readonly projectId: string;
  readonly work: FamilyWork;
}

/** AMPM's pick has the page's gold; without one, the only one there is; else none stands out. */
const mainOf = (offers: readonly Offer[]): Offer | undefined =>
  offers.find(({ option }) => option.isPick) ?? (offers.length === 1 ? offers[0] : undefined);

/**
 * Those sent for one kind of work, side by side (App-VendorPick, Portal-Vendor): the shortlist once it has two, with
 * the way back to the others, and the way to say that none of them suits.
 *
 *   <CompareVendors projectId={wedding.id} work={work} />
 */
export function CompareVendors({ projectId, work }: CompareVendorsProps) {
  const [showsAll, setShowsAll] = useKeptFlag(`compare-all-${work.key}`);
  const isLarge = useLargeText();
  const compared = showsAll ? work.open : comparedOffers(work);
  const others = work.open.filter((offer) => !compared.includes(offer));
  const main = mainOf(compared);
  const across = Math.min(compared.length, ACROSS);
  const canDecide = work.open.some(({ option }) => option.canDecide);
  return (
    <Stack gap={4.5}>
      <WhoChooses projectId={projectId} work={work} />
      <Grid
        gap={3}
        columns={{ base: isLarge ? 1 : Math.min(across, 2), md: across, lg: Math.max(across, 2) }}
        testID="compare-vendors"
      >
        {compared.map((offer) => (
          <CompareCard
            key={offer.option.id}
            projectId={projectId}
            offer={offer}
            isMain={offer === main}
            marksShortlist={!compared.every(isShortlisted)}
          />
        ))}
      </Grid>
      <Row gap={2.5} justify="end" wrap>
        {others.length > 0 ? (
          <Button variant="secondary" onPress={() => setShowsAll(true)} testID="compare-others">
            {`Look at ${listInWords(others.map(({ option }) => option.vendor.name))} again`}
          </Button>
        ) : null}
        {canDecide ? <NoneOfThese projectId={projectId} work={work} /> : null}
      </Row>
    </Stack>
  );
}
