import { useApprovalEvidenceLink } from "@ampm/api-client";
import type { StaffApproval } from "@ampm/core";
import { Avatar, ListItem, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { EvidenceButton } from "./evidence-button";
import { answerLine } from "./tracker.format";

type StaffAnswer = StaffApproval["answers"][number];

function AnswerRow({
  approvalId,
  answer,
}: {
  readonly approvalId: string;
  readonly answer: StaffAnswer;
}) {
  const { approver, comment, evidenceDocumentId } = answer;
  const link = useApprovalEvidenceLink(approvalId);
  const hasMore = comment !== null || evidenceDocumentId !== null;
  return (
    <ListItem
      tone="plain"
      leading={<Avatar name={approver.name} tone="line" />}
      title={approver.name}
      subtitle={answerLine(answer, new Date())}
      footer={
        hasMore ? (
          <Stack gap={2.5} className="min-w-0 shrink">
            {comment ? <Text>{`“${comment}”`}</Text> : null}
            {evidenceDocumentId ? (
              <EvidenceButton link={link} documentId={evidenceDocumentId} name={approver.name} />
            ) : null}
          </Stack>
        ) : undefined
      }
      testID={`answer-${approver.id}`}
    />
  );
}

/** What each of the family has said, with what shows it, then those who have not answered while it waits. */
export function ApprovalAnswers({ approval }: { readonly approval: StaffApproval }) {
  const { id, answers, approvers, status } = approval;
  const left = status === "submitted" ? approvers.filter(({ hasAnswered }) => !hasAnswered) : [];
  if (answers.length === 0 && left.length === 0) {
    return <Text tone="muted">Nobody answered this version.</Text>;
  }
  return (
    <RowList>
      {answers.map((answer) => (
        <AnswerRow key={answer.id} approvalId={id} answer={answer} />
      ))}
      {left.map((person) => (
        <ListItem
          key={person.id}
          tone="plain"
          leading={<Avatar name={person.name} tone="line" />}
          title={person.name}
          subtitle="Hasn’t answered yet"
          testID={`answer-${person.id}`}
        />
      ))}
    </RowList>
  );
}
