import { Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { sendChecks } from "./proposal-draft";
import type { ProposalEditorProps } from "./proposal-editor";
import { ProposalMarginPanel } from "./proposal-margin-panel";
import { ProposalSendChecks } from "./proposal-send-checks";
import type { ProposalEditorState } from "./use-proposal-editor";

export interface ProposalEditorSideProps extends Pick<
  ProposalEditorProps,
  "proposal" | "callName"
> {
  readonly editor: ProposalEditorState;
}

/** Beside the figures: what AMPM keeps, what is worth checking, and what sending does. */
export function ProposalEditorSide({ editor, proposal, callName }: ProposalEditorSideProps) {
  const version = proposal?.versionNumber ?? 1;
  const hasDocument = proposal !== null && proposal.documentId !== null;
  return (
    <Stack gap={4.5}>
      {editor.withInternalTotal ? <ProposalMarginPanel draft={editor.draft} /> : null}
      <ProposalSendChecks checks={sendChecks(editor.written, hasDocument)} />
      <Panel title="Good to know" tone="night">
        <Text>
          {`Once it’s sent, version ${version} can’t change. If you revise it, ${callName} gets version ${version + 1} and sees what moved.`}
        </Text>
      </Panel>
    </Stack>
  );
}
