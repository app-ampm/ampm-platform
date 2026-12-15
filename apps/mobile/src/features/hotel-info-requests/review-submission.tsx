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
import { Card, Row, Stack, StatusChip, Text } from "@ampm/ui";

/** A section's lines as a definition list: the question muted, the answer in pearl. */
function SubmissionLines({ lines }: { readonly lines: readonly AnswerLine[] }) {
  return (
    <Stack gap={2}>
      {lines.map((line) => (
        <Stack key={line.label} gap={1}>
          <Text variant="label" tone="muted">
            {line.label}
          </Text>
          <Text variant="bodySmall">{line.value}</Text>
        </Stack>
      ))}
    </Stack>
  );
}

/** A section's answers: its own questions, then each row under its heading, or nothing answered. */
function SectionBody({ answers }: { readonly answers: SectionAnswerLines }) {
  if (answers.lines.length === 0 && answers.groups.length === 0)
    return (
      <Text variant="bodySmall" tone="muted">
        {ANSWERS_COPY.nothingYet}
      </Text>
    );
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
    <Card tone="flat" testID={`review-section-${sectionKey}`}>
      <Stack gap={3}>
        <Row gap={2} align="center" wrap>
          <Text variant="heading">{SECTION_TITLES[sectionKey].title}</Text>
          {section.noChanges ? <StatusChip label="No changes" tone="neutral" size="sm" /> : null}
        </Row>
        {section.noChanges ? (
          <Stack gap={2}>
            <Text variant="bodySmall" tone="body">
              {ANSWERS_COPY.noChanges}
            </Text>
            {answers.lines.length > 0 ? <SubmissionLines lines={answers.lines} /> : null}
          </Stack>
        ) : (
          <SectionBody answers={answers} />
        )}
      </Stack>
    </Card>
  );
}

export interface ReviewSubmissionProps {
  readonly answers: HotelFormRevisionAnswers;
}

/**
 * The hotel's submitted answers read back (plan §4.6, TW-100): the seven sections in the form's order, each
 * a flat-tint card with its title, a "No changes" chip where the hotel left it unchanged, and only what was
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
