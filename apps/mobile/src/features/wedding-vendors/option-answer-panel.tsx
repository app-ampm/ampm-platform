import { useVendorEvidenceLink } from "@ampm/api-client";
import type { VendorOptionItem } from "@ampm/core";
import { Avatar, ListItem, Section, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { EvidenceButton } from "@/features/wedding-approvals/evidence-button";

import { optionAnswerLine } from "./vendor-options.format";

export interface OptionAnswerPanelProps {
  readonly projectId: string;
  readonly optionId: string;
  readonly answer: NonNullable<VendorOptionItem["answer"]>;
}

/** What the family last said of a vendor: who and when, in their words, and the message that shows it. */
export function OptionAnswerPanel({ projectId, optionId, answer }: OptionAnswerPanelProps) {
  const { decidedBy, comment, evidenceDocumentId } = answer;
  const link = useVendorEvidenceLink(projectId, optionId);
  const hasMore = comment !== null || evidenceDocumentId !== null;
  return (
    <Section title="What the family said" testID="option-answer-panel">
      <RowList>
        <ListItem
          tone="plain"
          leading={<Avatar name={decidedBy.name} />}
          title={decidedBy.name}
          subtitle={optionAnswerLine(answer, new Date())}
          footer={
            hasMore ? (
              <Stack gap={2.5} className="min-w-0 shrink">
                {comment ? <Text tone="primary" className="text-md">{`“${comment}”`}</Text> : null}
                {evidenceDocumentId ? (
                  <EvidenceButton
                    link={link}
                    documentId={evidenceDocumentId}
                    name={decidedBy.name}
                  />
                ) : null}
              </Stack>
            ) : undefined
          }
        />
      </RowList>
    </Section>
  );
}
