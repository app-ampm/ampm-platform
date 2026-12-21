import { useCreateProposal, useUpdateProposal } from "@ampm/api-client";
import type { HotelProposalInternalView } from "@ampm/core";
import { useToast } from "@ampm/ui";

import {
  draftFromProposal,
  hasWritten,
  isDraftChanged,
  proposalRequest,
  proposalUpdateRequest,
} from "./proposal-draft";
import { useFailureToast } from "./use-failure-toast";
import { useProposalDraft } from "./use-proposal-draft";

export interface ProposalEditorOptions {
  readonly enquiryId: string;
  /** The saved draft being changed; null while a new proposal is written. */
  readonly proposal: HotelProposalInternalView | null;
  /** A new proposal was saved: the page goes on with it as a draft. */
  readonly onCreated: (proposalId: string) => void;
}

/** The two saves: the first makes version 1's draft (or the next), the rest replace its terms and lines. */
function useSave({ enquiryId, proposal, onCreated }: ProposalEditorOptions) {
  const toast = useToast();
  const fail = useFailureToast();
  const create = useCreateProposal(enquiryId);
  const update = useUpdateProposal(proposal?.id ?? "", enquiryId);
  type Create = Parameters<typeof create.mutate>[0];
  type Update = Parameters<typeof update.mutate>[0];
  return {
    isSaving: create.isPending || update.isPending,
    create: (request: Create): void =>
      create.mutate(request, {
        onSuccess: ({ id, versionNumber }) => {
          toast.show({ title: `Draft ${versionNumber} saved`, tone: "success" });
          onCreated(id);
        },
        onError: fail("Could not draft the proposal"),
      }),
    update: (request: Update): void =>
      update.mutate(request, {
        onSuccess: ({ versionNumber }) =>
          toast.show({ title: `Draft ${versionNumber} saved`, tone: "success" }),
        onError: fail("Could not save the proposal"),
      }),
  };
}

/**
 * A proposal being written: its text, whether it can be saved and whether there is anything to save. A
 * reader without the internal amounts never saw the internal total, so it is neither theirs to change
 * nor sent back (`withInternalTotal`).
 */
export function useProposalEditor(options: ProposalEditorOptions) {
  const { enquiryId, proposal } = options;
  const draft = useProposalDraft(proposal ? draftFromProposal(proposal) : undefined);
  const saves = useSave(options);
  const written = { totals: draft.totals, lines: draft.lines.items };
  const withInternalTotal = proposal === null || proposal.internalTotal !== undefined;
  const newRequest = proposal ? null : proposalRequest(enquiryId, written.totals, written.lines);
  const changes = proposal
    ? proposalUpdateRequest(written.totals, written.lines, withInternalTotal)
    : null;
  const save = (): void => {
    if (saves.isSaving) return;
    if (newRequest) saves.create(newRequest);
    if (changes) saves.update(changes);
  };
  return {
    draft,
    written,
    withInternalTotal,
    canSave: newRequest !== null || changes !== null,
    isSaving: saves.isSaving,
    /** Something here is not saved yet; an untouched new page has nothing to lose. */
    isChanged: proposal
      ? isDraftChanged(proposal, written, withInternalTotal)
      : hasWritten(written),
    save,
  };
}

export type ProposalEditorState = ReturnType<typeof useProposalEditor>;
