import { Button, Stack } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { chooseVendorHref } from "../own-weddings/own-wedding.format";
import { isShortlisted, type FamilyWork } from "./family-works";
import { NoneOfThese } from "./none-of-these";
import { VendorCard } from "./vendor-card";
import { VendorCards } from "./vendor-cards";
import { WhoChooses } from "./who-chooses";

export interface VendorChoicesProps {
  readonly projectId: string;
  readonly work: FamilyWork;
}

/** The way to those side by side with what is in each price; nothing where there is nobody to compare. */
function Compare({ projectId, work: { key, open } }: VendorChoicesProps) {
  const link = usePageLink();
  if (open.length < 2) return null;
  const hasShortlist = open.filter(isShortlisted).length >= 2;
  return (
    <Button
      variant="link"
      {...link(chooseVendorHref(projectId, key))}
      className="self-start"
      testID="vendor-compare"
    >
      {hasShortlist ? "Compare your shortlist" : "Compare them side by side"}
    </Button>
  );
}

/**
 * Those to choose from for one kind of work (AVendors2): a card each, to shortlist, choose or say no to, and the way to
 * say that none of them suits.
 *
 *   <VendorChoices projectId={wedding.id} work={work} />
 */
export function VendorChoices({ projectId, work }: VendorChoicesProps) {
  const { open } = work;
  return (
    <Stack gap={6}>
      <WhoChooses projectId={projectId} work={work} />
      <VendorCards count={open.length} testID="vendor-cards">
        {open.map((offer) => (
          <VendorCard
            key={offer.option.id}
            projectId={projectId}
            offer={offer}
            isAlone={open.length === 1}
          />
        ))}
      </VendorCards>
      <Compare projectId={projectId} work={work} />
      {/* The only one there is has its own way to say no. */}
      {open.length > 1 && open.some(({ option }) => option.canDecide) ? (
        <NoneOfThese projectId={projectId} work={work} />
      ) : null}
    </Stack>
  );
}
