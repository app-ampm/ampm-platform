import { FilterChip, ScrollRow, Stack } from "@ampm/ui";

import { NothingShared } from "../own-weddings/nothing-shared";
import { OwnWeddingError } from "../own-weddings/own-wedding-error";
import { ChosenVendor } from "./chosen-vendor";
import type { FamilyWork } from "./family-works";
import { LookingAgain } from "./looking-again";
import { useShownWork } from "./use-shown-work";
import { VendorChoices } from "./vendor-choices";
import { VendorsLoading } from "./vendors-loading";
import { workChip } from "./vendors-page.format";

interface WorkChipsProps {
  readonly works: readonly FamilyWork[];
  readonly shown: FamilyWork;
  readonly onShow: (work: FamilyWork) => void;
}

/** A chip for each kind of work, with where it stands; none where there is only one. */
function WorkChips({ works, shown, onShow }: WorkChipsProps) {
  if (works.length < 2) return null;
  return (
    <ScrollRow bleeds accessibilityLabel="What you need vendors for" testID="vendor-works">
      {works.map((work) => (
        <FilterChip
          key={work.key}
          label={workChip(work, works)}
          selected={work.key === shown.key}
          onPress={() => onShow(work)}
          testID={`vendor-chip-${work.category.id}`}
        />
      ))}
    </ScrollRow>
  );
}

interface WorkBodyProps {
  readonly projectId: string;
  readonly work: FamilyWork;
}

/** Those to choose from, whom they chose, or that AMPM looks for somebody else. */
function WorkBody({ projectId, work }: WorkBodyProps) {
  if (work.chosen) return <ChosenVendor projectId={projectId} chosen={work.chosen} />;
  if (work.standing === "looking") return <LookingAgain work={work} />;
  return <VendorChoices projectId={projectId} work={work} />;
}

/**
 * The vendors AMPM sent the family (CP-26, AVendors2, D-333), one kind of work at a time: the cards to choose from, or
 * whom they chose for it.
 *
 *   <FamilyVendors projectId={wedding.id} />
 */
export function FamilyVendors({ projectId }: { readonly projectId: string }) {
  const { works, shown, show, error, refetch } = useShownWork(projectId);
  if (!works)
    return error ? <OwnWeddingError error={error} onRetry={refetch} /> : <VendorsLoading />;
  if (!shown)
    return (
      <NothingShared
        projectId={projectId}
        what="vendors"
        title="Your vendors show here once we send you some"
        description="We look for the people who suit your wedding. Then you see their work, and choose."
        testID="vendors-empty"
      />
    );
  return (
    <Stack gap={6} testID="family-vendors">
      <WorkChips works={works} shown={shown} onShow={show} />
      <WorkBody projectId={projectId} work={shown} />
    </Stack>
  );
}
