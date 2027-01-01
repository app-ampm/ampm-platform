import type { DesignVersion } from "@ampm/core";
import { Button } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";

import { sharedOn } from "./designs.format";
import type { DesignAsking } from "./next-step";
import type { DesignRights } from "./use-design-permissions";

export interface VersionNoteProps {
  readonly version: DesignVersion;
  readonly rights: DesignRights;
  readonly onAsk: (asking: DesignAsking) => void;
}

/** What the family has seen stays as they saw it (AC-09.1). */
const FIXED = "Nothing in it can change now. Its pictures were checked and cleared first.";

/** Whether it still changes, and why; null for one that is out of the way already. */
function wordsOf(version: DesignVersion): { readonly title: string; readonly text: string } | null {
  const name = `Version ${version.versionNumber}`;
  const text = `${sharedOn(version, new Date())} ${FIXED}`;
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
  readonly asking: DesignAsking;
  readonly testID: string;
}

/** What undoes it: a draft is deleted, one the family has not answered is taken back. */
function undoOf({ version: { status }, rights }: VersionNoteProps): Undo | null {
  if (status === "draft" && rights.canDelete)
    return { label: "Delete this version", asking: "delete-version", testID: "design-drop" };
  if (status === "shared" && rights.canTakeBack)
    return { label: "Take it back", asking: "take-back", testID: "design-take-back" };
  return null;
}

/**
 * Under what is known of a design, whether the version that is looked at can still change (ADesignTeam's "Version 3 is
 * shared"), with the way to undo it.
 *
 *   <VersionNote {...{ version, rights }} onAsk={setAsking} />
 */
export function VersionNote(props: VersionNoteProps) {
  const words = wordsOf(props.version);
  const undo = undoOf(props);
  if (!words) return null;
  return (
    <NotePanel icon="lock" {...words} testID="design-version-note">
      {undo ? (
        <Button variant="link" onPress={() => props.onAsk(undo.asking)} testID={undo.testID}>
          {undo.label}
        </Button>
      ) : null}
    </NotePanel>
  );
}
