import type { InvitationVersion } from "@ampm/core";
import { Button } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { sharedOn } from "@/features/wedding-designs/designs.format";

import type { InvitationAsking } from "./next-step";
import type { InvitationRights } from "./use-invitation-permissions";

export interface VersionNoteProps {
  readonly version: InvitationVersion;
  readonly rights: InvitationRights;
  readonly onAsk: (asking: InvitationAsking) => void;
}

/** Whether it still changes, and why (AC-09.1); null for one that is out of the way already. */
function wordsOf(version: InvitationVersion): {
  readonly title: string;
  readonly text: string;
} | null {
  const name = `Version ${version.versionNumber}`;
  const text = `${sharedOn(version, new Date())} Nothing in it can change now.`;
  switch (version.status) {
    case "draft":
      return { title: `${name} is a draft`, text: "Only the team sees it until you share it." };
    case "shared":
      return { title: `${name} is shared`, text };
    case "approved":
      return { title: `${name} is approved`, text };
    case "revision_requested":
    case "rejected":
      return { title: `${name} was shared`, text };
    default:
      return null;
  }
}

interface Undo {
  readonly label: string;
  readonly asking: InvitationAsking;
  readonly testID: string;
}

/** What undoes it: a draft is deleted, one the family has not answered is taken back. */
function undoOf({ version: { status }, rights }: VersionNoteProps): Undo | null {
  if (status === "draft" && rights.canDelete)
    return { label: "Delete this version", asking: "delete-version", testID: "invitation-drop" };
  if (status === "shared" && rights.canTakeBack)
    return { label: "Take it back", asking: "take-back", testID: "invitation-take-back" };
  return null;
}

/**
 * Whether the version that is looked at can still change, with the way to undo it (ADesignTeam's "Version 3 is shared").
 *
 *   <VersionNote {...{ version, rights }} onAsk={setAsking} />
 */
export function VersionNote(props: VersionNoteProps) {
  const words = wordsOf(props.version);
  const undo = undoOf(props);
  if (!words) return null;
  return (
    <NotePanel icon="lock" {...words} testID="invitation-version-note">
      {undo ? (
        <Button variant="link" onPress={() => props.onAsk(undo.asking)} testID={undo.testID}>
          {undo.label}
        </Button>
      ) : null}
    </NotePanel>
  );
}
