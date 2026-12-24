import { View } from "react-native";

import { useApprovalEvidenceLink } from "@ampm/api-client";
import type { StaffApproval } from "@ampm/core";
import { Avatar, ListItem, Stack, Text } from "@ampm/ui";

import { EvidenceButton } from "./evidence-button";
import { answerLine } from "./tracker.format";

type StaffAnswer = StaffApproval["answers"][number];

function AnswerRow({
  approvalId,
  answer,
  isFirst,
}: {
  readonly approvalId: string;
  readonly answer: StaffAnswer;
  readonly isFirst: boolean;
}) {
  const { approver, comment, evidenceDocumentId } = answer;
  const link = useApprovalEvidenceLink(approvalId);
  const hasMore = comment !== null || evidenceDocumentId !== null;
  return (
    <ListItem
      tone="plain"
      leading={<Avatar name={approver.name} tone="highlight" />}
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
      className={isFirst ? "border-t-0" : undefined}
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
    <View accessibilityRole="list">
      {answers.map((answer, index) => (
        <AnswerRow key={answer.id} approvalId={id} answer={answer} isFirst={index === 0} />
      ))}
      {left.map((person, index) => (
        <ListItem
          key={person.id}
          tone="plain"
          leading={<Avatar name={person.name} />}
          title={person.name}
          subtitle="Hasn’t answered yet"
          className={index === 0 && answers.length === 0 ? "border-t-0" : undefined}
          testID={`answer-${person.id}`}
        />
      ))}
    </View>
  );
}
