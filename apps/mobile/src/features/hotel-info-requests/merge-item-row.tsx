import type { ReactNode } from "react";
import { View } from "react-native";

import {
  HOTEL_MERGE_DECISION_LABELS,
  hotelMergeDecision,
  type HotelMergeDecision,
  type HotelMergeItem,
  type HotelMergePreview,
} from "@ampm/core";
import { Button, Checkbox, Columns, Row, SegmentedControl, Stack, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { MergePhotoPicture } from "./merge-photo-picture";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import { mergeFinal, mergeItemTitle, mergeSideText } from "./merge-review.model";
import { MergeRowExtras, type RowExtrasActions } from "./merge-row-extras";

const COPY = MERGE_REVIEW_COPY;

/**
 * What a row reports: a decision, a request to edit, the primary flag, a request to record a call, and a
 * room's, venue's or photo's choices.
 */
export interface MergeItemRowActions extends RowExtrasActions {
  readonly onDecide: (item: HotelMergeItem, decision: HotelMergeDecision) => void;
  readonly onEdit: (item: HotelMergeItem) => void;
  readonly onPrimary: (item: HotelMergeItem, isPrimary: boolean) => void;
  readonly onConfirm: (item: HotelMergeItem) => void;
}

export interface MergeItemRowProps extends MergeItemRowActions {
  readonly item: HotelMergeItem;
  /** The hotel's live rooms and venues, for "Use the hotel's" and a photo's row. */
  readonly rows: HotelMergePreview["rows"];
  /** A photo's signed thumbnail, when it has one. */
  readonly thumbnail?: string | undefined;
  /** While a decision is saving: every control waits, so no two drafts race. */
  readonly disabled: boolean;
}

interface PartProps {
  readonly heading: string;
  readonly children: ReactNode;
}

/** One of a row's four parts: its heading small and quiet, what it says under it. */
function Part({ heading, children }: PartProps) {
  return (
    <Stack gap={1}>
      <Text tone="muted" className="text-sm">
        {heading}
      </Text>
      {children}
    </Stack>
  );
}

const Value = ({ children }: { readonly children: string }) => (
  <Text tone="primary" className="text-md">
    {children}
  </Text>
);

/** Why an item needs care: ours moved, same value, identity, client text, flags, a match. */
function ItemNotes({ item }: { readonly item: HotelMergeItem }) {
  const quiet = [
    item.isIdentity ? COPY.identity : null,
    item.isEditOnly ? COPY.clientText : null,
    ...item.flags.map((flag) => COPY.flags[flag]),
    item.match ? COPY.matchedBy[item.match.by] : null,
  ].filter((note) => note !== null);
  if (quiet.length === 0 && !item.isMoved && !item.isSame) return null;
  return (
    <Row className="flex-wrap gap-x-4 gap-y-1">
      {item.isMoved ? <StatusMark label={COPY.moved} tone="danger" /> : null}
      {item.isSame ? <StatusMark label={COPY.same} tone="success" /> : null}
      {quiet.map((note) => (
        <StatusMark key={note} label={note} tone="neutral" />
      ))}
    </Row>
  );
}

/** What Apply writes: the value, nothing (declined), or that it waits for a choice. */
function FinalValue({ item }: { readonly item: HotelMergeItem }) {
  const final = mergeFinal(item);
  if (final.state === "undecided") return <StatusMark label={COPY.undecided} tone="danger" />;
  return <Value>{final.state === "none" ? COPY.empty : mergeSideText(item, final.value)}</Value>;
}

/** The decision control: one segment per option; Edit opens the edit sheet instead of deciding. */
function DecisionControl({ item, disabled, onDecide, onEdit }: MergeItemRowProps) {
  const choose = (value: string): void => {
    const parsed = hotelMergeDecision.safeParse(value);
    if (!parsed.success || disabled) return;
    if (parsed.data === "edit") onEdit(item);
    else onDecide(item, parsed.data);
  };
  return (
    <SegmentedControl
      accessibilityLabel={`${COPY.columns.decision} for ${mergeItemTitle(item)}`}
      options={item.options.map((option) => ({
        value: option,
        label: HOTEL_MERGE_DECISION_LABELS[option],
        disabled,
      }))}
      value={item.resolved ?? ""}
      onChange={choose}
      size="sm"
      testID={`merge-decision-${item.key}`}
    />
  );
}

/** A contact's extras: make it primary, and the call a channel change needs before Apply. */
function ContactExtras({ item, disabled, onPrimary, onConfirm }: MergeItemRowProps) {
  const writes = item.resolved === "create" || item.resolved === "take";
  if (item.kind !== "contact" || !writes) return null;
  return (
    <Stack gap={2}>
      <Checkbox
        label={COPY.makePrimary}
        checked={item.decision?.makePrimary === true}
        onCheckedChange={(checked) => onPrimary(item, checked)}
        disabled={disabled}
      />
      {item.needsConfirmation && item.isConfirmed ? (
        <StatusMark label={COPY.confirmed} tone="success" />
      ) : null}
      {item.needsConfirmation && !item.isConfirmed ? (
        <Row gap={4} align="center" wrap>
          <StatusMark label={COPY.needsConfirmation} tone="danger" />
          <Button
            variant="secondary"
            size="sm"
            onPress={() => onConfirm(item)}
            disabled={disabled}
            testID={`merge-confirm-${item.key}`}
          >
            {COPY.confirmAction}
          </Button>
        </Row>
      ) : null}
    </Stack>
  );
}

/** Two of the row's four parts: side by side from a tablet, with room for three choices, else one under the other. */
function Pair({ children }: { readonly children: ReactNode }) {
  return (
    <Columns at="md" ratios={[1.2, 1]} gap={4} stackedGap={3} align="start">
      {children}
    </Columns>
  );
}

/** What to do with it: the choices, and Change it once a value of the team's own is chosen. */
function DecisionPart(props: MergeItemRowProps) {
  const { item, disabled, onEdit } = props;
  return (
    <Part heading={COPY.columns.decision}>
      <DecisionControl {...props} />
      {item.resolved === "edit" ? (
        <Button variant="link" size="sm" onPress={() => onEdit(item)} disabled={disabled}>
          {COPY.editAction}
        </Button>
      ) : null}
    </Part>
  );
}

/**
 * One item of the merge review (plan §4.6, TW-100): what AMPM has beside what the hotel says, then the
 * decision beside the value Apply writes; all four stacked on a phone. A line under its name says why an item
 * needs care, and a photo shows its picture; an edited value can be changed again; a contact can be made primary and its call recorded;
 * a room, venue or photo has its own choices (D-200).
 *
 *   <MergeItemRow item={item} disabled={saving} {...actions} />
 */
export function MergeItemRow(props: MergeItemRowProps) {
  const { item } = props;
  return (
    <View className="gap-3.5 border-t border-subtle py-4.5" testID={`merge-item-${item.key}`}>
      <Stack gap={1}>
        <Text weight="semibold" tone="primary" className="text-lg">
          {mergeItemTitle(item)}
        </Text>
        <ItemNotes item={item} />
      </Stack>
      <MergePhotoPicture item={item} uri={props.thumbnail} />
      <Pair>
        <Part heading={COPY.columns.current}>
          <Value>{mergeSideText(item, item.current)}</Value>
        </Part>
        <Part heading={COPY.columns.incoming}>
          <Value>{mergeSideText(item, item.incoming)}</Value>
        </Part>
      </Pair>
      <Pair>
        <DecisionPart {...props} />
        <Part heading={COPY.columns.final}>
          <FinalValue item={item} />
        </Part>
      </Pair>
      <ContactExtras {...props} />
      <MergeRowExtras {...props} />
    </View>
  );
}
