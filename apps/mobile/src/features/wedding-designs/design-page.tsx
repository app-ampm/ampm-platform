import { useState } from "react";
import { View } from "react-native";

import { useAddDesignNote, useDesignNotes, type DesignVersionOf } from "@ampm/api-client";
import type { DesignDetail, DesignVersion, WeddingProjectStaffView } from "@ampm/core";
import { designCurrent } from "@ampm/policy";
import { Callout, Card, cn, Columns, Stack, Text, useLayoutAt } from "@ampm/ui";

import { TeamNotes } from "@/components/team-notes";

import { DesignButtons, type DesignAsking } from "./design-buttons";
import { DesignCover } from "./design-cover";
import { DesignBrief, DesignFacts, PutAwayNote } from "./design-facts";
import { DesignMoveSheet } from "./design-move-sheet";
import type { DesignMove } from "./design-moves";
import { DesignSheet } from "./design-sheet";
import { draftOf } from "./designs.format";
import { ShareDesignSheet } from "./share-design-sheet";
import { useDesignPermissions, type DesignRights } from "./use-design-permissions";
import { VersionPictures } from "./version-pictures";
import { DesignTitle, VersionWords } from "./version-words";
import { WordsSheet } from "./words-sheet";

export interface DesignPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly design: DesignDetail;
}

interface PartsProps extends DesignPageProps {
  readonly version: DesignVersion | null;
  readonly rights: DesignRights;
  readonly onChoose: (versionId: string) => void;
  readonly onAsk: (asking: DesignAsking) => void;
}

/** The version that is looked at: its pictures, and beside them what it is and what comes next (Admin-Designs). */
function VersionPanel({ wedding, design, version, rights, onChoose, onAsk }: PartsProps) {
  const isWide = useLayoutAt("lg");
  return (
    <Card padding="none" className={cn("md:rounded-3xl", isWide && "flex-row")} testID="design">
      {version ? (
        <VersionPictures
          key={version.id}
          projectId={wedding.id}
          {...{ design, version, rights }}
          className={isWide ? "min-w-0 flex-1" : undefined}
        />
      ) : (
        <DesignCover
          design={design}
          url={null}
          className={isWide ? "min-h-96 flex-1" : "h-56 w-full"}
        />
      )}
      <View className={cn("gap-3.5 p-4.5 md:p-7", isWide && "w-96 shrink-0")}>
        <DesignTitle design={design} version={version} />
        {version ? (
          <VersionWords design={design} version={version} onChoose={onChoose} />
        ) : (
          <Text tone="muted">
            {rights.canStart
              ? "Nobody has started it yet. Add the first version, then its pictures."
              : "Nobody has started it yet."}
          </Text>
        )}
        <DesignButtons {...{ design, version, rights, onAsk }} />
      </View>
    </Card>
  );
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

function DesignParts(props: PartsProps) {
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
