import {
  HOTEL_MERGE_VERIFY_GROUPS,
  HOTEL_MERGE_VERIFY_LABELS,
  type HotelMergePreview,
} from "@ampm/core";
import { Button, Checkbox, Icon, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { blockerTexts } from "./merge-blockers.format";
import { DraftText } from "./merge-draft-text";
import { NewHotelFields, type NewHotelFieldsProps } from "./merge-new-hotel";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { withOverride, withVerify } from "./merge-review.model";
import { warningTexts } from "./merge-warnings.format";

const COPY = MERGE_REVIEW_COPY;

export interface MergeApplyProps extends NewHotelFieldsProps {
  /** Asks before what was chosen is saved (`MergeApplyConfirm`). */
  readonly onApply: () => void;
}

interface NotesProps {
  readonly title: string;
  readonly icon: "alert-circle" | "info";
  readonly lines: readonly string[];
  readonly testID: string;
}

function Notes({ title, icon, lines, testID }: NotesProps) {
  if (lines.length === 0) return null;
  return (
    <Stack gap={1.5} testID={testID}>
      <Text variant="subheading" aria-level={3}>
        {title}
      </Text>
      {lines.map((line) => (
        <Row key={line} gap={2.5} align="start">
          <Icon name={icon} size="sm" tone="accent" className="mt-0.5" />
          <Text className="min-w-0 flex-1 text-md">{line}</Text>
        </Row>
      ))}
    </Stack>
  );
}

/** What still blocks Apply, then what deserves a second look, each named after its line. */
function MergeNotes({ preview }: { readonly preview: HotelMergePreview }) {
  return (
    <>
      <Notes
        title={COPY.blockersTitle}
        icon="alert-circle"
        lines={blockerTexts(preview)}
        testID="merge-blockers"
      />
      <Notes
        title={COPY.warningsTitle}
        icon="info"
        lines={[...new Set(warningTexts(preview))]}
        testID="merge-warnings"
      />
    </>
  );
}

/** The field groups the merge records as verified by the form, dated to the submission. */
function VerifyGroups({ preview, saving, onDraft }: MergeApplyProps) {
  return (
    <Stack gap={2} testID="merge-verify">
      <Stack gap={0}>
        <Text variant="subheading" aria-level={3}>
          {COPY.verifyTitle}
        </Text>
        <Text tone="muted" className="text-sm">
          {COPY.verifyHelp}
        </Text>
      </Stack>
      {HOTEL_MERGE_VERIFY_GROUPS.map((group) => (
        <Checkbox
          key={group}
          label={HOTEL_MERGE_VERIFY_LABELS[group]}
          checked={preview.draft.verify.includes(group)}
          onCheckedChange={(checked) => onDraft(withVerify(preview.draft, group, checked))}
          disabled={saving}
        />
      ))}
    </Stack>
  );
}

/**
 * The end of the merge review (plan §4.6), on the page's ivory card: what blocks Apply and what to check, the groups
 * to record as verified, the override reason when the hotel said No to 7.5 and the hotel is live, a new hotel's
 * destination and web address, and Apply, which asks first. Apply stays disabled until nothing blocks it.
 *
 *   <MergeApply preview={preview} typing={review.typing} onApply={ask} … />
 */
export function MergeApply(props: MergeApplyProps) {
  const { preview, saving, onDraft, typing, onType, onApply } = props;
  const needsReason = preview.photoPermission !== "yes" && preview.hotelStatus === "active";
  return (
    <Panel title={COPY.finishTitle} tone="ivory" className="gap-5" testID="merge-apply-panel">
      <MergeNotes preview={preview} />
      <VerifyGroups {...props} />
      {needsReason ? (
        <DraftText
          label={COPY.overrideLabel}
          helpText={COPY.overrideHelp}
          stored={preview.draft.overrideReason ?? ""}
          typed={typing.reason}
          onType={(reason) => onType({ reason })}
          disabled={saving}
          onSave={(reason) =>
            onDraft(withOverride(preview.draft, reason), () => onType({ reason: undefined }))
          }
          multiline
          testID="merge-override"
        />
      ) : null}
      {preview.hotelId === null ? <NewHotelFields {...props} /> : null}
      <Button
        size="lg"
        fullWidth
        disabled={!preview.canMerge || saving}
        onPress={onApply}
        testID="merge-apply"
      >
        {COPY.apply}
      </Button>
    </Panel>
  );
}
