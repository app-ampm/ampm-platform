import { useIsOnline } from "@ampm/api-client";
import type { ClientApproval } from "@ampm/core";
import { Button, Callout, Columns, Row, Skeleton, Stack, Text, type PageLink } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { othersTurn, decideNote } from "./approvals.format";
import { AskForChanges, type AskForChangesProps } from "./ask-for-changes";
import { SayNo, type SayNoProps } from "./say-no";

/** The gold button: a page that asks once more before a yes, or the yes itself. */
type YesButton = { readonly label: string } & (
  PageLink | { readonly onPress: () => void; readonly loading?: boolean }
);

export interface ApprovePanelProps {
  readonly recordId: string;
  /**
   * What the family was asked about this record, where it is part of a wedding; null for one that is the
   * client's alone to answer, undefined until that is known.
   */
  readonly approval: ClientApproval | null | undefined;
  /** Whoever is reading, to tell "you" from the others. */
  readonly readerId: string;
  readonly yes: YesButton;
  readonly changes: Pick<
    AskForChangesProps,
    "description" | "placeholder" | "choices" | "next" | "isSending" | "onSend"
  >;
  readonly no: Omit<SayNoProps, "recordId" | "testID">;
  /** Off where the page says elsewhere by when to answer and who else can, as over a phone's buttons at its foot. */
  readonly hasNote?: boolean | undefined;
  /** Begins the test ids: `proposal` for `proposal-accept`, `proposal-changes` and `proposal-decline`. */
  readonly testID: string;
}

/** Changes and no, side by side even on a phone: each as wide as its words ask, and what is left shared. */
function OtherAnswers({ recordId, changes, no, testID }: ApprovePanelProps) {
  const { isWide } = useWindowClass();
  const ask = <AskForChanges {...changes} recordId={recordId} testID={testID} />;
  const decline = <SayNo {...no} recordId={recordId} testID={testID} />;
  if (!isWide)
    return (
      <Row gap={2.5}>
        {ask}
        {decline}
      </Row>
    );
  return (
    <Columns ratios={[1, 1]} at="md" gap={2.5}>
      <Row gap={0}>{ask}</Row>
      <Row gap={0}>{decline}</Row>
    </Columns>
  );
}

/**
 * The answer to one version of something AMPM shared (AProposal): yes, the page's one filled
 * action; what should change; or no. On a wedding it says who else can answer and what a yes does, and for
 * someone whose answer isn't wanted, whose is. Without a signal there is no yes, so nothing is approved by accident
 * (D-417). It takes its colours from the card or the ground it stands on.
 *
 *   <ApprovePanel recordId={proposal.id} approval={approval} readerId={me} yes={{ label: "Accept", … }} … />
 */
export function ApprovePanel(props: ApprovePanelProps) {
  const { approval, readerId, yes, hasNote = true, testID } = props;
  const isOnline = useIsOnline();
  if (approval === undefined)
    return <Skeleton className="h-28 w-full" testID={`${testID}-asking`} />;
  const turn = approval ? othersTurn(approval, readerId) : null;
  if (turn) {
    return (
      <Callout kind="awaiting-confirmation" title={turn.title} testID={`${testID}-others-turn`}>
        {turn.message}
      </Callout>
    );
  }
  const { label, ...press } = yes;
  return (
    <Stack gap={2.5}>
      <Button size="lg" fullWidth disabled={!isOnline} {...press} testID={`${testID}-accept`}>
        {isOnline ? label : "Your answer needs a signal"}
      </Button>
      <OtherAnswers {...props} />
      {approval && hasNote ? (
        <Text tone="muted" className="text-sm" testID={`${testID}-decide-note`}>
          {decideNote(approval, readerId, new Date())}
        </Text>
      ) : null}
    </Stack>
  );
}
