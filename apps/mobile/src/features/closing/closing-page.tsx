import { useMe } from "@ampm/api-client";
import { indiaDay, type WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, Skeleton, Stack } from "@ampm/ui";

import { PartHeading } from "@/features/shown-versions/part-heading";
import { useWeddingPermissions } from "@/features/weddings/use-wedding-permissions";
import type { WeddingVerb } from "@/features/weddings/wedding-moves";

import { closingLine } from "./closing.format";
import { FinalAccountPanel } from "./final-account-panel";
import { useClosingPermissions } from "./use-closing-permissions";

export interface ClosingPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly onMove: (verb: WeddingVerb) => void;
}

/**
 * What is left to settle once a wedding is over (Admin-Closing, TW-45, TW-84, D-426).
 *
 *   <ClosingPage wedding={wedding} onMove={onMove} />
 */
export function ClosingPage({ wedding, onMove }: ClosingPageProps) {
  const may = useClosingPermissions(wedding);
  const canStart = useWeddingPermissions().movesOf(wedding).includes("start-closing");
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <Skeleton className="h-96 w-full rounded-3xl" testID="closing-loading" />;
  if (!may.canOpen) {
    return <EmptyState icon="lock" title="Closing a wedding isn’t part of your role" />;
  }
  const start = {
    label: "Start closing",
    icon: "check",
    onPress: () => onMove("start-closing"),
    testID: "closing-start",
  } as const;
  return (
    <Stack gap={4.5} testID="wedding-closing">
      <PartHeading
        title="Closing"
        standing={closingLine(wedding, indiaDay(new Date()))}
        add={canStart ? start : undefined}
      />
      {may.account.canRead ? <FinalAccountPanel wedding={wedding} may={may.account} /> : null}
    </Stack>
  );
}
