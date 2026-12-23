import { Card, EmptyState, Stack, Text } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { OwnWeddingError } from "../own-weddings/own-wedding-error";
import { PhoneVendors } from "./phone-vendors";
import { useFamilyWorks } from "./use-family-works";
import { VendorsLoading } from "./vendors-loading";
import { WorkTiles } from "./work-tiles";

/** That one message reaches everybody, so nobody is rung by the family (Portal-Vendors). */
const ThroughAmpm = () => (
  <Card className="px-6 py-5">
    <Text>Everything goes through us, so one message to AMPM reaches all of them.</Text>
  </Card>
);

/**
 * The vendors AMPM sent the family (CP-26, App-Vendors and Portal-Vendors, D-333): a tile for each kind of work at a
 * desk, and on a phone a card at a time, to shortlist or say no to.
 *
 *   <FamilyVendors projectId={wedding.id} />
 */
export function FamilyVendors({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const { works, error, refetch } = useFamilyWorks(projectId);
  if (!works)
    return error ? <OwnWeddingError error={error} onRetry={refetch} /> : <VendorsLoading />;
  if (works.length === 0)
    return (
      <EmptyState
        title="Your vendors show here once we send you some"
        description="We look for the people who suit your wedding. Then you see their work, and choose."
        testID="vendors-empty"
      />
    );
  return (
    <Stack gap={4.5} testID="family-vendors">
      {isWide ? (
        <WorkTiles projectId={projectId} works={works} />
      ) : (
        <PhoneVendors projectId={projectId} />
      )}
      <ThroughAmpm />
    </Stack>
  );
}
