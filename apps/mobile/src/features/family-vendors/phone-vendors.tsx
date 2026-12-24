import { FilterChip, ScrollRow } from "@ampm/ui";

import { ChosenVendor } from "./chosen-vendor";
import { workName } from "./family-vendors.format";
import type { FamilyWork } from "./family-works";
import { LookingAgain } from "./looking-again";
import { useShownWork } from "./use-shown-work";
import { VendorDeck } from "./vendor-deck";

interface WorkChipsProps {
  readonly works: readonly FamilyWork[];
  readonly shown: FamilyWork;
  readonly onShow: (work: FamilyWork) => void;
}

/** A chip for each kind of work, with how many there are to look at (App-Vendors). */
function WorkChips({ works, shown, onShow }: WorkChipsProps) {
  if (works.length < 2) return null;
  return (
    <ScrollRow bleeds accessibilityLabel="What you need vendors for" testID="vendor-works">
      {works.map((work) => (
        <FilterChip
          key={work.key}
          label={workName(work, works)}
          count={work.standing === "choose" ? work.open.length : undefined}
          icon={work.standing === "settled" ? "check" : undefined}
          selected={work.key === shown.key}
          onPress={() => onShow(work)}
          testID={`vendor-chip-${work.category.id}`}
        />
      ))}
    </ScrollRow>
  );
}

function WorkBody({ projectId, work }: { readonly projectId: string; readonly work: FamilyWork }) {
  if (work.chosen) return <ChosenVendor projectId={projectId} chosen={work.chosen} />;
  if (work.standing === "looking") return <LookingAgain work={work} />;
  return <VendorDeck projectId={projectId} work={work} />;
}

/**
 * A phone's vendors (App-Vendors): one kind of work at a time, the cards to choose from or whom they chose.
 *
 *   <PhoneVendors projectId={wedding.id} />
 */
export function PhoneVendors({ projectId }: { readonly projectId: string }) {
  const { works = [], shown, show } = useShownWork(projectId);
  if (!shown) return null;
  return (
    <>
      <WorkChips works={works} shown={shown} onShow={show} />
      <WorkBody projectId={projectId} work={shown} />
    </>
  );
}
