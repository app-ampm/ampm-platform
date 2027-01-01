import {
  MEDIA_PURPOSE_LABELS,
  mediaPurpose,
  type HotelMergeItem,
  type HotelMergePreview,
} from "@ampm/core";
import { Button, Checkbox, Select, Stack, Text } from "@ampm/ui";

import {
  VENUE_SETTINGS,
  VENUE_TYPES,
  venueSettingLabel,
  venueTypeLabel,
} from "../hotels-admin/subresources.format";
import { MERGE_REVIEW_COPY } from "./merge-review-copy";
import {
  chosenRow,
  isRowItem,
  isWritten,
  photoPurposeOf,
  photoRowChoice,
  photoRowOptions,
  photoRowValue,
  purposeChoice,
  rowOptions,
  venueChoiceOf,
  type RowChoice,
} from "./merge-rows.model";

const COPY = MERGE_REVIEW_COPY.rows;

/** What the row and photo choices report: a choice, or a request to write the item's text. */
export interface RowExtrasActions {
  readonly onChoose: (item: HotelMergeItem, choice: RowChoice) => void;
  readonly onWriteText: (item: HotelMergeItem) => void;
}

export interface RowExtrasProps extends RowExtrasActions {
  readonly item: HotelMergeItem;
  readonly rows: HotelMergePreview["rows"];
  readonly disabled: boolean;
}

const PURPOSES = mediaPurpose.options.map((value) => ({
  value,
  label: MEDIA_PURPOSE_LABELS[value],
}));

/** The live row "Use the hotel's" updates, when the hotel has more than the exact match to pick from. */
function RowPicker({ item, rows, disabled, onChoose }: RowExtrasProps) {
  const options = rowOptions(item, rows);
  if (!isRowItem(item) || item.resolved !== "take" || options.length === 0) return null;
  return (
    <Select
      label={COPY.rowLabel[item.kind]}
      value={chosenRow(item)}
      options={options}
      onChange={(rowId) => onChoose(item, { rowId })}
      placeholder={COPY.choose}
      helpText={COPY.rowHelp}
      disabled={disabled}
      testID={`merge-row-${item.key}`}
    />
  );
}

/** A venue's type and setting, the reviewer's over the hotel's; a new venue needs both. */
function VenueChoices({ item, disabled, onChoose }: RowExtrasProps) {
  if (item.kind !== "venue" || !isWritten(item)) return null;
  const { venueType, setting } = venueChoiceOf(item);
  const suggested = item.suggestedVenueType;
  return (
    <Stack gap={2}>
      <Select
        label={COPY.venueTypeLabel}
        value={venueType}
        options={VENUE_TYPES.map((value) => ({ value, label: venueTypeLabel(value) }))}
        onChange={(value) => onChoose(item, { venueType: value })}
        placeholder={COPY.choose}
        helpText={suggested ? COPY.venueTypeSuggested(venueTypeLabel(suggested)) : undefined}
        disabled={disabled}
        testID={`merge-venue-type-${item.key}`}
      />
      <Select
        label={COPY.settingLabel}
        value={setting}
        options={VENUE_SETTINGS.map((value) => ({ value, label: venueSettingLabel(value) }))}
        onChange={(value) => onChoose(item, { setting: value })}
        placeholder={COPY.choose}
        disabled={disabled}
        testID={`merge-venue-setting-${item.key}`}
      />
    </Stack>
  );
}

/** Show to clients, allowed only under the hotel's Yes to 7.5 for this photo. */
function ShowToClients({
  item,
  disabled,
  onChoose,
}: Pick<RowExtrasProps, "item" | "disabled" | "onChoose">) {
  return (
    <Stack gap={1}>
      <Checkbox
        label={COPY.showToClients}
        checked={item.decision?.showToClients === true}
        onCheckedChange={(checked) => onChoose(item, { showToClients: checked })}
        disabled={disabled || !item.isShowable}
      />
      <Text tone="muted" className="text-sm">
        {item.isShowable ? COPY.showHelp : COPY.notShowable}
      </Text>
    </Stack>
  );
}

/** A photo's purpose, the row it shows, whether clients see it, and its caption. */
function PhotoChoices({ item, rows, disabled, onChoose, onWriteText }: RowExtrasProps) {
  if (item.kind !== "photo" || item.resolved !== "adopt") return null;
  const purpose = photoPurposeOf(item);
  const rowChoices = photoRowOptions(item, rows, COPY.sentRow);
  return (
    <Stack gap={2}>
      <Select
        label={COPY.purposeLabel}
        value={purpose}
        options={PURPOSES}
        onChange={(value) => onChoose(item, purposeChoice(value))}
        disabled={disabled}
        testID={`merge-purpose-${item.key}`}
      />
      {purpose === "room" || purpose === "venue" ? (
        <Select
          label={COPY.photoRowLabel[purpose]}
          value={photoRowValue(item)}
          options={rowChoices}
          onChange={(value) => onChoose(item, photoRowChoice(value))}
          placeholder={COPY.choose}
          disabled={disabled}
          testID={`merge-photo-row-${item.key}`}
        />
      ) : null}
      <ShowToClients item={item} disabled={disabled} onChoose={onChoose} />
      <Button
        variant="link"
        size="sm"
        onPress={() => onWriteText(item)}
        disabled={disabled}
        testID={`merge-caption-${item.key}`}
      >
        {COPY.captionAction}
      </Button>
    </Stack>
  );
}

/** A room's or venue's description, written by the reviewer only. */
function DescriptionAction({ item, disabled, onWriteText }: RowExtrasProps) {
  if (!isRowItem(item) || !isWritten(item)) return null;
  return (
    <Stack gap={1}>
      <Button
        variant="link"
        size="sm"
        onPress={() => onWriteText(item)}
        disabled={disabled}
        testID={`merge-description-${item.key}`}
      >
        {COPY.descriptionAction}
      </Button>
      <Text tone="muted" className="text-sm">
        {COPY.descriptionHelp}
      </Text>
    </Stack>
  );
}

/**
 * The choices under a room, venue or photo of the merge review (D-200; plan §4.6 Rows, TW-100): the
 * live row "Use the hotel's" updates, a venue's type and setting, the description; a photo's purpose,
 * its row, Show to clients (only under the hotel's Yes to 7.5) and its caption. Nothing for other items.
 *
 *   <MergeRowExtras item={item} rows={preview.rows} disabled={saving} onChoose={…} onWriteText={…} />
 */
export function MergeRowExtras(props: RowExtrasProps) {
  const { item } = props;
  // Nothing of its own to choose: no empty part under the row.
  if (!isRowItem(item) && item.kind !== "photo") return null;
  return (
    <Stack gap={3}>
      <RowPicker {...props} />
      <VenueChoices {...props} />
      <DescriptionAction {...props} />
      <PhotoChoices {...props} />
    </Stack>
  );
}
