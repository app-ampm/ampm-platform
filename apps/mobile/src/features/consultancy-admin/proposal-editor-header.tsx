import { formatMoment } from "@ampm/core";
import { Button, ScreenHeader, useLayoutAt } from "@ampm/ui";

import { stayLine } from "./enquiry-signal";
import type { ProposalEditorProps } from "./proposal-editor";
import { ProposalMainAction, type ProposalMainActionProps } from "./proposal-main-action";

export interface ProposalEditorHeaderProps
  extends ProposalMainActionProps, Pick<ProposalEditorProps, "onPreview"> {
  readonly onBack: () => void;
}

/** "The Lake Pavilion, 31 Mar – 2 Apr 2027, 180 guests. Draft saved 7 Dec 2026, 09:41." */
function subtitleOf({ enquiry, proposal }: ProposalMainActionProps): string {
  const where = [enquiry.hotelName, stayLine(enquiry)].filter(Boolean).join(", ");
  const saved = proposal ? `Draft saved ${formatMoment(proposal.updatedAt)}` : "Not saved yet";
  return `${where}. ${saved}.`;
}

/** Who the proposal is for and the stay it is about, with the client's own view and, at a desk, the save. */
export function ProposalEditorHeader({ onBack, onPreview, ...action }: ProposalEditorHeaderProps) {
  const isWide = useLayoutAt("md");
  const { callName } = action;
  return (
    <ScreenHeader
      title={`Proposal for ${callName}`}
      subtitle={subtitleOf(action)}
      onBack={onBack}
      backLabel="Back to the enquiry"
      actions={
        <>
          <Button variant="secondary" size={isWide ? "lg" : "sm"} icon="eye" onPress={onPreview}>
            {`See what ${callName} sees`}
          </Button>
          {isWide ? <ProposalMainAction {...action} /> : null}
        </>
      }
      testID="proposal-header"
    />
  );
}
