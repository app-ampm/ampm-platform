import { useIsOnline } from "@ampm/api-client";
import type { ClientApproval } from "@ampm/core";
import { Button, Callout, Columns, Row, Skeleton, Stack, Text, type PageLink } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import type { AnswerLook } from "./answer-look";
import { othersTurn, decideNote } from "./approvals.format";
import { AskForChanges, type AskForChangesProps } from "./ask-for-changes";
import { SayNo, type SayNoProps } from "./say-no";

/** The gold button: a page that asks once more before a yes, or the yes itself. */
type YesButton = {
  readonly label: string;
  /** In a line at a phone's foot: "Approve" for "Approve version 3". */
  readonly short?: string | undefined;
} & (PageLink | { readonly onPress: () => void; readonly loading?: boolean });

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
  readonly look?: AnswerLook | undefined;
  /** Begins the test ids: `proposal` for `proposal-accept`, `proposal-changes` and `proposal-decline`. */
  readonly testID: string;
}

/** Changes and no: beside each other, even on a phone each as wide as its words ask, or as the panel's look has them. */
function OtherAnswers({ recordId, changes, no, look = "row", testID }: ApprovePanelProps) {
  const { isWide } = useWindowClass();
  const ask = <AskForChanges {...changes} recordId={recordId} look={look} testID={testID} />;
  const decline = <SayNo {...no} recordId={recordId} look={look} testID={testID} />;
  if (look !== "row")
    return (
      <>
        {ask}
        {decline}
      </>
    );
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

const NO_SIGNAL = "Your answer needs a signal";

/** Without a signal it says so in place of the yes; in a line at a phone's foot there is only room for that over it. */
function Yes({ yes, look, testID }: Pick<ApprovePanelProps, "yes" | "look" | "testID">) {
  const isOnline = useIsOnline();
  const { label, short = label, ...press } = yes;
  const isInLine = look === "foot";
  const words = isInLine ? short : label;
  return (
    <Button
      size="lg"
      {...(isInLine ? { className: "flex-auto px-3.5" } : { fullWidth: true })}
      disabled={!isOnline}
      {...press}
      accessibilityLabel={isOnline ? label : NO_SIGNAL}
      testID={`${testID}-accept`}
    >
      {isOnline || isInLine ? words : NO_SIGNAL}
    </Button>
  );
}

/** By when to answer, whose yes counts and what it does. */
function DecideNote({ approval, readerId, look = "row", testID }: ApprovePanelProps) {
  const isOnline = useIsOnline();
  if (!approval) return null;
  const note = decideNote(approval, readerId, new Date());
  return (
    <Text
      {...(look === "row" ? { tone: "muted" } : {})}
      className={look === "stack" ? "pb-1.5 text-md" : "text-sm"}
      testID={`${testID}-decide-note`}
    >
      {look === "foot" && !isOnline ? `${NO_SIGNAL}.` : note}
    </Text>
  );
}

/**
 * The answer to one version of something AMPM shared (AProposal): yes, the page's one filled
 * action; what should change; or no. On a wedding it says who else can answer and what a yes does, and for
 * someone whose answer isn't wanted, whose is. Without a signal there is no yes, so nothing is approved by accident
 * (D-417). It takes its colours from the card or the ground it stands on, and stands as its `look` says.
 *
 *   <ApprovePanel recordId={proposal.id} approval={approval} readerId={me} yes={{ label: "Accept", … }} … />
 */
export function ApprovePanel(props: ApprovePanelProps) {
  const { approval, readerId, hasNote = true, look = "row", testID } = props;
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
  const note = hasNote ? <DecideNote {...props} /> : null;
  if (look === "foot")
    return (
      <Stack gap={3.5}>
        {note}
        {/* On a narrow phone, or with large text, the last goes under the others. */}
        <Row gap={2.5} wrap>
          <Yes {...props} />
          <OtherAnswers {...props} />
        </Row>
      </Stack>
    );
  const isNoteFirst = look === "stack";
  return (
    <Stack gap={2.5}>
      {isNoteFirst ? note : null}
      <Yes {...props} />
      <OtherAnswers {...props} />
      {isNoteFirst ? null : note}
    </Stack>
  );
}
