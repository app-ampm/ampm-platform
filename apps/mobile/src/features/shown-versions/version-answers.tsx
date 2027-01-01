import type { ClientApproval } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import type { AnswerLook } from "@/features/approvals/answer-look";
import { alsoSeenBy, neededAfterYours } from "@/features/approvals/approvals.format";
import { ApprovePanel } from "@/features/approvals/approve-panel";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useKeptFlag } from "@/lib/kept-state";

import { sureOfVersion } from "./shown-version.format";
import { useVersionAnswer } from "./use-version-answer";

/** How the answers stand, and whether they say by when and who else can: the page may say so itself. */
export interface AnswersLook {
  readonly look?: AnswerLook | undefined;
  readonly hasNote?: boolean | undefined;
}

export interface VersionAnswersProps extends AnswersLook {
  readonly version: { readonly id: string; readonly versionNumber: number };
  /** What they are asked about it. */
  readonly approval: ClientApproval;
  /** The gold button's words, and what a yes that settles it does: "That settles the design." */
  readonly yes: { readonly label: string; readonly settles: string };
  /** What AMPM does with what they ask for, and an example of it. */
  readonly changes: { readonly next: string; readonly placeholder: string };
  readonly no: { readonly title: string; readonly whyPlaceholder: string };
  /** Begins the test ids: `design` for `design-accept` and `design-yes`. */
  readonly testID: string;
}

interface SureSheetProps extends Pick<
  VersionAnswersProps,
  "version" | "approval" | "yes" | "testID"
> {
  readonly isOpen: boolean;
  readonly isSending: boolean;
  readonly onYes: () => void;
  readonly onClose: () => void;
}

/** A yes locks the version and can't be taken back here, so it is asked once more (D-250). */
function SureSheet({ version, approval, yes, testID, ...sheet }: SureSheetProps) {
  const needed = neededAfterYours(approval, useReaderId());
  return (
    <ConfirmSheet
      open={sheet.isOpen}
      onClose={sheet.onClose}
      {...sureOfVersion(version, yes.settles, needed)}
      confirmLabel="Yes, approve it"
      cancelLabel="Not yet"
      loading={sheet.isSending}
      onConfirm={sheet.onYes}
      testID={`${testID}-yes`}
    />
  );
}

/**
 * The family's answer to the version of a design or an invitation that waits for them (App-Approve, App-Changes,
 * AC-09.1): yes, on the second press; what should change; or no.
 *
 *   <VersionAnswers version={version} approval={approval} yes={{ … }} changes={{ … }} no={{ … }} testID="design" />
 */
export function VersionAnswers(props: VersionAnswersProps) {
  const { version, approval, yes, changes, no, look, hasNote, testID } = props;
  const readerId = useReaderId();
  const { pending, send } = useVersionAnswer(approval);
  const [isSure, setIsSure] = useKeptFlag(`approve-${approval.id}`);
  const close = (): void => setIsSure(false);
  return (
    <>
      <ApprovePanel
        recordId={version.id}
        approval={approval}
        readerId={readerId}
        yes={{ label: yes.label, short: "Approve", onPress: () => setIsSure(true) }}
        changes={{
          description: `${changes.next} ${alsoSeenBy(approval, readerId)}`.trim(),
          placeholder: changes.placeholder,
          isSending: pending === "revision_requested",
          onSend: (comment, onDone) => send("revision_requested", comment, onDone),
        }}
        no={{
          ...no,
          isSending: pending === "rejected",
          onSend: (onDone, why) => send("rejected", why, onDone),
        }}
        look={look}
        hasNote={hasNote}
        testID={testID}
      />
      <SureSheet
        {...{ version, approval, yes, testID }}
        isOpen={isSure}
        isSending={pending === "approved"}
        onYes={() => send("approved", undefined, close)}
        onClose={close}
      />
    </>
  );
}
