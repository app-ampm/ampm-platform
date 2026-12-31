import type { HotelMergeItem, HotelMergePreview } from "@ampm/core";
import { Button, QueryErrorState, Section, Skeleton, Stack, Text, Toggle } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { MergeItemRow, type MergeItemRowActions } from "./merge-item-row";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import {
  bulkTakeItems,
  changedItems,
  mergeItemGroups,
  withBulkTake,
  withDecision,
  withPrimary,
} from "./merge-review.model";
import { decisionChoice, withRowChoice } from "./merge-rows.model";
import { SubSection } from "./sub-section";
import type { MergeDraftSaver } from "./use-merge-draft";
import type { MergeReviewState } from "./use-merge-review";

const COPY = MERGE_REVIEW_COPY;

interface ItemsProps {
  readonly preview: HotelMergePreview;
  readonly saving: boolean;
  readonly actions: MergeItemRowActions;
  /** "Changed only": leave out the values that already match the catalogue. */
  readonly changedOnly: boolean;
}

/** The items in their groups, on the page, rows one under another. */
function MergeGroups({ preview, saving, actions, changedOnly }: ItemsProps) {
  const { rows } = preview;
  const shown = changedOnly ? changedItems(preview.items) : preview.items;
  const groups = mergeItemGroups(shown);
  if (groups.length === 0) {
    return (
      <Text className="text-md" testID="merge-no-items">
        {preview.items.length > 0 ? COPY.allSame : COPY.noItems}
      </Text>
    );
  }
  return (
    <Stack gap={8}>
      {groups.map((group) => (
        <SubSection key={group.key} title={group.heading} testID={`merge-group-${group.key}`}>
          <RowList>
            {group.items.map((item) => (
              <MergeItemRow
                key={item.key}
                item={item}
                rows={rows}
                thumbnail={preview.thumbnails[item.key]}
                disabled={saving}
                {...actions}
              />
            ))}
          </RowList>
        </SubSection>
      ))}
    </Stack>
  );
}

/** "Changed only" (Slice 14), with how many values it hides; absent when none match the catalogue. */
function ChangedOnlyToggle({
  items,
  value,
  onChange,
}: {
  readonly items: readonly HotelMergeItem[];
  readonly value: boolean;
  readonly onChange: (value: boolean) => void;
}) {
  const hidden = items.length - changedItems(items).length;
  if (hidden === 0) return null;
  return (
    <Toggle
      label={COPY.changedOnly}
      description={COPY.changedOnlyHelp(hidden)}
      value={value}
      onValueChange={onChange}
      testID="merge-changed-only"
    />
  );
}

/** The bulk "Use the hotel's", for the simple fields only; hidden when there are none. */
function BulkTake({ preview, saver }: { preview: HotelMergePreview; saver: MergeDraftSaver }) {
  const count = bulkTakeItems(preview.items).length;
  if (count === 0) return null;
  return (
    <Stack gap={1.5}>
      <Button
        variant="secondary"
        size="sm"
        disabled={saver.saving}
        onPress={() => saver.save(withBulkTake(preview.draft, preview.items))}
        testID="merge-bulk-take"
      >
        {COPY.bulk(count)}
      </Button>
      <Text tone="muted" className="text-sm">
        {COPY.bulkHelp}
      </Text>
    </Stack>
  );
}

/** Each row's actions: every choice saves the draft at once, writing a value or recording a call opens its sheet. */
function rowActionsOf(preview: HotelMergePreview, review: MergeReviewState): MergeItemRowActions {
  const { saver, openSheet } = review;
  const write = (item: HotelMergeItem): void => openSheet({ kind: "edit", item });
  return {
    onDecide: (item, decision) => {
      const choice = decisionChoice(item, decision, preview.rows);
      saver.save(withDecision(preview.draft, item, decision, choice));
    },
    onEdit: write,
    onPrimary: (item, isPrimary) => saver.save(withPrimary(preview.draft, item, isPrimary)),
    onConfirm: (item) => openSheet({ kind: "call", item }),
    onChoose: (item, choice) => saver.save(withRowChoice(preview.draft, item, choice)),
    onWriteText: write,
  };
}

interface LoadedProps {
  readonly preview: HotelMergePreview;
  readonly review: MergeReviewState;
}

/** The loaded review: what narrows it, the bulk take and the groups. */
function LoadedReview({ preview, review }: LoadedProps) {
  const { saver, isChangedOnly, setChangedOnly } = review;
  return (
    <Stack gap={8}>
      <Stack gap={4.5}>
        <ChangedOnlyToggle items={preview.items} value={isChangedOnly} onChange={setChangedOnly} />
        <BulkTake preview={preview} saver={saver} />
      </Stack>
      <MergeGroups
        preview={preview}
        saving={saver.saving}
        actions={rowActionsOf(preview, review)}
        changedOnly={isChangedOnly}
      />
    </Stack>
  );
}

export interface MergeReviewProps {
  readonly review: MergeReviewState;
}

/**
 * The merge review on TW-100 (D-198; plan §4.6), for a request in review: every value the catalogue can
 * take, in four parts, decided one by one (each decision saved at once), "Changed only" (on at first:
 * a value that already matches the catalogue needs no decision), the bulk take for the simple fields, the
 * contact calls, and the rooms, venues and photos with their choices (D-200). What they come to is saved
 * from the card beside them (`MergeApply`); its sheets are `MergeReviewSheets`, outside the page's columns.
 *
 *   {request.status === "in_review" ? <MergeReview review={review} /> : null}
 */
export function MergeReview({ review }: MergeReviewProps) {
  const { preview, reload } = review;
  return (
    <Section title={COPY.title} lead={COPY.intro} testID="merge-review">
      {preview.isPending ? (
        <Skeleton className="h-64 w-full rounded-md" testID="merge-loading" />
      ) : null}
      {preview.isError ? <QueryErrorState error={preview.error} onRetry={reload} /> : null}
      {preview.data ? <LoadedReview preview={preview.data} review={review} /> : null}
    </Section>
  );
}
