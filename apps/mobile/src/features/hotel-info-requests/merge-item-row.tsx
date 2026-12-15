import {
  HOTEL_MERGE_DECISION_LABELS,
  hotelMergeDecision,
  type HotelMergeDecision,
  type HotelMergeItem,
  type HotelMergePreview,
} from "@ampm/core";
import {
  Button,
  Checkbox,
  Row,
  SegmentedControl,
  Stack,
  StatusChip,
  Text,
  useBreakpoint,
} from "@ampm/ui";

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
  /** While a decision is saving: every control waits, so no two drafts race. */
  readonly disabled: boolean;
}

/** One labelled column: its heading small and muted, the value under it. */
function Column({ heading, children }: { readonly heading: string; readonly children: string }) {
  return (
    <Stack gap={1} className="flex-1">
      <Text variant="eyebrow" tone="muted">
        {heading}
      </Text>
      <Text variant="bodySmall" tone="body">
        {children}
      </Text>
    </Stack>
  );
}

/** The chips that explain why an item needs care: same value, identity, client text, flags, a match. */
function ItemChips({ item }: { readonly item: HotelMergeItem }) {
  const chips: { readonly label: string; readonly tone: "info" | "warning" | "success" }[] = [
    ...(item.isSame ? [{ label: COPY.same, tone: "success" as const }] : []),
    ...(item.isIdentity ? [{ label: COPY.identity, tone: "info" as const }] : []),
    ...(item.isEditOnly ? [{ label: COPY.clientText, tone: "info" as const }] : []),
    ...item.flags.map((flag) => ({ label: COPY.flags[flag], tone: "warning" as const })),
    ...(item.match ? [{ label: COPY.matchedBy[item.match.by], tone: "info" as const }] : []),
  ];
  if (chips.length === 0) return null;
  return (
    <Row gap={2} wrap>
      {chips.map((chip) => (
        <StatusChip key={chip.label} label={chip.label} tone={chip.tone} size="sm" />
      ))}
    </Row>
  );
}

/** The final column's text: undecided, nothing (declined), or the value Apply writes. */
function finalText(item: HotelMergeItem): string {
  const final = mergeFinal(item);
  if (final.state === "undecided") return COPY.undecided;
  return final.state === "none" ? COPY.empty : mergeSideText(item, final.value);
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
        <StatusChip label={COPY.confirmed} tone="success" size="sm" icon="check" />
      ) : null}
      {item.needsConfirmation && !item.isConfirmed ? (
        <Row gap={2} align="center" wrap>
          <StatusChip label={COPY.needsConfirmation} tone="warning" size="sm" />
          <Button
            variant="secondary"
            size="sm"
            icon="phone"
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

/**
 * One item of the merge review (plan §4.6, TW-100): what AMPM has, what the hotel says, the decision and
 * the value Apply writes; four columns on a tablet or desktop, stacked on a phone. Chips say why an item
 * needs care; an edited value can be changed again; a contact can be made primary and its call recorded;
 * a room, venue or photo has its own choices (D-200).
 *
 *   <MergeItemRow item={item} disabled={saving} {...actions} />
 */
export function MergeItemRow(props: MergeItemRowProps) {
  const { item, disabled, onEdit } = props;
  const { atLeast } = useBreakpoint();
  const isWide = atLeast("lg");
  const Layout = isWide ? Row : Stack;
  return (
    <Stack gap={3} testID={`merge-item-${item.key}`}>
      <Text variant="label">{mergeItemTitle(item)}</Text>
      <ItemChips item={item} />
      <Layout gap={4}>
        <Column heading={COPY.columns.current}>{mergeSideText(item, item.current)}</Column>
        <Column heading={COPY.columns.incoming}>{mergeSideText(item, item.incoming)}</Column>
        <Stack gap={2} className={isWide ? "flex-1" : undefined}>
          <Text variant="eyebrow" tone="muted">
            {COPY.columns.decision}
          </Text>
          <DecisionControl {...props} />
          {item.resolved === "edit" ? (
            <Button
              variant="ghost"
              size="sm"
              icon="edit"
              onPress={() => onEdit(item)}
              disabled={disabled}
            >
              {COPY.editAction}
            </Button>
          ) : null}
        </Stack>
        <Column heading={COPY.columns.final}>{finalText(item)}</Column>
      </Layout>
      <ContactExtras {...props} />
      <MergeRowExtras {...props} />
    </Stack>
  );
}
