import type { useWeddingLeads } from "@ampm/api-client";
import { indiaDay } from "@ampm/core";
import {
  Checkbox,
  Columns,
  DateInput,
  Grid,
  Input,
  InternalPanel,
  Select,
  Stack,
  Text,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useDestinationOptions } from "@/features/sales/lead-pickers";

import { ComesWithIt } from "./comes-with-it";
import { ChosenRecord } from "./record-search";
import type { WeddingFieldsProps, WeddingForm } from "./use-wedding-form";
import { withPlace } from "./wedding-form";
import { ClientPicker, WeddingHotelPicker } from "./wedding-pickers";

const TWO = { base: 1, md: 2, lg: 2 } as const;

interface CardProps {
  readonly form: WeddingForm;
  readonly isNew: boolean;
}

/** The first and the last day; a new wedding's calendar opens today, an old one's days may have begun. */
function DayFields({ draft, patch, errors, isNew }: WeddingFieldsProps & { isNew: boolean }) {
  const today = isNew ? indiaDay(new Date()) : undefined;
  return (
    <Stack gap={3}>
      <Grid columns={TWO} gap={4}>
        <DateInput
          label="First day"
          value={draft.dateFrom}
          onChange={(dateFrom) => patch({ dateFrom })}
          earliest={today}
          errorText={errors.dateFrom}
          required
          testID="wedding-date-from"
        />
        <DateInput
          label="Last day"
          value={draft.dateTo}
          onChange={(dateTo) => patch({ dateTo })}
          earliest={draft.dateFrom || today}
          opensAt={draft.dateFrom}
          errorText={errors.dateTo}
          required
          testID="wedding-date-to"
        />
      </Grid>
      <Checkbox
        checked={draft.datesTentative}
        onCheckedChange={(datesTentative) => patch({ datesTentative })}
        label="The dates aren’t fixed yet"
        testID="wedding-dates-tentative"
      />
    </Stack>
  );
}

/** Whose wedding, what it is called and when (Admin-NewWedding's first card). */
function ClientAndDates({ form, isNew }: CardProps) {
  const { fields, onClient } = form;
  const { draft, patch, errors, fieldRef } = fields;
  return (
    <Panel title="Client and dates" testID="wedding-client-dates">
      <Stack gap={4}>
        {isNew ? (
          <ClientPicker {...fields} onClient={onClient} />
        ) : (
          <ChosenRecord label="Client" name={draft.client?.name ?? ""} testID="wedding-client" />
        )}
        <Input
          label="Name"
          placeholder="e.g. Ananya & Kabir"
          value={draft.name}
          onChangeText={(name) => patch({ name })}
          helpText="What everyone calls this wedding"
          errorText={errors.name}
          maxLength={255}
          autoCapitalize="words"
          required
          ref={fieldRef("name")}
          testID="wedding-name"
        />
        <DayFields {...fields} isNew={isNew} />
      </Stack>
    </Panel>
  );
}

function GuestFields({ draft, patch, errors, fieldRef, isNew }: WeddingFieldsProps & CardFlag) {
  return (
    <Stack gap={3}>
      <Input
        label="Guests"
        placeholder="e.g. 350"
        value={draft.guests}
        onChangeText={(guests) => patch({ guests })}
        keyboardType="number-pad"
        helpText="About how many"
        errorText={errors.guestEstimate}
        ref={fieldRef("guestEstimate")}
        testID="wedding-guests"
      />
      {!isNew && draft.guests.trim() !== "" ? (
        <Checkbox
          checked={draft.guestsConfirmed}
          onCheckedChange={(guestsConfirmed) => patch({ guestsConfirmed })}
          label="The client has confirmed this number"
          testID="wedding-guests-confirmed"
        />
      ) : null}
    </Stack>
  );
}

interface CardFlag {
  readonly isNew: boolean;
}

/** Where it is and for how many; all of it can wait. */
function PlaceAndGuests({ form, isNew }: CardProps) {
  const { fields } = form;
  const { draft, patch, errors } = fields;
  const places = useDestinationOptions();
  return (
    <Panel title="Place and guests" testID="wedding-place-guests">
      <Stack gap={4}>
        <Select
          label="Place"
          value={draft.destinationId}
          options={places}
          onChange={(destinationId) => patch(withPlace(draft, destinationId))}
          placeholder="Not chosen yet"
          searchable
          errorText={errors.destinationId}
          testID="wedding-place"
        />
        {isNew ? (
          <WeddingHotelPicker {...fields} />
        ) : (
          <Text tone="muted">Its hotels are on the wedding’s Hotels tab.</Text>
        )}
        <GuestFields {...fields} isNew={isNew} />
      </Stack>
    </Panel>
  );
}

function LeadField({
  draft,
  patch,
  errors,
  leads,
}: WeddingFieldsProps & { readonly leads: ReturnType<typeof useWeddingLeads> }) {
  const listed = (leads.data?.items ?? []).map(({ id, name }) => ({ value: id, label: name }));
  return (
    <Select
      label="Who runs it"
      value={draft.leadId}
      options={listed}
      onChange={(leadId) => patch({ leadId })}
      placeholder={leads.isPending ? "Loading…" : "Choose someone"}
      emptyLabel="Nobody on the team can run a wedding yet. Give someone the Project Manager role."
      helpText="We tell them it’s theirs"
      errorText={
        errors.projectLeadUserId ?? (leads.isError ? "Could not load the team" : undefined)
      }
      searchable={listed.length > 8}
      required
      testID="wedding-lead"
    />
  );
}

/** Which of the client's agreements this wedding is planned under; hidden while they have none. */
function AgreementField({ form }: { readonly form: WeddingForm }) {
  const { draft, patch, errors } = form.fields;
  const agreements = form.setup.data?.serviceAgreements ?? [];
  if (agreements.length === 0) return null;
  return (
    <Select
      label="Planned under"
      value={draft.agreementId}
      options={agreements.map(({ id, serviceName }) => ({ value: id, label: serviceName }))}
      onChange={(agreementId) => patch({ agreementId })}
      placeholder="No agreement chosen"
      errorText={errors.primaryServiceAgreementId}
      testID="wedding-agreement"
    />
  );
}

function NotesField({ draft, patch, errors, fieldRef }: WeddingFieldsProps) {
  return (
    <InternalPanel testID="wedding-notes">
      <Input
        label="Notes"
        value={draft.notes}
        onChangeText={(notes) => patch({ notes })}
        errorText={errors.internalNotes}
        maxLength={10_000}
        multiline
        ref={fieldRef("internalNotes")}
        testID="wedding-notes-input"
      />
    </InternalPanel>
  );
}

/** What making it sets off, so nobody wonders whether the couple hear of it. */
function WhatHappensNext() {
  return (
    <Panel title="What happens next" tone="night" testID="wedding-next">
      <Text tone="muted">
        Whoever runs it is told, and it joins their weddings. The couple see nothing until you
        invite them.
      </Text>
    </Panel>
  );
}

export interface WeddingFormFieldsProps extends CardProps {
  /** Whether this person may read and write the wedding's internal notes. */
  readonly hasNotes: boolean;
}

/**
 * The wedding form's cards (Admin-NewWedding): the client, the name and the dates, then where and for how
 * many, with who runs it and what comes along at the right. On a phone they follow one another in the
 * order `wedding-form.errors.ts` keeps.
 *
 *   <WeddingFormFields form={form} isNew hasNotes={false} />
 */
export function WeddingFormFields({ form, isNew, hasNotes }: WeddingFormFieldsProps) {
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start" testID="wedding-form">
      <Stack key="wedding" gap={4.5}>
        <ClientAndDates form={form} isNew={isNew} />
        <PlaceAndGuests form={form} isNew={isNew} />
        {isNew ? <ComesWithIt form={form} /> : null}
      </Stack>
      <Stack key="handling" gap={4.5}>
        <Panel title="Team" testID="wedding-team">
          <Stack gap={4}>
            <LeadField {...form.fields} leads={form.leads} />
            {isNew ? <AgreementField form={form} /> : null}
          </Stack>
        </Panel>
        {hasNotes ? <NotesField {...form.fields} /> : null}
        {isNew ? <WhatHappensNext /> : null}
      </Stack>
    </Columns>
  );
}
