import {
  ANSWERS_COPY,
  answerLinesOf,
  HOTEL_FORM_SECTION_KEYS,
  SECTION_TITLES,
  type AnswerLine,
  type HotelFormRevisionAnswers,
  type HotelFormSectionKey,
  type SectionAnswerLines,
} from "@ampm/core";
import { Stack, StatusChip, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

/** A section's lines: the question quiet over the answer, since a question can run long. */
function SubmissionLines({ lines }: { readonly lines: readonly AnswerLine[] }) {
  return (
    <FactRows isStacked items={lines.map(({ label, value }) => ({ key: label, label, value }))} />
  );
}

/** A section's answers: its own questions, then each row under its heading, or nothing answered. */
function SectionBody({ answers }: { readonly answers: SectionAnswerLines }) {
  if (answers.lines.length === 0 && answers.groups.length === 0)
    return <Text tone="muted">{ANSWERS_COPY.nothingYet}</Text>;
  return (
    <Stack gap={4}>
      {answers.lines.length > 0 ? <SubmissionLines lines={answers.lines} /> : null}
      {answers.groups.map((group) => (
        <Stack key={group.key} gap={2}>
          <Text variant="subheading">{group.heading}</Text>
          <SubmissionLines lines={group.lines} />
        </Stack>
      ))}
    </Stack>
  );
}

function SubmissionSection({
  sectionKey,
  section,
}: {
  readonly sectionKey: HotelFormSectionKey;
  readonly section: HotelFormRevisionAnswers[HotelFormSectionKey];
}) {
  const answers = answerLinesOf(sectionKey, section.answers);
  return (
    <Panel
      title={SECTION_TITLES[sectionKey].title}
      trailing={section.noChanges ? <StatusChip label="No changes" tone="neutral" /> : undefined}
      testID={`review-section-${sectionKey}`}
    >
      {section.noChanges ? (
        <Stack gap={2}>
          <Text tone="muted">{ANSWERS_COPY.noChanges}</Text>
          {answers.lines.length > 0 ? <SubmissionLines lines={answers.lines} /> : null}
        </Stack>
      ) : (
        <SectionBody answers={answers} />
      )}
    </Panel>
  );
}

export interface ReviewSubmissionProps {
  readonly answers: HotelFormRevisionAnswers;
}

/**
 * The hotel's submitted answers read back (plan §4.6, TW-100): the seven sections in the form's order, each
 * a paper card with its title, a "No changes" chip where the hotel left it unchanged, and only what was
 * answered — a contact, room or venue under its own heading — in the words the form asks them (answerLinesOf,
 * shared with the public form). Read-only: the merge (four columns, Apply) is Slice 10.
 *
 *   <ReviewSubmission answers={submission.answers} />
 */
export function ReviewSubmission({ answers }: ReviewSubmissionProps) {
  return (
    <Stack gap={3} testID="review-submission">
      {HOTEL_FORM_SECTION_KEYS.map((key) => (
        <SubmissionSection key={key} sectionKey={key} section={answers[key]} />
      ))}
    </Stack>
  );
}
