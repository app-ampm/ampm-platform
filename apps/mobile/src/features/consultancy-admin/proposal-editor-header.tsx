import { capitalised, formatDayRange, formatMoment } from "@ampm/core";
import { Button, ScreenHeader, useLayoutAt } from "@ampm/ui";

import { enquiryClientTitle, proposalTitle } from "./consultancy-admin.format";
import type { ProposalEditorProps } from "./proposal-editor";
import type { ProposalMainActionProps } from "./proposal-main-action";

export interface ProposalEditorHeaderProps
  extends ProposalMainActionProps, Pick<ProposalEditorProps, "preview"> {
  readonly onBack: () => void;
}

/** "Menon family, The Lake Pavilion, 31 March to 2 April 2027. Draft saved 7 December 2026, 09:41." */
function subtitleOf({ enquiry, proposal }: ProposalMainActionProps): string {
  const stay = formatDayRange(enquiry.dateFrom, enquiry.dateTo);
  const where = [enquiryClientTitle(enquiry), enquiry.hotelName, stay].filter(Boolean).join(", ");
  const saved = proposal ? `Draft saved ${formatMoment(proposal.updatedAt)}` : "Not saved yet";
  return `${where}. ${saved}.`;
}

/** Which version it is and who for, with the client's own view of the request and, at a desk, the save. */
export function ProposalEditorHeader({ onBack, preview, ...action }: ProposalEditorHeaderProps) {
  const isWide = useLayoutAt("md");
  const { callName, proposal, editor } = action;
  return (
    <ScreenHeader
      title={proposal ? proposalTitle(proposal) : "A new proposal"}
      subtitle={subtitleOf(action)}
      onBack={onBack}
      backLabel={capitalised(`${callName}’s request`)}
      actions={
        <>
          <Button variant="secondary" {...preview}>
            {`See it as ${callName}`}
          </Button>
          {isWide ? (
            <Button
              variant="secondary"
              loading={editor.isSaving}
              disabled={!editor.canSave || !editor.isChanged}
              onPress={editor.save}
              accessibilityLabel={proposal ? "Save changes" : "Save the draft"}
            >
              Save
            </Button>
          ) : null}
        </>
      }
      testID="proposal-header"
    />
  );
}
