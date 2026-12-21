import { useState } from "react";

import { useHotelMergePreview } from "@ampm/api-client";
import type {
  HotelInfoRequestFullView,
  HotelMergeEditValue,
  HotelMergeItem,
  HotelMergePreview,
  HotelMergeSummary,
} from "@ampm/core";
import { Button, QueryErrorState, Skeleton, Stack, Text, Toggle } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { MergeApply } from "./merge-apply";
import { MergeConfirmSheet } from "./merge-confirm-sheet";
import { MergeEditSheet } from "./merge-edit-sheet";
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
import { useMergeDraft, type MergeDraftSaver } from "./use-merge-draft";

const COPY = MERGE_REVIEW_COPY;

interface ItemsProps {
  readonly preview: HotelMergePreview;
  readonly saving: boolean;
  readonly actions: MergeItemRowActions;
  /** "Changed only": leave out the values that already match the catalogue. */
  readonly changedOnly: boolean;
}

/** The items in their groups, one card each, rows one under another. */
function MergeGroups({ preview, saving, actions, changedOnly }: ItemsProps) {
  const { rows } = preview;
  const shown = changedOnly ? changedItems(preview.items) : preview.items;
  const groups = mergeItemGroups(shown);
  if (groups.length === 0) {
    return (
      <Text tone="muted" testID="merge-no-items">
        {preview.items.length > 0 ? COPY.allSame : COPY.noItems}
      </Text>
    );
  }
  return (
    <Stack gap={4}>
      {groups.map((group) => (
        <Panel key={group.key} title={group.heading} testID={`merge-group-${group.key}`}>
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
        </Panel>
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
    <Stack gap={1}>
      <Button
        variant="secondary"
        size="sm"
        icon="check"
        disabled={saver.saving}
        onPress={() => saver.save(withBulkTake(preview.draft, preview.items))}
        testID="merge-bulk-take"
      >
        {COPY.bulk(count)}
      </Button>
      <Text variant="caption" tone="muted">
        {COPY.bulkHelp}
      </Text>
    </Stack>
  );
}

interface LoadedProps {
  readonly request: HotelInfoRequestFullView;
  readonly preview: HotelMergePreview;
  readonly reload: () => void;
  readonly onMerged: (summary: HotelMergeSummary) => void;
}

/** Each row's actions, saving each new draft at once, and the edit and call sheets' items. */
function useReviewActions(preview: HotelMergePreview, saver: MergeDraftSaver) {
  const [editing, setEditing] = useState<HotelMergeItem | null>(null);
  const [confirming, setConfirming] = useState<HotelMergeItem | null>(null);
  const actions: MergeItemRowActions = {
    onDecide: (item, decision) => {
      const choice = decisionChoice(item, decision, preview.rows);
      saver.save(withDecision(preview.draft, item, decision, choice));
    },
    onEdit: setEditing,
    onPrimary: (item, isPrimary) => saver.save(withPrimary(preview.draft, item, isPrimary)),
    onConfirm: setConfirming,
    onChoose: (item, choice) => saver.save(withRowChoice(preview.draft, item, choice)),
    onWriteText: setEditing,
  };
  const saveEdit = (item: HotelMergeItem, value: HotelMergeEditValue): void => {
    const next = item.options.includes("edit")
      ? withDecision(preview.draft, item, "edit", { value })
      : withRowChoice(preview.draft, item, { value });
    saver.save(next, () => setEditing(null));
  };
  return { actions, saveEdit, editing, setEditing, confirming, setConfirming };
}

/** The loaded review: the bulk take, the groups, Apply, and the edit and call sheets. */
function LoadedReview({ request, preview, reload, onMerged }: LoadedProps) {
  const saver = useMergeDraft(preview, reload);
  const [changedOnly, setChangedOnly] = useState(true);
  const { actions, saveEdit, editing, setEditing, confirming, setConfirming } = useReviewActions(
    preview,
    saver,
  );
  return (
    <Stack gap={4}>
      <ChangedOnlyToggle items={preview.items} value={changedOnly} onChange={setChangedOnly} />
      <BulkTake preview={preview} saver={saver} />
      <MergeGroups
        preview={preview}
        saving={saver.saving}
        actions={actions}
        changedOnly={changedOnly}
      />
      <MergeApply
        preview={preview}
        reference={request.reference}
        proposedDestinationId={request.proposedDestinationId}
        saving={saver.saving}
        onDraft={(next) => saver.save(next)}
        onMerged={onMerged}
        onStale={(isHotel) => (isHotel ? saver.save(preview.draft) : reload())}
      />
      <MergeEditSheet
        item={editing}
        saving={saver.saving}
        onClose={() => setEditing(null)}
        onSave={saveEdit}
      />
      <MergeConfirmSheet
        requestId={request.id}
        item={confirming}
        onClose={() => setConfirming(null)}
      />
    </Stack>
  );
}

export interface MergeReviewProps {
  /** A request in review, in the full view (SA, HT). */
  readonly request: HotelInfoRequestFullView;
  readonly onMerged: (summary: HotelMergeSummary) => void;
}

/**
 * The merge review on TW-100 (D-198; plan §4.6), for a request in review: every value the catalogue can
 * take, in four columns, decided one by one (each decision saved at once), "Changed only" (on at first:
 * a value that already matches the catalogue needs no decision), the bulk take for the simple fields, the contact calls, the rooms, venues and photos with their choices (D-200), the groups to
 * record as verified, and Apply.
 *
 *   {request.status === "in_review" ? <MergeReview request={request} onMerged={setMerged} /> : null}
 */
export function MergeReview({ request, onMerged }: MergeReviewProps) {
  const preview = useHotelMergePreview(request.id);
  return (
    <Stack gap={4.5} testID="merge-review">
      <Stack gap={1}>
        <Text variant="heading" accessibilityRole="header">
          {COPY.title}
        </Text>
        <Text tone="muted">{COPY.intro}</Text>
      </Stack>
      {preview.isPending ? <Skeleton className="h-64 w-full" testID="merge-loading" /> : null}
      {preview.isError ? <QueryErrorState error={preview.error} onRetry={preview.refetch} /> : null}
      {preview.data ? (
        <LoadedReview
          request={request}
          preview={preview.data}
          reload={() => void preview.refetch()}
          onMerged={onMerged}
        />
      ) : null}
    </Stack>
  );
}
