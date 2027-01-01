import { useMe } from "@ampm/api-client";
import { indiaDay, type WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, Skeleton, Text } from "@ampm/ui";
import { View } from "react-native";

import { PageColumns } from "@/components/page-columns";
import { useWeddingPermissions } from "@/features/weddings/use-wedding-permissions";
import { WeddingHead } from "@/features/weddings/wedding-head";
import type { WeddingVerb } from "@/features/weddings/wedding-moves";

import { AfterClosingPanel } from "./after-closing-panel";
import { ArchivingPanel } from "./archiving-panel";
import { CloseWeddingPanel } from "./close-wedding-panel";
import { ClosingListPart } from "./closing-list-part";
import { closingLine, endedLine } from "./closing.format";
import { FamilyFeedbackPanel } from "./family-feedback-panel";
import { FamilyPhotos } from "./family-photos";
import { FinalAccountPart } from "./final-account-part";
import { useClosingPermissions } from "./use-closing-permissions";

export interface ClosingPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly onMove: (verb: WeddingVerb) => void;
}

/** What Sales has of it: what the family said, without the list or the account. */
function FamilyAlone({ wedding }: Pick<ClosingPageProps, "wedding">) {
  const { canReadFeedback } = useClosingPermissions(wedding).family;
  return (
    <PageColumns
      look="close"
      main={
        <View className="gap-6">
          <Text className="text-md">{closingLine(wedding, indiaDay(new Date()))}</Text>
          {canReadFeedback ? <FamilyFeedbackPanel projectId={wedding.id} /> : null}
        </View>
      }
      side={null}
    />
  );
}

function ListAndSteps({ wedding, onMove }: ClosingPageProps) {
  const { list, family, archiving } = useClosingPermissions(wedding);
  const canStart = useWeddingPermissions().movesOf(wedding).includes("start-closing");
  const isClosed = wedding.status === "closed";
  return (
    <PageColumns
      look="close"
      ratio={1.5}
      main={
        <>
          <ClosingListPart projectId={wedding.id} may={list} isClosed={isClosed} />
          {family.canReadPhotos ? (
            <FamilyPhotos
              projectId={wedding.id}
              canSet={family.canSetPhotos}
              canDrop={family.canDropPhotos}
            />
          ) : null}
        </>
      }
      side={
        <>
          <CloseWeddingPanel
            wedding={wedding}
            may={list}
            onStart={canStart ? () => onMove("start-closing") : undefined}
          />
          {archiving.canRead ? <ArchivingPanel projectId={wedding.id} may={archiving} /> : null}
          {isClosed ? null : <AfterClosingPanel wedding={wedding} />}
          {family.canReadFeedback ? <FamilyFeedbackPanel projectId={wedding.id} /> : null}
        </>
      }
    />
  );
}

function Parts(props: ClosingPageProps) {
  const { wedding } = props;
  const { canOpen, account, list } = useClosingPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <Skeleton className="h-96 w-full rounded-md" testID="closing-loading" />;
  if (!canOpen) {
    return <EmptyState icon="lock" title="Closing a wedding isn’t part of your role" />;
  }
  return (
    <View className="gap-9 lg:gap-12" testID="wedding-closing">
      {list.canRead ? <ListAndSteps {...props} /> : <FamilyAlone wedding={wedding} />}
      {account.canRead ? <FinalAccountPart wedding={wedding} may={account} /> : null}
    </View>
  );
}

/**
 * What is left to settle once a wedding is over, closing it and what becomes of it then, what its family has and says,
 * and what it came to (AClosing, AFinal, TW-45, TW-84, D-426 to D-429). Everyone who settles something of it opens the
 * page, with the items that are theirs.
 *
 *   <ClosingPage wedding={wedding} onMove={onMove} />
 */
export function ClosingPage(props: ClosingPageProps) {
  const { wedding } = props;
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="closing"
        line={endedLine(wedding, indiaDay(new Date()))}
      />
      <Parts {...props} />
    </>
  );
}
