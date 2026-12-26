import { useClosingList, useMe } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Columns, EmptyState, Skeleton, Stack } from "@ampm/ui";

import { useWeddingPermissions } from "@/features/weddings/use-wedding-permissions";
import type { WeddingVerb } from "@/features/weddings/wedding-moves";

import { ArchivingPanel } from "./archiving-panel";
import { ClosingDays } from "./closing-days";
import { ClosingHeading } from "./closing-heading";
import { ClosingListPart } from "./closing-list-part";
import { FamilySide } from "./family-side";
import { FinalAccountPanel } from "./final-account-panel";
import { useClosingPermissions } from "./use-closing-permissions";

export interface ClosingPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly onMove: (verb: WeddingVerb) => void;
}

/** The three cards, once it is known until when the family reads the wedding. */
function DaysOnceKnown({ projectId, isMine }: { projectId: string; isMine: boolean }) {
  const list = useClosingList(projectId, { enabled: isMine }).data;
  return list ? <ClosingDays list={list} /> : null;
}

/**
 * What is left to settle once a wedding is over, what it came to, what its family has and says, closing it, and
 * what becomes of it then (Admin-Closing, TW-45, TW-84, D-426 to D-429). Everyone who settles something of it opens the page, with the items that are theirs.
 *
 *   <ClosingPage wedding={wedding} onMove={onMove} />
 */
export function ClosingPage({ wedding, onMove }: ClosingPageProps) {
  const { canOpen, account, list, family, archiving } = useClosingPermissions(wedding);
  const canStart = useWeddingPermissions().movesOf(wedding).includes("start-closing");
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <Skeleton className="h-96 w-full rounded-3xl" testID="closing-loading" />;
  if (!canOpen) {
    return <EmptyState icon="lock" title="Closing a wedding isn’t part of your role" />;
  }
  return (
    <Stack gap={4.5} testID="wedding-closing">
      <ClosingHeading
        wedding={wedding}
        may={list}
        onStart={canStart ? () => onMove("start-closing") : undefined}
      />
      {archiving.canRead ? <ArchivingPanel projectId={wedding.id} may={archiving} /> : null}
      <Columns ratios={[1.2, 1]} align="start">
        {list.canRead ? (
          <ClosingListPart
            projectId={wedding.id}
            may={list}
            isClosed={wedding.status === "closed"}
          />
        ) : null}
        {account.canRead ? <FinalAccountPanel wedding={wedding} may={account} /> : null}
      </Columns>
      <FamilySide projectId={wedding.id} may={family} />
      <DaysOnceKnown projectId={wedding.id} isMine={list.canRead} />
    </Stack>
  );
}
