import { Button } from "@ampm/ui";

import type { ProposalEditorProps } from "./proposal-editor";
import { SendProposalButton } from "./send-proposal-button";
import type { ProposalEditorState } from "./use-proposal-editor";

export type ProposalMainActionProps = Pick<
  ProposalEditorProps,
  "enquiry" | "proposal" | "callName" | "onLeave"
> & { readonly editor: ProposalEditorState; readonly className?: string | undefined };

/** The one gold button: save what is written, then send it once there is nothing left to save. */
export function ProposalMainAction({
  enquiry,
  proposal,
  callName,
  onLeave,
  editor,
  className,
}: ProposalMainActionProps) {
  if (proposal && !editor.isChanged)
    return (
      <SendProposalButton
        proposal={proposal}
        enquiryId={enquiry.id}
        projectId={enquiry.projectId}
        callName={callName}
        onSent={onLeave}
        className={className}
      />
    );
  return (
    <Button
      size="lg"
      loading={editor.isSaving}
      disabled={!editor.canSave}
      onPress={editor.save}
      className={className}
    >
      {proposal ? "Save changes" : "Save the draft"}
    </Button>
  );
}
