import type { HotelEnquiryStaffDetailView, HotelProposalInternalView } from "@ampm/core";
import { Screen, useLayoutAt, type PageLink } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";

import { ProposalEditorHeader } from "./proposal-editor-header";
import { ProposalEditorSide } from "./proposal-editor-side";
import { ProposalLinesPart } from "./proposal-lines-part";
import { ProposalMainAction } from "./proposal-main-action";
import { ProposalTerms } from "./proposal-terms";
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
 * A proposal being written, on a page of its own (AProposalEdit): the lines, the total and how long it holds at the left;
 * at the right what the client pays with the send, what AMPM keeps and what to check. It is saved as a draft first;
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
      <PageColumns
        look="close"
        ratio={1.7}
        testID={`proposal-form-${proposal?.id ?? "new"}`}
        main={
          <>
            <ProposalLinesPart
              draft={editor.draft}
              callName={callName}
              isDisabled={editor.isSaving}
              canSave={editor.canSave}
            />
            <ProposalTerms draft={editor.draft} proposal={proposal} />
          </>
        }
        side={<ProposalEditorSide {...action} hasSend={isWide} />}
      />
      <UnsavedSheet {...page} />
    </Screen>
  );
}
