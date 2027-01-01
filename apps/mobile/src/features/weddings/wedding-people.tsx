import { useMe } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { Button, EmptyState, Skeleton } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { usePageLink } from "@/navigation/use-page-link";

import { FamilyPart } from "./family-part";
import { TeamPart } from "./team-part";
import { useWeddingPeoplePermissions } from "./use-wedding-people-permissions";
import { useWeddingPermissions } from "./use-wedding-permissions";
import { WeddingFacts } from "./wedding-facts";
import { WeddingHead } from "./wedding-head";
import type { WeddingVerb } from "./wedding-moves";
import { weddingEditHref } from "./weddings.format";

interface WeddingProps {
  readonly wedding: WeddingProjectStaffView;
}

export interface WeddingPeopleProps extends WeddingProps {
  /** Asks about a change of where the wedding stands. */
  readonly onMove: (verb: WeddingVerb) => void;
}

/** The way to change the facts; nothing for whoever may not, or once the wedding is finished. */
function ChangeThese({ wedding }: WeddingProps) {
  const link = usePageLink();
  const { canEdit } = useWeddingPermissions();
  if (wedding.status === "closed" || !canEdit(wedding)) return null;
  return (
    <Button
      variant="link"
      size="sm"
      className="self-start"
      {...link(weddingEditHref(wedding.id))}
      accessibilityLabel="Change the facts"
      testID="wedding-change-facts"
    >
      Change these
    </Button>
  );
}

function PutOnHold({ wedding, onMove }: WeddingPeopleProps) {
  const moves = useWeddingPermissions().movesOf(wedding);
  if (!moves.includes("hold")) return null;
  return (
    <Button
      variant="secondary"
      fullWidth
      onPress={() => onMove("hold")}
      testID="wedding-people-hold"
    >
      Put this wedding on hold
    </Button>
  );
}

/**
 * Who is on a wedding, and what it is (TW-33, AWedPeople): AMPM's team and the two who sign in for the family, each
 * shown to those whose role has it (Sales sees the family alone, the creative team AMPM's own), beside its facts.
 *
 *   <WeddingPeople wedding={wedding} onMove={setVerb} />
 */
export function WeddingPeople({ wedding, onMove }: WeddingPeopleProps) {
  const { canOpen, team, family } = useWeddingPeoplePermissions(wedding);
  const isKnown = useMe().data !== undefined;
  const head = <WeddingHead wedding={wedding} section="people" title="People and settings" />;
  if (!canOpen) {
    return (
      <>
        {head}
        {isKnown ? (
          <EmptyState icon="lock" title="Who is on this wedding isn’t part of your role" />
        ) : (
          <Skeleton className="h-72 w-full" />
        )}
      </>
    );
  }
  return (
    <>
      {head}
      <PageColumns
        look="close"
        ratio={2.1}
        main={
          <>
            {team.canRead ? <TeamPart wedding={wedding} /> : null}
            {family.canRead ? <FamilyPart wedding={wedding} /> : null}
          </>
        }
        side={
          <>
            <WeddingFacts wedding={wedding}>
              <ChangeThese wedding={wedding} />
            </WeddingFacts>
            <PutOnHold wedding={wedding} onMove={onMove} />
          </>
        }
      />
    </>
  );
}
