import type { ReactNode } from "react";

import { useClientDesign, useWeddingOfDesign } from "@ampm/api-client";

import { FamilyRecordScreen } from "@/features/own-weddings/family-record-screen";
import { familyDesignsHref } from "@/features/own-weddings/own-wedding.format";

import { FamilyDesign } from "./family-design";
import { DesignsLoading } from "./family-designs";
import { DESIGN_NOT_HERE } from "./family-designs.format";

export interface FamilyDesignScreenProps {
  /** The wedding the address names, or every one of theirs: a message about a design names it alone. */
  readonly projectIds: readonly string[];
  readonly designId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One thing AMPM designed for the family, at `/portal/wedding/designs/[designId]` (CP-29, AC-09.1, AC-09.5, D-337): its
 * versions, the comments on its pictures, and the way to say yes, ask for changes or say no. Never the brief, the
 * team's notes, or that a next version is being made.
 *
 *   <FamilyDesignScreen projectIds={[wedding.id]} designId={designId} tabBar={<AppTabBar />} />
 */
export function FamilyDesignScreen({ projectIds, designId, tabBar }: FamilyDesignScreenProps) {
  const wedding = useWeddingOfDesign(designId, projectIds);
  const read = useClientDesign({ projectId: wedding.projectId ?? "", designId });
  return (
    <FamilyRecordScreen
      {...{ wedding, read, projectIds, tabBar }}
      recordId={designId}
      homeOf={familyDesignsHref}
      all="your designs"
      notHere={DESIGN_NOT_HERE}
      loading={<DesignsLoading />}
      testID="design"
    >
      {({ projectId, record, onBack }) => (
        <FamilyDesign {...{ projectId, onBack, tabBar }} design={record} />
      )}
    </FamilyRecordScreen>
  );
}
