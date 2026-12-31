import {
  ANSWERS_COPY,
  answerLinesOf,
  formatDay,
  HOTEL_FORM_SECTION_KEYS,
  SECTION_TITLES,
  type HotelFormRevisionAnswers,
  type HotelFormSectionKey,
  type SectionAnswerLines,
} from "@ampm/core";
import { Section, Stack, Text } from "@ampm/ui";

import { AnswerRows } from "./answer-rows";
import { SubSection } from "./sub-section";

/** A section's answers: its own questions, then each contact, room or venue under its heading, or nothing answered. */
function SectionBody({ answers }: { readonly answers: SectionAnswerLines }) {
  if (answers.lines.length === 0 && answers.groups.length === 0)
    return (
      <Text tone="muted" className="text-md">
        {ANSWERS_COPY.nothingYet}
      </Text>
    );
  return (
    <Stack gap={5}>
      {answers.lines.length > 0 ? <AnswerRows lines={answers.lines} /> : null}
      {answers.groups.map((group) => (
        <Stack key={group.key} gap={2.5}>
          <Text variant="subheading" aria-level={4}>
            {group.heading}
          </Text>
          <AnswerRows lines={group.lines} />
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
    <SubSection
      title={SECTION_TITLES[sectionKey].title}
      note={section.noChanges ? "No changes" : undefined}
      testID={`review-section-${sectionKey}`}
    >
      {section.noChanges ? (
        <Stack gap={2.5}>
          <Text className="text-md">{ANSWERS_COPY.noChanges}</Text>
          {answers.lines.length > 0 ? <AnswerRows lines={answers.lines} /> : null}
        </Stack>
      ) : (
        <SectionBody answers={answers} />
      )}
    </SubSection>
  );
}

export interface ReviewSubmissionProps {
  readonly answers: HotelFormRevisionAnswers;
  /** When the hotel sent these answers. */
  readonly submittedAt: string;
}

/**
 * The hotel's submitted answers read back (plan §4.6, TW-100): the seven sections in the form's order, each
 * with "No changes" where the hotel left it unchanged, and only what was answered (a contact, room or venue
 * under its own heading) in the words the form asks them (answerLinesOf, shared with the public form).
 * Read-only: what to take of them is the merge review's.
 *
 *   <ReviewSubmission answers={submission.answers} submittedAt={submission.submittedAt} />
 */
export function ReviewSubmission({ answers, submittedAt }: ReviewSubmissionProps) {
  return (
    <Section
      title="What they sent"
      lead={`Sent back on ${formatDay(submittedAt)}.`}
      testID="review-submission"
    >
      <Stack gap={8} className="pt-1.5">
        {HOTEL_FORM_SECTION_KEYS.map((key) => (
          <SubmissionSection key={key} sectionKey={key} section={answers[key]} />
        ))}
      </Stack>
    </Section>
  );
}
