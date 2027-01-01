import { useState } from "react";

import type { DesignDetail, DesignVersion, WeddingProjectStaffView } from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";
import { Button, Callout } from "@ampm/ui";

import { VersionMoveSheet } from "@/features/shown-versions/version-move-sheet";
import { isVersionMove } from "@/features/shown-versions/version-moves";
import { draftOf } from "@/features/shown-versions/version.format";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingDesignsHref } from "@/features/weddings/weddings.format";

import { PutAwayNote } from "./design-facts";
import { DesignSheet } from "./design-sheet";
import { DesignVersionParts, type DesignVersionProps } from "./design-version";
import { DESIGN_NOUN, designStands } from "./designs.format";
import { canStartAnother, nextStep, startLabel, type DesignAsking } from "./next-step";
import { ShareDesignSheet } from "./share-design-sheet";
import { useDesignPermissions } from "./use-design-permissions";
import { useDesignMoves } from "./use-design-writes";
import { WordsSheet } from "./words-sheet";

export interface DesignPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly design: DesignDetail;
}

/** Its name, where the version that is looked at stands, and the way to the next where the page's card doesn't ask for it. */
function DesignHead({ wedding, design, version, rights, onAsk }: DesignVersionProps) {
  const given = { design, version, rights, isAsked: false };
  const canStart = canStartAnother(given) && nextStep(given) !== "start";
  return (
    <WeddingHead
      wedding={wedding}
      section="designs"
      record={design.title}
      line={designStands(design, version, new Date())}
      actions={
        canStart ? (
          <Button variant="secondary" onPress={() => onAsk("start")} testID="design-start">
            {startLabel(design)}
          </Button>
        ) : undefined
      }
    />
  );
}

function DesignParts(props: DesignVersionProps) {
  const { wedding, design, rights } = props;
  return (
    <>
      <DesignHead {...props} />
      {design.status === "archived" ? (
        <PutAwayNote projectId={wedding.id} design={design} canBringBack={rights.canBringBack} />
      ) : null}
      {wedding.status === "on_hold" && rights.canTakeBack ? (
        <Callout kind="info" title="The wedding is on hold">
          Nothing goes to the family, and they answer nothing, until it goes on.
        </Callout>
      ) : null}
      <DesignVersionParts {...props} />
    </>
  );
}

interface SheetsProps extends DesignPageProps {
  readonly version: DesignVersion | null;
  readonly asking: DesignAsking | null;
  readonly onClose: () => void;
  readonly onStarted: (versionId: string) => void;
}

/** What the page's buttons open over it, one at a time. */
function DesignSheets({ wedding, design, version, asking, onClose, onStarted }: SheetsProps) {
  const projectId = wedding.id;
  const draft = draftOf(design);
  const of = { projectId, designId: design.id, versionId: version?.id ?? "" };
  return (
    <>
      <DesignSheet {...{ wedding, design, onClose }} isOpen={asking === "edit"} />
      <WordsSheet
        {...{ projectId, design, onClose, onStarted }}
        version={asking === "words" ? (draft ?? null) : null}
        isOpen={asking === "start" || asking === "words"}
      />
      {draft ? (
        <ShareDesignSheet {...{ projectId, design, draft, onClose }} isOpen={asking === "share"} />
      ) : null}
      <VersionMoveSheet
        {...{ version, onClose }}
        record={design}
        noun={DESIGN_NOUN}
        move={isVersionMove(asking) ? asking : null}
        writes={useDesignMoves(of)}
        home={weddingDesignsHref(projectId)}
      />
    </>
  );
}

/**
 * One design of a wedding (ADesignTeam): the version it stands at until another is chosen, what it is, and what the
 * team says of it.
 *
 *   <DesignPage wedding={wedding} design={design} />
 */
export function DesignPage({ wedding, design }: DesignPageProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [asking, setAsking] = useState<DesignAsking | null>(null);
  const rights = useDesignPermissions(wedding).rightsOn(design);
  const version =
    design.versions.find(({ id }) => id === chosenId) ?? currentVersionOf(design.versions);
  return (
    <>
      <DesignParts
        {...{ wedding, design, version, rights }}
        onChoose={setChosenId}
        onAsk={setAsking}
      />
      <DesignSheets
        {...{ wedding, design, version, asking }}
        onClose={() => setAsking(null)}
        onStarted={setChosenId}
      />
    </>
  );
}
