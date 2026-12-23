import { useStartInvitationVersion, useUpdateInvitationVersion } from "@ampm/api-client";
import type { InvitationDetail, InvitationVersion } from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { draftOf } from "@/features/shown-versions/version.format";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { draftFromWords, picturesFromChoices, wordsBody, type WordsDraft } from "./words-form";

export interface WordsTarget {
  readonly projectId: string;
  readonly invitation: InvitationDetail;
  /** The draft whose words change; null starts the next version. */
  readonly version: InvitationVersion | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Called with a version just started, to look at. */
  readonly onStarted: (versionId: string) => void;
}

const bodyOf = (draft: WordsDraft) => ({
  summary: textOrNull(withoutNul(draft.summary)),
  words: wordsBody(draft),
});

/** Starts a version, or saves what changed of a draft; nothing changed closes the sheet. */
function useSave({ projectId, invitation, version, onClose, onStarted }: WordsTarget) {
  const of = { projectId, invitationId: invitation.id };
  const start = useStartInvitationVersion(of);
  const update = useUpdateInvitationVersion({ ...of, versionId: version?.id ?? "" });
  const change = useSheetChange(onClose);
  const save = (draft: WordsDraft, opened: WordsDraft): void => {
    const body = bodyOf(draft);
    if (version) {
      const changes = changedEntries(body, bodyOf(opened));
      if (Object.keys(changes).length === 0) return onClose();
      return change(update, changes, () => ({ title: "The words are saved", tone: "success" }));
    }
    change(start, { ...body, picturesFrom: draft.picturesFrom }, (answer) => {
      const started = draftOf(answer);
      if (started) onStarted(started.id);
      return { title: `Version ${started?.versionNumber ?? ""} is started`, tone: "success" };
    });
  };
  return { save, isPending: start.isPending || update.isPending };
}

/**
 * The state and the save of a version's words: a new version opens on the words of the one before it.
 *
 *   const form = useWordsForm({ projectId, invitation, version: null, isOpen, onClose, onStarted });
 */
export function useWordsForm(target: WordsTarget) {
  const { invitation, version, isOpen } = target;
  const opened = useAtOpening(isOpen, { invitation, version });
  const { draft, patch } = useSheetDraft(isOpen, opened, draftFromWords);
  const { save, isPending } = useSave({ ...target, version: opened.version });
  return {
    draft,
    patch,
    isPending,
    /** The version whose words these are; null for one that is started. */
    version: opened.version,
    picturesFrom: picturesFromChoices(opened.invitation),
    submit: () => {
      if (!isPending) save(draft, draftFromWords(opened));
    },
  };
}

export type WordsForm = ReturnType<typeof useWordsForm>;
