import { indiaDay, isIsoDate } from "@ampm/core";
import { DateFit, DateInput, FilterChip, Grid, Input, Row, Toggle } from "@ampm/ui";

import { FUNCTION_NAMES } from "./assistance-request.form";
import type { RequestFormProps } from "./request-form.types";
import { RequestPart } from "./request-part";

const NIGHTS = { base: 1, md: 2, lg: 2 } as const;
const IN_TWOS = { base: 2, md: 2, lg: 2 } as const;

/** The first and the last night, drawn on a strip of days with the ones that would also do. */
function NightsPart({ form, isFirst }: RequestFormProps & { readonly isFirst: boolean }) {
  const { draft, update, errors } = form;
  const today = indiaDay(new Date());
  const isSet =
    isIsoDate(draft.dateFrom) && isIsoDate(draft.dateTo) && !errors.dateFrom && !errors.dateTo;
  return (
    <RequestPart title="Which nights?" isFirst={isFirst} testID="request-nights">
      <Grid columns={NIGHTS} gap={4}>
        <DateInput
          label="First night"
          value={draft.dateFrom}
          onChange={(value) => update("dateFrom", value)}
          earliest={today}
          errorText={errors.dateFrom}
          required
          testID="request-first-night"
        />
        <DateInput
          label="Last night"
          value={draft.dateTo}
          onChange={(value) => update("dateTo", value)}
          earliest={draft.dateFrom}
          opensAt={draft.dateFrom}
          errorText={errors.dateTo}
          required
          testID="request-last-night"
        />
      </Grid>
      {isSet ? (
        <DateFit
          from={draft.dateFrom}
          to={draft.dateTo}
          isFlexible={draft.datesFlexible}
          earliest={today}
        />
      ) : null}
      <Toggle
        label="We can move by a few days"
        description="Hotels say yes more often when you can."
        value={draft.datesFlexible}
        onValueChange={(value) => update("datesFlexible", value)}
        testID="request-flexible"
      />
    </RequestPart>
  );
}

function PartyPart({ form: { draft, update, errors } }: RequestFormProps) {
  return (
    <RequestPart title="Who’s coming?" testID="request-party">
      <Grid columns={IN_TWOS} gap={4}>
        <Input
          label="Guests"
          value={draft.guests}
          onChangeText={(value) => update("guests", value)}
          placeholder="e.g. 300"
          keyboardType="number-pad"
          required
          testID="request-guests"
        />
        <Input
          label="Rooms"
          value={draft.rooms}
          onChangeText={(value) => update("rooms", value)}
          helpText="Leave empty if you’re not sure"
          keyboardType="number-pad"
          maxLength={4}
          errorText={errors.rooms}
          testID="request-rooms"
        />
      </Grid>
    </RequestPart>
  );
}

function FunctionsPart({ form }: RequestFormProps) {
  return (
    <RequestPart title="Which functions happen there?" testID="request-functions">
      <Row gap={2.5} wrap>
        {FUNCTION_NAMES.map(({ key, name }) => (
          <FilterChip
            key={key}
            kind="filter"
            of={key}
            label={name}
            selected={form.state.functions.includes(key)}
            onPress={() => form.toggleFunction(key)}
            testID={`request-function-${key}`}
          />
        ))}
      </Row>
    </RequestPart>
  );
}

/** The wedding as the hotel needs it (AAsk): the nights, how many are coming, and the functions held there. */
export function RequestStay({ form, isFirst }: RequestFormProps & { readonly isFirst: boolean }) {
  return (
    <>
      <NightsPart form={form} isFirst={isFirst} />
      <PartyPart form={form} />
      <FunctionsPart form={form} />
    </>
  );
}
