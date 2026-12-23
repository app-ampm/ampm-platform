import { useState } from "react";

import { useAddDesignNote, useDesignNotes, type DesignVersionOf } from "@ampm/api-client";
import type { DesignDetail, DesignVersion, WeddingProjectStaffView } from "@ampm/core";
import { designCurrent } from "@ampm/policy";
import { Callout, Columns, Stack } from "@ampm/ui";

import { TeamNotes } from "@/components/team-notes";

import type { DesignAsking } from "./design-buttons";
import { DesignBrief, DesignFacts, PutAwayNote } from "./design-facts";
import { DesignMoveSheet } from "./design-move-sheet";
import type { DesignMove } from "./design-moves";
import { DesignSheet } from "./design-sheet";
import { draftOf } from "./designs.format";
import { ShareDesignSheet } from "./share-design-sheet";
import { useDesignPermissions } from "./use-design-permissions";
import { VersionPanel, type VersionPanelProps } from "./version-panel";
import { WordsSheet } from "./words-sheet";

export interface DesignPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly design: DesignDetail;
}

interface NotesProps {
  readonly of: DesignVersionOf;
  readonly versionNumber: number;
  readonly canWrite: boolean;
}

/** What the team says among itself about the version that is looked at, before the family sees it and after. */
function VersionNotes({ of, versionNumber, canWrite }: NotesProps) {
  const notes = useDesignNotes(of);
  const add = useAddDesignNote(of);
  return (
    <TeamNotes
      notes={notes}
      {...(canWrite ? { add } : {})}
      label={`Notes on version ${versionNumber}, for the team`}
      keptAs={`design-note-${of.versionId}`}
      testID="design-note"
    />
  );
}

function DesignParts(props: VersionPanelProps) {
  const { wedding, design, version, rights, onAsk } = props;
  const of = { projectId: wedding.id, designId: design.id };
  return (
    <Stack gap={4.5}>
      {design.status === "archived" ? (
        <PutAwayNote projectId={wedding.id} design={design} canBringBack={rights.canBringBack} />
      ) : null}
      {wedding.status === "on_hold" && rights.canTakeBack ? (
        <Callout kind="info" title="The wedding is on hold">
          Nothing goes to the family, and they answer nothing, until it goes on.
        </Callout>
      ) : null}
      <VersionPanel {...props} />
      <Columns ratios={[1, 1]} gap={4.5} align="start">
        <Stack gap={4.5}>
          <DesignFacts {...{ design, rights, onAsk }} />
          <DesignBrief design={design} />
        </Stack>
        {version && rights.canReadNotes ? (
          <VersionNotes
            key={version.id}
            of={{ ...of, versionId: version.id }}
            versionNumber={version.versionNumber}
            canWrite={rights.canWriteNotes}
          />
        ) : null}
      </Columns>
    </Stack>
  );
}

const MOVES: readonly DesignAsking[] = ["take-back", "delete-version", "put-away", "delete"];
const isMove = (asking: DesignAsking | null): asking is DesignMove =>
  asking !== null && MOVES.includes(asking);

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
      <DesignMoveSheet
        {...{ projectId, design, version, onClose }}
        move={isMove(asking) ? asking : null}
      />
    </>
  );
}

/**
 * One design of a wedding (Admin-Designs): the version it stands at until another is chosen, what it is, and what the
 * team says of it.
 *
 *   <DesignPage wedding={wedding} design={design} />
 */
export function DesignPage({ wedding, design }: DesignPageProps) {
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [asking, setAsking] = useState<DesignAsking | null>(null);
  const rights = useDesignPermissions(wedding).rightsOn(design);
  const version =
    design.versions.find(({ id }) => id === chosenId) ?? designCurrent(design.versions);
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
