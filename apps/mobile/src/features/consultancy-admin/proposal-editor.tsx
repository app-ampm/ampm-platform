import type { HotelEnquiryStaffDetailView, HotelProposalInternalView } from "@ampm/core";
import { Screen, SplitPane, Stack, useLayoutAt, type PageLink } from "@ampm/ui";

import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { ProposalCostsCard } from "./proposal-costs-card";
import { ProposalEditorHeader } from "./proposal-editor-header";
import { ProposalEditorSide } from "./proposal-editor-side";
import { ProposalMainAction } from "./proposal-main-action";
import { ProposalWordsCard } from "./proposal-words-card";
import { useProposalEditor } from "./use-proposal-editor";

export interface ProposalEditorProps {
  readonly enquiry: HotelEnquiryStaffDetailView;
  /** The saved draft being changed; null for a new proposal. */
  readonly proposal: HotelProposalInternalView | null;
  /** Who it is for: "Ananya". */
  readonly callName: string;
  readonly onCreated: (proposalId: string) => void;
  /** Back to the enquiry. */
  readonly onLeave: () => void;
  /** Opens the client's own page of the enquiry. */
  readonly preview: PageLink;
}

/**
 * A proposal being written, on a page of its own (Admin-Proposal): the lines and the total at the left
 * with how long it holds, what AMPM keeps and what to check at the right. It is saved as a draft first;
 * sending is a step of its own, once nothing is left to save. Leaving asks first while something is
 * not saved. On a phone the gold button stays at the foot of the page.
 */
export function ProposalEditor(props: ProposalEditorProps) {
  const { enquiry, proposal, callName, onCreated, onLeave, preview } = props;
  const isWide = useLayoutAt("md");
  const editor = useProposalEditor({ enquiryId: enquiry.id, proposal, onCreated });
  const page = useUnsavedPage(editor.isChanged);
  const action = { enquiry, proposal, callName, onLeave, editor };
  return (
    <Screen
      width="wide"
      header={<ProposalEditorHeader {...action} onBack={onLeave} preview={preview} />}
      footer={isWide ? null : <ProposalMainAction {...action} className="self-stretch" />}
    >
      <SplitPane
        sideWidth="lg"
        gap={4.5}
        side={<ProposalEditorSide editor={editor} proposal={proposal} callName={callName} />}
      >
        <Stack gap={4.5} testID={`proposal-form-${proposal?.id ?? "new"}`}>
          <ProposalCostsCard
            draft={editor.draft}
            callName={callName}
            isDisabled={editor.isSaving}
            canSave={editor.canSave}
          />
          <ProposalWordsCard draft={editor.draft} proposal={proposal} />
        </Stack>
      </SplitPane>
      <UnsavedSheet {...page} />
    </Screen>
  );
}
