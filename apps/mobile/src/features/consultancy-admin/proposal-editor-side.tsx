import { sendChecks } from "./proposal-draft";
import type { ProposalMainActionProps } from "./proposal-main-action";
import { ProposalMarginPanel } from "./proposal-margin-panel";
import { ProposalPriceCard } from "./proposal-price-card";
import { ProposalSendChecks } from "./proposal-send-checks";

export interface ProposalEditorSideProps extends ProposalMainActionProps {
  /** At a desk the send is beside the figures; on a phone it is at the foot of the page. */
  readonly hasSend: boolean;
}

/** Beside the figures (AProposalEdit): what the client pays and the send, what AMPM keeps, and what is worth checking. */
export function ProposalEditorSide(props: ProposalEditorSideProps) {
  const { editor, proposal } = props;
  const hasDocument = proposal !== null && proposal.documentId !== null;
  return (
    <>
      <ProposalPriceCard {...props} />
      {editor.withInternalTotal ? <ProposalMarginPanel draft={editor.draft} /> : null}
      <ProposalSendChecks checks={sendChecks(editor.written, hasDocument)} />
    </>
  );
}
