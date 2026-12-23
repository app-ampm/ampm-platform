import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useClientDesign, useWeddingOfDesign } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { EmptyState, Screen, ScreenHeader } from "@ampm/ui";

import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";
import { familyDesignsHref } from "@/features/own-weddings/own-wedding.format";
import { KeepState } from "@/lib/kept-state";
import { useBackTo } from "@/navigation/use-back-to";

import { DESIGN_NOT_HERE } from "./family-designs.format";
import { DesignsLoading } from "./family-designs";
import { FamilyDesign } from "./family-design";

export interface FamilyDesignScreenProps {
  /** The wedding the address names, or every one of theirs: a message about a design names the design alone. */
  readonly projectIds: readonly string[];
  readonly designId: string;
  readonly tabBar?: ReactNode;
}

/** The design, whichever of their weddings it is for. */
function useDesignOf(designId: string, projectIds: readonly string[]) {
  const wedding = useWeddingOfDesign(designId, projectIds);
  const projectId = wedding.projectId ?? "";
  const design = useClientDesign({ projectId, designId });
  const isGone = isAppError(design.error) && design.error.code === "not_found";
  return {
    projectId,
    design: design.data,
    isMissing: wedding.projectId === null || isGone,
    error: wedding.error ?? design.error,
    refetch: wedding.error ? wedding.refetch : () => void design.refetch(),
  };
}

/**
 * One thing AMPM designed for the family, at `/portal/wedding/designs/[designId]` (CP-29, AC-09.1, AC-09.5, D-337): its
 * versions, the comments on its pictures, and the way to say yes, ask for changes or say no. Never the brief, the
 * team's notes, or that a next version is being made.
 *
 *   <FamilyDesignScreen projectIds={[wedding.id]} designId={designId} tabBar={<AppTabBar />} />
 */
export function FamilyDesignScreen({ projectIds, designId, tabBar }: FamilyDesignScreenProps) {
  const router = useRouter();
  const { projectId, design, isMissing, error, refetch } = useDesignOf(designId, projectIds);
  const home = familyDesignsHref(projectId || (projectIds[0] ?? ""));
  const onBack = useBackTo(home);
  if (design && !isMissing)
    return (
      <KeepState key={designId}>
        <FamilyDesign projectId={projectId} design={design} onBack={onBack} tabBar={tabBar} />
      </KeepState>
    );
  return (
    <Screen
      width="split"
      tabBar={tabBar}
      header={
        <ScreenHeader title="Your designs" onBack={onBack} backLabel="Back to your designs" />
      }
      testID="family-design-screen"
    >
      {isMissing ? (
        <EmptyState
          {...DESIGN_NOT_HERE}
          action={{ label: "See your designs", onPress: () => router.replace(home) }}
          testID="design-not-here"
        />
      ) : error ? (
        <OwnWeddingError error={error} onRetry={refetch} />
      ) : (
        <DesignsLoading />
      )}
    </Screen>
  );
}
