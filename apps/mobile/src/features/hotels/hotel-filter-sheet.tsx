import type { DestinationBrowseItem } from "@ampm/core";
import { Button, FilterChip, Input, Row, Sheet, Stack, Text } from "@ampm/ui";

import { guestField, MORE_FILTERS, type HotelFilterField } from "./hotel-filter-fields";
import type { HotelFilters } from "./hotels.format";
import { ANY } from "./search.format";
import type { HotelSearchChoices } from "./use-hotel-search";

export interface HotelFilterSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly choices: HotelSearchChoices;
  readonly onChange: (next: Partial<HotelSearchChoices>) => void;
  /**
   * A phone has no search bar, so its sheet also asks for the hotel's name, the place and the guests; at
   * a desk these stand in the bar and the sheet leaves them out.
   */
  readonly basics?: SheetBasics | undefined;
  /** "Show 14 hotels": what closing the sheet shows. */
  readonly doneLabel: string;
}

export interface SheetBasics {
  readonly places: readonly DestinationBrowseItem[];
  /** The number of guests the client told AMPM, offered among the steps. */
  readonly guests: number | null;
}

interface ChoiceChipsProps {
  readonly label: string;
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly value: string;
  readonly onChoose: (value: string) => void;
  readonly testID: string;
}

/** One question as a labelled row of chips, one of them on: it carries a tick, never colour alone. */
function ChoiceChips({ label, options, value, onChoose, testID }: ChoiceChipsProps) {
  return (
    <Stack gap={2}>
      <Text weight="bold" className="text-md">
        {label}
      </Text>
      <Row gap={2} wrap testID={`${testID}-choices`}>
        {options.map((option) => (
          <FilterChip
            key={option.value}
            kind="filter"
            label={option.label}
            selected={option.value === value}
            onPress={() => onChoose(option.value)}
            testID={`${testID}-option-${option.value}`}
          />
        ))}
      </Row>
    </Stack>
  );
}

function BasicChoices({
  basics,
  choices,
  onChange,
}: Pick<HotelFilterSheetProps, "choices" | "onChange"> & { readonly basics: SheetBasics }) {
  const places = basics.places.map(({ id, name }) => ({ value: id, label: name }));
  return (
    <>
      <Input
        label="Hotel’s name"
        look="field"
        leadingIcon="search"
        placeholder="Any hotel"
        value={choices.name}
        onChangeText={(name) => onChange({ name })}
        returnKeyType="search"
        testID="hotel-search-name"
      />
      {places.length > 1 ? (
        <ChoiceChips
          label="Place"
          options={[{ value: ANY, label: "Anywhere" }, ...places]}
          value={choices.place}
          onChoose={(place) => onChange({ place })}
          testID="hotel-search-place"
        />
      ) : null}
    </>
  );
}

/** The filters with none of these set, whatever else is on. */
function without(fields: readonly HotelFilterField[], filters: HotelFilters): HotelFilters {
  return fields.reduce((next, field) => field.apply(next, ANY), filters);
}

interface SheetFooterProps {
  readonly doneLabel: string;
  readonly onClose: () => void;
  /** Takes every filter on the sheet off again; absent while none is on. */
  readonly onClear: (() => void) | null;
}

function SheetFooter({ doneLabel, onClose, onClear }: SheetFooterProps) {
  return (
    <Row gap={2}>
      {onClear ? (
        <Button variant="secondary" onPress={onClear}>
          Clear
        </Button>
      ) : null}
      <Button onPress={onClose} className="flex-1" testID="hotel-filter-sheet-done">
        {doneLabel}
      </Button>
    </Row>
  );
}

/**
 * Every way to narrow the search, one row of chips each. A choice applies as it is made, so the button
 * only closes the sheet over the hotels it now shows.
 *
 *   <HotelFilterSheet open={open} onClose={close} choices={choices} onChange={change} doneLabel="Show 14 hotels" />
 */
export function HotelFilterSheet(props: HotelFilterSheetProps) {
  const { open, onClose, choices, onChange, basics, doneLabel } = props;
  const { filters } = choices;
  const fields = basics ? [guestField(basics.guests), ...MORE_FILTERS] : MORE_FILTERS;
  const isSet = fields.some((field) => field.valueOf(filters) !== ANY);
  const clear = () => onChange({ filters: without(fields, filters) });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filters"
      asksBeforeClosing={false}
      testID="hotel-filter-sheet"
      footer={
        <SheetFooter doneLabel={doneLabel} onClose={onClose} onClear={isSet ? clear : null} />
      }
    >
      <Stack gap={5}>
        {basics ? <BasicChoices basics={basics} choices={choices} onChange={onChange} /> : null}
        {fields.map((field) => (
          <ChoiceChips
            key={field.testID}
            label={field.label}
            options={field.options}
            value={field.valueOf(filters)}
            onChoose={(next) => onChange({ filters: field.apply(filters, next) })}
            testID={field.testID}
          />
        ))}
      </Stack>
    </Sheet>
  );
}
